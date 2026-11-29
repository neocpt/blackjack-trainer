import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { ALL_LEVELS } from '../js/levels.js';
import { ROWS, DEVIATIONS, DEFAULT_RULES, bestAction } from '../js/engine.js';

test('niveaux : identifiants uniques et cases existantes', () => {
  assert.equal(new Set(ALL_LEVELS.map((l) => l.id)).size, ALL_LEVELS.length);
  for (const l of ALL_LEVELS) for (const [cat, rows] of l.cells || []) {
    for (const r of rows) assert.ok(ROWS[cat].includes(r), `${l.id} ${cat} ${r}`);
  }
});

test('déviations : une des deux actions est celle du tableau', () => {
  const can = { double: true, split: true, surrender: false };
  for (const d of DEVIATIONS) {
    const base = bestAction(d.cards.map((r) => ({ r, s: '♠' })), d.up, DEFAULT_RULES, can);
    assert.ok([d.at, d.below].includes(base), `${d.name} : tableau = ${base}`);
  }
});

test('hors ligne : tous les fichiers du jeu sont mis en cache', () => {
  const sw = readFileSync('sw.js', 'utf8');
  const lists = [...sw.matchAll(/\.\.\.\[([^\]]+)\]\.map\(\(f\) => `([^`]+)`\)/g)]
    .flatMap((m) => m[1].match(/[\w-]+(?=')/g).map((f) => m[2].replace('${f}', f)));
  const files = ['js', 'js/screens'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  for (const f of files) assert.ok(lists.includes(f), `${f} absent de sw.js`);
  for (const f of lists) assert.ok(existsSync(f), `${f} introuvable`);
});
