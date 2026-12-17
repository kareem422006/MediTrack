import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const ROOT = resolve(__dirname, '..');
const DOCS_DIR = resolve(ROOT, 'docs');

function walkFiles(dir, predicate) {
  const results = [];
  if (!existsSync(dir)) return results;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

const docFiles = walkFiles(DOCS_DIR, (file) => {
  const rel = relative(DOCS_DIR, file).replace(/\\/g, '/');
  if (rel.startsWith('specs/') || rel.startsWith('adr/')) return false;
  return rel.endsWith('.md');
});

const testFiles = [
  ...walkFiles(resolve(ROOT, 'tests', 'specs'), (f) => f.endsWith('.spec.ts')),
  ...walkFiles(resolve(ROOT, 'src'), (f) => /\.test\.(ts|tsx)$/.test(f)),
];

const testCorpus = testFiles.map((f) => readFileSync(f, 'utf8')).join('\n');

const errors = [];
const checkedReqs = new Set();

for (const docFile of docFiles) {
  const relDoc = relative(ROOT, docFile).replace(/\\/g, '/');
  const raw = readFileSync(docFile, 'utf8');
  const parsed = matter(raw);
  const data = parsed.data ?? {};

  for (const field of ['doc_id', 'title', 'version', 'status']) {
    if (!data[field]) {
      errors.push(`${relDoc}: missing required frontmatter field "${field}"`);
    }
  }

  for (const listField of ['source_paths', 'test_paths']) {
    const list = Array.isArray(data[listField]) ? data[listField] : [];
    for (const targetPath of list) {
      if (typeof targetPath !== 'string' || !existsSync(resolve(ROOT, targetPath))) {
        errors.push(`${relDoc}: ${listField} entry does not exist -> ${String(targetPath)}`);
      }
    }
  }

  const reqs = Array.isArray(data.requirements) ? data.requirements : [];
  for (const reqId of reqs) {
    checkedReqs.add(reqId);
    if (!testCorpus.includes(reqId)) {
      errors.push(`${relDoc}: requirement ${reqId} not found in any Playwright spec or unit test`);
    }
  }
}

if (errors.length > 0) {
  console.error('Docs sync verification failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `Docs sync OK: ${docFiles.length} docs verified, ${checkedReqs.size} requirements traced across ${testFiles.length} test files.`,
);
