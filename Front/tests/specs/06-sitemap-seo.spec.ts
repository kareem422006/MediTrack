import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateSitemapAndRobots } from '../../scripts/generate-sitemap.mjs';
import { expect, test } from '../fixtures/test-base';

test.describe('Sitemap and robots.txt SEO', () => {
  test('REQ-SEO-001: sitemap.xml returns 200 valid XML with public routes and no auth/private routes', async ({
    request,
  }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);

    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset');
    expect(xml).toContain('<loc>https://portal.clinical-example.org/</loc>');
    expect(xml).toContain('<loc>https://portal.clinical-example.org/doctors</loc>');

    expect(xml).not.toContain('.org/login');
    expect(xml).not.toContain('.org/signup');
    expect(xml).not.toContain('.org/portal');
    expect(xml).not.toContain('.org/admin');
  });

  test('REQ-SEO-002: robots.txt has Allow, Disallow, and Sitemap directives', async ({
    request,
  }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);

    const body = await res.text();
    expect(body).toContain('Allow: /');
    expect(body).toContain('Disallow: /api/');
    expect(body).toContain('Disallow: /portal/');
    expect(body).toContain('Disallow: /admin/');
    expect(body).toContain('Sitemap: https://portal.clinical-example.org/sitemap.xml');
  });

  test('REQ-SEO-003: backend down still generates valid sitemap with static routes', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'meditrack-sitemap-'));
    try {
      const result = await generateSitemapAndRobots({
        apiBase: 'http://127.0.0.1:1',
        outDir: tempDir,
      });
      expect(result.degraded).toBe(true);
      expect(result.count).toBeGreaterThanOrEqual(5);

      const xml = readFileSync(join(tempDir, 'sitemap.xml'), 'utf8');
      expect(xml).toContain('<loc>https://portal.clinical-example.org/</loc>');
      expect(xml).not.toContain('/login');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
