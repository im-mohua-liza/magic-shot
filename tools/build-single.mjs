// Builds one self-contained index.html for stratos.games (no outside loads):
// CSS inline with system fonts, all JS bundled into one script.
// Usage: node tools/build-single.mjs <out.html>
// Needs esbuild; set ESBUILD to its package folder if it isn't installed here.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD || 'esbuild');
const out = process.argv[2] || path.join(root, 'dist', 'index.html');

let css = readFileSync(path.join(root, 'css/styles.css'), 'utf8')
  .replace(/@import url\([^)]*\);\s*/g, '')
  .replace(/--font-display:[^;]*;/, "--font-display: ui-rounded, 'Arial Rounded MT Bold', 'Segoe UI', system-ui, sans-serif;")
  .replace(/--font-body:[^;]*;/, "--font-body: ui-rounded, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif;");

const js = esbuild.buildSync({
  entryPoints: [path.join(root, 'js/main.js')],
  bundle: true, format: 'iife', write: false, target: 'es2019', charset: 'utf8', minify: true,
}).outputFiles[0].text.replace(/<\/script/gi, '<\/script');

let html = readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<link rel="stylesheet" href="css\/styles.css" \/>/, () => `<style>\n${css}\n</style>`)
  .replace(/<script type="module" src="js\/main.js"><\/script>/, () => `<script>\n${js}\n</script>`);

if (/href="css\/|src="js\//.test(html)) throw new Error('build: a stylesheet or script link was not inlined');
writeFileSync(out, html);
console.log(`wrote ${out} (${Math.round(html.length / 1024)} KB)`);
