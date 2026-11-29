import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, LIMITS } from '../server/sync-core.js';
import { merge } from '../js/sync-merge.js';

const memory = () => {
  const m = new Map();
  return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); } };
};
const data = (xp = 0) => ({ xp, stars: {} });

test('créer un code, associer un second appareil, sauvegarder', async () => {
  const store = memory();
  const a = await handle('new', { data: data(10) }, { store, ip: 'a' });
  assert.match(a.body.code, /^\d{4}$/);
  const b = await handle('join', { code: a.body.code }, { store, ip: 'b' });
  assert.equal(b.body.data.xp, 10);
  assert.notEqual(b.body.token, a.body.token);
  const saved = await handle('save', { code: a.body.code, token: b.body.token, baseRev: 1, data: data(20) }, { store, ip: 'b' });
  assert.equal(saved.body.rev, 2);
  const stale = await handle('save', { code: a.body.code, token: a.body.token, baseRev: 1, data: data(15) }, { store, ip: 'a' });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.data.xp, 20);
});

test('on ne peut pas écrire avec le seul code', async () => {
  const store = memory();
  const a = await handle('new', { data: data(10) }, { store, ip: 'a' });
  const res = await handle('save', { code: a.body.code, token: 'faux', baseRev: 1, data: data(0) }, { store, ip: 'pirate' });
  assert.equal(res.status, 403);
});

test('deux joueurs ne reçoivent jamais le même code', async () => {
  const store = memory();
  const codes = ['1234', '1234', '5678'];
  const makeCode = () => codes.shift();
  const a = await handle('new', { data: data() }, { store, ip: 'a', makeCode });
  const b = await handle('new', { data: data() }, { store, ip: 'b', makeCode });
  assert.deepEqual([a.body.code, b.body.code], ['1234', '5678']);
});

test('deviner un code est limité, sans bloquer les appareils déjà associés', async () => {
  const store = memory();
  const a = await handle('new', { data: data() }, { store, ip: 'a', makeCode: () => '4321' });
  for (let i = 0; i < LIMITS.failsPerIp; i++) {
    assert.equal((await handle('join', { code: `000${i}` }, { store, ip: 'x', now: 1000 + i })).status, 404);
  }
  assert.equal((await handle('join', { code: '4321' }, { store, ip: 'x', now: 2000 })).status, 429);
  assert.equal((await handle('join', { code: '4321' }, { store, ip: 'x', now: 2000 + LIMITS.failWindow })).status, 200);
  // Limite globale : même en changeant d'adresse à chaque essai.
  for (let i = 0; i < LIMITS.failsTotal; i++) await handle('join', { code: '9999' }, { store, ip: `y${i}`, now: 5e7 });
  assert.equal((await handle('join', { code: '4321' }, { store, ip: 'neuf', now: 5e7 })).status, 429);
  assert.equal((await handle('save', { code: '4321', token: a.body.token, baseRev: 1, data: data(5) }, { store, ip: 'a', now: 5e7 })).status, 200);
});

test('entrées invalides refusées et créations limitées', async () => {
  const store = memory();
  assert.equal((await handle('join', { code: '12' }, { store, ip: 'a' })).status, 400);
  assert.equal((await handle('new', { data: { xp: 'x' } }, { store, ip: 'a' })).status, 400);
  assert.equal((await handle('new', { data: { ...data(), big: 'x'.repeat(LIMITS.maxBytes) } }, { store, ip: 'a' })).status, 400);
  for (let i = 0; i < LIMITS.createsPerIp; i++) await handle('new', { data: data() }, { store, ip: 'z' });
  assert.equal((await handle('new', { data: data() }, { store, ip: 'z' })).status, 429);
});

test('la fusion ne perd aucun acquis', () => {
  const phone = { updatedAt: 1, xp: 300, answers: 40, correct: 30, stars: { s1: 3 }, best: { s1: 100 }, theme: 'nuit',
    cells: { a: { n: 5, w: 0 } }, rewards: {}, streak: { last: '2026-11-28', days: 4 }, table: { hands: 10, bankroll: 900 } };
  const pc = { updatedAt: 2, xp: 120, answers: 12, correct: 9, stars: { s1: 1, c1: 2 }, best: { s1: 90 }, theme: 'clair',
    cells: { a: { n: 2, w: 4 }, b: { n: 1, w: 2 } }, rewards: {}, streak: { last: '2026-11-29', days: 1 }, table: { hands: 3, bankroll: 1200 } };
  for (const m of [merge(phone, pc), merge(pc, phone)]) {
    assert.equal(m.xp, 300);
    assert.deepEqual(m.stars, { s1: 3, c1: 2 });
    assert.deepEqual(m.cells, { a: { n: 5, w: 0 }, b: { n: 1, w: 2 } });
    assert.equal(m.theme, 'clair');
    assert.deepEqual(m.streak, pc.streak);
    assert.deepEqual([m.table.hands, m.table.bankroll], [10, 1200]);
  }
});
