// Publie un numéro de version : `node tools/version.mjs 1.5.0`.
// Chaque fichier est demandé avec « ?v=… » : le navigateur ne peut ni réutiliser ni mélanger d'anciens fichiers.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
  console.error('Usage : node tools/version.mjs x.y.z');
  process.exit(1);
}
const edit = (path, pattern, replacement) => {
  const before = readFileSync(path, 'utf8');
  if (!pattern.test(before)) throw new Error(`Repère introuvable dans ${path} : ${pattern}`);
  writeFileSync(path, before.replace(pattern, replacement));
};

const modules = ['js', 'js/screens']
  .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => `./${dir}/${f}`))
  .filter((f) => f !== './js/app.js')
  .sort();
const imports = Object.fromEntries(modules.map((f) => [f, `${f}?v=${version}`]));

edit('js/version.js', /VERSION = '[^']+'/, `VERSION = '${version}'`);
edit('index.html', /<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">${JSON.stringify({ imports })}</script>`);
edit('index.html', /css\/style\.css(\?v=[\d.]+)?/, `css/style.css?v=${version}`);
edit('index.html', /js\/app\.js(\?v=[\d.]+)?/, `js/app.js?v=${version}`);
edit('sw.js', /const CACHE = '[^']+'/, `const CACHE = 'bjt-${version}'`);
console.log(`Version ${version} : ${modules.length} modules versionnés.`);
