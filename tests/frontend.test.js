/**
 * Frontend integration checks that need no browser:
 *  - every page loads from the Express server,
 *  - every <script>/<link> reference points to a real file,
 *  - every ES-module import resolves and imports names that the target file really exports.
 */
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../backend/app');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const walk = (dir, ext, out = []) => {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, ext, out); else if (e.name.endsWith(ext)) out.push(full);
  });
  return out;
};
const htmlFiles = walk(FRONTEND, '.html');
const jsFiles = walk(FRONTEND, '.js');

const exportsOf = (source) => {
  const names = new Set();
  for (const m of source.matchAll(/export\s+(?:async\s+)?(?:const|let|function|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of source.matchAll(/export\s*\{([^}]+)\}/g)) m[1].split(',').forEach((n) => names.add(n.split(/\s+as\s+/).pop().trim()));
  if (/export\s+default/.test(source)) names.add('default');
  return names;
};

describe('HTML pages', () => {
  test.each(htmlFiles.map((f) => [path.relative(FRONTEND, f)]))('%s is served and its assets exist', async (rel) => {
    const url = rel === 'index.html' ? '/' : `/${rel}`;
    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    const refs = [...res.text.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    refs.forEach((ref) => expect(fs.existsSync(path.join(FRONTEND, ref))).toBe(true));
    expect(res.text).not.toMatch(/\son[a-z]+="/); // no inline event handlers (CSP-safe)
    expect(res.text).not.toMatch(/<script(?![^>]*src=)[^>]*>/); // no inline scripts
  });
  test('unknown page shows the friendly 404', async () => {
    const res = await request(app).get('/pages/does-not-exist.html');
    expect(res.status).toBe(404);
    expect(res.text).toContain('could not find that page');
  });
});

describe('JavaScript modules', () => {
  test.each(jsFiles.map((f) => [path.relative(FRONTEND, f)]))('%s imports resolve', (rel) => {
    const file = path.join(FRONTEND, rel);
    const source = fs.readFileSync(file, 'utf8');
    for (const m of source.matchAll(/import\s+(?:([A-Za-z0-9_$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"]([^'"]+)['"]/g)) {
      const [, defaultName, named, spec] = m;
      if (!spec.startsWith('.')) continue;
      const target = path.resolve(path.dirname(file), spec);
      expect(fs.existsSync(target)).toBe(true);
      const available = exportsOf(fs.readFileSync(target, 'utf8'));
      if (defaultName) expect(available.has('default')).toBe(true);
      (named || '').split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean).forEach((name) => {
        if (!available.has(name)) throw new Error(`${rel} imports "${name}" which ${spec} does not export`);
      });
    }
  });
});
