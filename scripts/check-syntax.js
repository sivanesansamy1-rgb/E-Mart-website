/** Syntax-checks every JS file (backend, frontend modules, tests). Usage: npm run check */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const roots = ['backend', 'frontend', 'tests', 'scripts'];
const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
};
roots.filter(fs.existsSync).forEach(walk);

let failed = 0;
for (const file of files) {
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch (err) { failed += 1; console.error(`✗ ${file}\n${err.stderr}`); }
}
console.log(failed ? `${failed} file(s) have syntax errors` : `✓ ${files.length} JavaScript files parsed OK`);
process.exit(failed ? 1 : 0);
