import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isNewer, readVersion } from '../js/update.js';
import { VERSION } from '../js/version.js';

test('mise à jour : lecture et comparaison des versions', () => {
  assert.equal(readVersion(readFileSync('js/version.js', 'utf8')), VERSION);
  assert.ok(isNewer('1.4.10', '1.4.9'));
  assert.ok(isNewer('2.0.0', '1.9.9'));
  assert.ok(!isNewer('1.4.2', '1.4.2'));
  assert.ok(!isNewer('1.4.1', '1.4.2'));
});

test('adresses versionnées : chaque module est dans la carte d’import, à la version courante', () => {
  const html = readFileSync('index.html', 'utf8');
  const { imports } = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]);
  const modules = ['js', 'js/screens']
    .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => `./${dir}/${f}`))
    .filter((f) => f !== './js/app.js');
  for (const f of modules) assert.equal(imports[f], `${f}?v=${VERSION}`, `lancer node tools/version.mjs ${VERSION}`);
  assert.equal(Object.keys(imports).length, modules.length);
  assert.ok(html.includes(`js/app.js?v=${VERSION}`) && html.includes(`css/style.css?v=${VERSION}`));
  assert.ok(readFileSync('sw.js', 'utf8').includes(`const CACHE = 'bjt-${VERSION}'`));
});
