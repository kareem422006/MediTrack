import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const PUBLIC_DIR = resolve(PROJECT_ROOT, 'public');
const SNAPSHOT_PATH = resolve(PUBLIC_DIR, '.sitemap-snapshot.json');

const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://portal.clinical-example.org';
const API_BASE = process.env.API_BASE_URL || 'https://localhost:7190';
const IS_STAGING = process.env.STAGING === 'true';
const FETCH_TIMEOUT_MS = 5000;
const SITEMAP_CHUNK_SIZE = 40000;

export const STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/doctors', changefreq: 'weekly', priority: '0.9' },
  { path: '/about', changefreq: 'monthly', priority: '0.5' },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy', changefreq: 'monthly', priority: '0.5' },
];

export function toSlug(input) {
  return String(input)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function buildUrlSetXml(entries) {
  const items = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(`${SITE_ORIGIN}${e.path}`)}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`;
}

export function buildSitemapIndexXml(chunkCount) {
  const items = Array.from({ length: chunkCount }, (_, idx) => {
    return `  <sitemap>\n    <loc>${escapeXml(`${SITE_ORIGIN}/sitemap-${idx + 1}.xml`)}</loc>\n  </sitemap>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`;
}

export function buildRobotsTxt(staging = IS_STAGING) {
  if (staging) {
    return 'User-agent: *\nDisallow: /\n';
  }
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /portal/',
    'Disallow: /admin/',
    'Disallow: /auth/callback',
    '',
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function generateSitemapAndRobots({
  apiBase = API_BASE,
  outDir = PUBLIC_DIR,
  staging = IS_STAGING,
} = {}) {
  mkdirSync(outDir, { recursive: true });

  let dynamicEntries = [];
  let degraded = false;

  try {
    const [doctors, specialties] = await Promise.all([
      fetchJsonWithTimeout(`${apiBase}/api/v1/public/doctors`),
      fetchJsonWithTimeout(`${apiBase}/api/v1/public/specialties`),
    ]);

    if (Array.isArray(doctors)) {
      for (const doc of doctors) {
        const slug = toSlug(doc.fullName || doc.nationalId);
        if (/^[a-z0-9-]+$/.test(slug)) {
          dynamicEntries.push({
            path: `/doctors/${slug}`,
            changefreq: 'weekly',
            priority: '0.9',
          });
        }
      }
    }

    if (Array.isArray(specialties)) {
      for (const spec of specialties) {
        if ((spec.doctorsCount ?? 0) >= 1) {
          const slug = toSlug(spec.specialization);
          if (/^[a-z0-9-]+$/.test(slug)) {
            dynamicEntries.push({
              path: `/specialties/${slug}`,
              changefreq: 'weekly',
              priority: '0.8',
            });
          }
        }
      }
    }

    writeFileSync(SNAPSHOT_PATH, JSON.stringify(dynamicEntries, null, 2));
  } catch {
    degraded = true;
    if (existsSync(SNAPSHOT_PATH)) {
      try {
        const cached = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8'));
        if (Array.isArray(cached)) dynamicEntries = cached;
      } catch {
        dynamicEntries = [];
      }
    }
  }

  const allEntries = [...STATIC_ROUTES, ...dynamicEntries];

  if (allEntries.length > SITEMAP_CHUNK_SIZE) {
    const chunks = [];
    for (let i = 0; i < allEntries.length; i += SITEMAP_CHUNK_SIZE) {
      chunks.push(allEntries.slice(i, i + SITEMAP_CHUNK_SIZE));
    }
    chunks.forEach((chunk, idx) => {
      writeFileSync(resolve(outDir, `sitemap-${idx + 1}.xml`), buildUrlSetXml(chunk));
    });
    writeFileSync(resolve(outDir, 'sitemap.xml'), buildSitemapIndexXml(chunks.length));
  } else {
    writeFileSync(resolve(outDir, 'sitemap.xml'), buildUrlSetXml(allEntries));
  }

  writeFileSync(resolve(outDir, 'robots.txt'), buildRobotsTxt(staging));

  return { count: allEntries.length, degraded };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const result = await generateSitemapAndRobots();
  console.log(`Generated sitemap (${result.count} URLs, degraded=${result.degraded}) and robots.txt`);
}
