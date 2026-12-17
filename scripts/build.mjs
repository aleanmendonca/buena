// Gera a pasta dist/ com HTML, CSS e JS compactados. Roda sozinho no deploy
// (wrangler.jsonc > build.command) e localmente com: npm run build
import { readdir, readFile, writeFile, mkdir, copyFile, rm, stat } from 'node:fs/promises';
import { join, extname, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { minify as minifyHtml } from 'html-minifier-terser';
import { minify as minifyJs } from 'terser';
import { transform as transformCss } from 'lightningcss';

const SRC = 'public', OUT = 'dist';
// Navegadores dos celulares de 2020 para cá (iOS 14+, Android Chrome 90+)
const cssTargets = { safari: 14 << 16, ios_saf: 14 << 16, chrome: 90 << 16, firefox: 90 << 16 };
const jsOptions = { ecma: 2020, compress: { passes: 2 }, mangle: true, format: { comments: false } };

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const css = (code) => transformCss({ filename: 'x.css', code: Buffer.from(code), minify: true, targets: cssTargets }).code.toString();

async function build(file) {
  const ext = extname(file);
  const src = await readFile(file, 'utf8').catch(() => null);
  if (file.includes('/vendor/') || !['.html', '.css', '.js'].includes(ext)) return null; // já compactados ou binários
  if (ext === '.css') return css(src);
  if (ext === '.js') return (await minifyJs(src, jsOptions)).code;
  return minifyHtml(src, {
    collapseWhitespace: true,
    conservativeCollapse: false,
    removeComments: true,
    ignoreCustomComments: [/^UI_CSS$/, /^ILUSTRA$/, /^BOOT$/], // marcadores que o servidor preenche
    removeRedundantAttributes: true,
    removeScriptTypeAttributes: true,
    useShortDoctype: true,
    minifyCSS: (text, type) => {
      if (type === 'media') return text;
      if (type === 'inline') return css(`a{${text}}`).slice(2, -1); // atributo style=""
      return css(text);
    },
    minifyJS: (text) => minifyJs(text, jsOptions).then((r) => r.code),
  });
}

await rm(OUT, { recursive: true, force: true });
let antes = 0, depois = 0, antesGz = 0, depoisGz = 0;
for await (const file of walk(SRC)) {
  const dest = join(OUT, relative(SRC, file));
  await mkdir(join(dest, '..'), { recursive: true });
  const out = await build(file);
  if (out === null) { await copyFile(file, dest); continue; }
  await writeFile(dest, out);
  const a = (await stat(file)).size, d = Buffer.byteLength(out);
  const ag = gzipSync(await readFile(file)).length, dg = gzipSync(out).length;
  antes += a; depois += d; antesGz += ag; depoisGz += dg;
  console.log(`${relative(SRC, file).padEnd(22)} ${String(a).padStart(7)} -> ${String(d).padStart(7)} bytes   (gzip ${ag} -> ${dg})`);
}
console.log(`\nTotal: ${antes} -> ${depois} bytes (${Math.round((1 - depois / antes) * 100)}% menor), gzip ${antesGz} -> ${depoisGz}`);
