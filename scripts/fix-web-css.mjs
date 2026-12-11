// After `expo export -p web`: the CSS minifier turns the CometChat UI kit's icons,
// url('data:image/svg+xml,<svg width="24" ...>'), into url("data:image/svg+xml,<svg width="24" ...>")
// without escaping the inner double quotes. Browsers then drop the whole mask and every chat
// icon shows as a plain dark square. This swaps the inner quotes for single quotes (valid SVG),
// then gives the file a new fingerprint (built files are cached as immutable) and points the
// HTML at it.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'web-build';
const cssDir = join(root, '_expo/static/css');
const pattern = /url\("data:image\/svg\+xml,([\s\S]*?<\/svg>(?:%0A|\s)*)"\)/g;

const renames = new Map();
let fixed = 0;
for (const name of readdirSync(cssDir).filter((f) => f.endsWith('.css'))) {
  const file = join(cssDir, name);
  const css = readFileSync(file, 'utf8');
  const out = css.replace(pattern, (_match, svg) => {
    fixed += 1;
    return `url("data:image/svg+xml,${svg.replace(/"/g, "'")}")`;
  });
  if (out === css) continue;
  const hash = createHash('md5').update(out).digest('hex');
  const newName = name.replace(/-[0-9a-f]{32}\.css$/, `-${hash}.css`);
  writeFileSync(file, out);
  if (newName !== name) {
    renameSync(file, join(cssDir, newName));
    renames.set(name, newName);
  }
}

const htmlFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === '_expo' ? [] : htmlFiles(join(dir, e.name))) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
for (const file of htmlFiles(root)) {
  let html = readFileSync(file, 'utf8');
  for (const [from, to] of renames) html = html.split(from).join(to);
  writeFileSync(file, html);
}
console.log(`fix-web-css: repaired ${fixed} icon url(s); renamed ${renames.size} file(s)`);
