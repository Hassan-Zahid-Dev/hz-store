// tests/verify_hz_assets.js - Verify every local href, src, and CSS url() resolves on disk
const fs = require('fs');
const path = require('path');

const pub = path.resolve(__dirname, '../public');
const htmlFiles = fs.readdirSync(pub).filter(f => f.endsWith('.html'));
let checked = 0;

for (const f of htmlFiles) {
  const c = fs.readFileSync(path.join(pub, f), 'utf8');
  const refs = [...c.matchAll(/(?:href|src)=["']([^"'#?]+)["']/g)].map(m => m[1]);
  for (const r of refs) {
    if (/^https?:\/\//i.test(r) || r === '/') continue;
    const rel = r.replace(/^\/+/, '');
    if (!rel) continue;
    const full = path.join(pub, rel);
    if (!fs.existsSync(full)) {
      throw new Error(`Broken HTML ref in ${f}: ${r} -> ${full}`);
    }
    checked++;
  }
}

const cssFiles = ['style.css', 'css/pages.css', 'css/admin.css'];
for (const cf of cssFiles) {
  const c = fs.readFileSync(path.join(pub, cf), 'utf8');
  const urls = [...c.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1]);
  for (const u of urls) {
    const full = path.resolve(path.dirname(path.join(pub, cf)), u);
    if (!fs.existsSync(full)) {
      throw new Error(`Broken CSS url() in ${cf}: ${u} -> ${full}`);
    }
    checked++;
  }
}

console.log(`ALL_HTML_AND_CSS_ASSET_LINKS_VERIFIED: ${checked} refs valid across ${htmlFiles.length} HTML and ${cssFiles.length} CSS files.`);
