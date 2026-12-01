import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { Table } from '../js/table-engine.js';

const R = { ...E.DEFAULT_RULES, hole: 'US' };
// Tableaux de référence 4-8 jeux, colonnes : 2 3 4 5 6 7 8 9 10 A
const check = (cat, rows, rules) => {
  for (const [key, line] of Object.entries(rows)) {
    const want = line.split(' ');
    const got = E.UPS.map((u) => E.strategyCode(cat, key, u, rules));
    assert.deepEqual(got, want, `${cat} ${key}`);
  }
};

test('mains dures S17', () => check('hard', {
  8: 'H H H H H H H H H H', 9: 'H D D D D H H H H H', 10: 'D D D D D D D D H H',
  11: 'D D D D D D D D D H', 12: 'H H S S S H H H H H', 13: 'S S S S S H H H H H',
  16: 'S S S S S H H H H H', 17: 'S S S S S S S S S S',
}, R));

test('mains souples S17', () => check('soft', {
  13: 'H H H D D H H H H H', 14: 'H H H D D H H H H H', 15: 'H H D D D H H H H H',
  16: 'H H D D D H H H H H', 17: 'H D D D D H H H H H', 18: 'S Ds Ds Ds Ds S S H H H',
  19: 'S S S S S S S S S S', 20: 'S S S S S S S S S S',
}, R));

test('paires S17 DAS', () => check('pair', {
  2: 'P P P P P P H H H H', 3: 'P P P P P P H H H H', 4: 'H H H P P H H H H H',
  5: 'D D D D D D D D H H', 6: 'P P P P P H H H H H', 7: 'P P P P P P H H H H',
  8: 'P P P P P P P P P P', 9: 'P P P P P S P P S S', T: 'S S S S S S S S S S',
  A: 'P P P P P P P P P P',
}, R));

test('paires sans DAS', () => check('pair', {
  2: 'H H P P P P H H H H', 4: 'H H H H H H H H H H', 6: 'H P P P P H H H H H',
}, { ...R, das: false }));

test('variantes H17, abandon, sans carte cachée', () => {
  const h = { ...R, dealer: 'H17' };
  assert.equal(E.strategyCode('hard', 11, 'A', h), 'D');
  assert.equal(E.strategyCode('soft', 18, '2', h), 'Ds');
  assert.equal(E.strategyCode('soft', 19, '6', h), 'Ds');
  const sr = { ...R, surrender: true };
  assert.equal(E.strategyCode('hard', 16, '9', sr), 'Rh');
  assert.equal(E.strategyCode('hard', 15, 'A', sr), 'H');
  assert.equal(E.strategyCode('pair', '8', 'A', sr), 'P');
  assert.equal(E.strategyCode('pair', '8', 'A', { ...sr, dealer: 'H17' }), 'Rp');
  assert.equal(E.strategyCode('hard', 17, 'A', { ...sr, dealer: 'H17' }), 'Rs');
  const eu = { ...R, hole: 'ENHC' };
  assert.equal(E.strategyCode('hard', 11, 'T', eu), 'H');
  assert.equal(E.strategyCode('pair', '8', 'T', eu), 'H');
  assert.equal(E.strategyCode('pair', 'A', 'A', eu), 'H');
});

test('bestAction : replis quand une action est interdite', () => {
  const c = (...r) => r.map((x) => ({ r: x, s: '♠' }));
  const none = { double: false, split: false, surrender: false };
  assert.equal(E.bestAction(c('A', '7'), '4', R, none), 'S');
  assert.equal(E.bestAction(c('5', '6'), '6', R, none), 'H');
  assert.equal(E.bestAction(c('A', 'A'), '6', R, none), 'H');
  assert.equal(E.bestAction(c('8', '8'), '10', R, none), 'H');
});

test('Hi-Lo : un paquet complet fait zéro', () => {
  assert.equal(E.countOf(E.makeShoe(1)), 0);
  assert.equal(E.trueCount(7, 2), 3);
  assert.equal(E.trueCount(-3, 2), -2);
});

// Sabot truqué : les cartes sont tirées dans l'ordre donné.
const rigged = (ranks) => {
  const filler = Array.from({ length: 200 }, () => ({ r: '7', s: '♣' }));
  return [...filler, ...ranks.map((r) => ({ r, s: '♠' })).reverse()];
};
const table = (ranks, rules = R) => new Table(rules, { shoe: rigged(ranks) });

test('blackjack payé 3:2', () => {
  const t = table(['A', '9', 'K', '8']);
  t.deal(10);
  assert.equal(t.phase, 'done');
  assert.equal(t.bankroll, 1015);
});

test('compte : la carte cachée n’est comptée qu’une fois révélée', () => {
  const t = table(['10', '6', '8', '5', '10']);
  t.deal(10);
  assert.equal(t.running, 0); // 10 (-1), 6 (+1), 8 (0)
  t.act('S');
  assert.equal(t.running, 0); // 5 (+1) puis 10 (-1)
  assert.equal(t.result.dealerTotal, 21);
});

test('séparation puis double', () => {
  // joueur 8,8 contre 6 ; carte cachée 10 ; main 1 : 3 puis double 10 ; main 2 : 10 ; croupier tire 10
  const t = table(['8', '6', '8', '10', '3', '10', '10', '10']);
  t.deal(10);
  assert.ok(t.act('P'));
  assert.ok(t.act('D'));
  assert.ok(t.act('S'));
  assert.equal(t.phase, 'done');
  assert.equal(t.bankroll, 1030);
});

test('as séparés : une seule carte chacun', () => {
  const t = table(['A', '6', 'A', '10', '5', '9', '10']);
  t.deal(10);
  t.act('P');
  assert.equal(t.phase, 'done');
  assert.deepEqual(t.hands.map((h) => h.cards.length), [2, 2]);
});

test('assurance contre un blackjack du croupier', () => {
  const t = table(['10', 'A', '9', 'K']);
  t.deal(10);
  assert.equal(t.phase, 'insurance');
  t.insurance(true);
  assert.equal(t.phase, 'done');
  assert.equal(t.bankroll, 1000);
});

test('H17 : le croupier tire sur 17 souple', () => {
  const t = table(['10', '6', '8', 'A', '2'], { ...R, dealer: 'H17' });
  t.deal(10);
  t.act('S');
  assert.equal(t.result.dealerTotal, 19);
});

test('simulation aléatoire : aucune donne bloquée, banque cohérente', () => {
  for (const rules of [R, { ...R, hole: 'ENHC' }, { ...R, dealer: 'H17', surrender: true, decks: 1 }]) {
    const t = new Table(rules, { bankroll: 1e7 });
    for (let i = 0; i < 4000; i++) {
      const before = t.bankroll;
      t.deal(10);
      if (t.phase === 'insurance') t.insurance(i % 2 === 0);
      let guard = 0;
      while (t.phase === 'play') {
        assert.ok(t.act(t.advice()), 'conseil jouable');
        assert.ok(guard++ < 60);
      }
      assert.equal(t.bankroll - before, t.result.net);
    }
  }
});

test('mélange annoncé, historique des cartes cohérent avec le compte', () => {
  const t = new Table(R, { bankroll: 1e6 });
  let shuffles = 0;
  for (let i = 0; i < 600; i++) {
    t.deal(10);
    if (i && t.shuffled) shuffles++;
    if (t.phase === 'insurance') t.insurance(false);
    while (t.phase === 'play') t.act(t.advice());
    assert.equal(E.countOf(t.seen), t.running);
    assert.equal(t.seen.length + t.shoe.length + t.burned, R.decks * 52);
    assert.equal(t.burned, 5);
  }
  assert.ok(shuffles > 3);
});

test('avantage selon le compte : négatif sous 0, positif dès +1, croissant de −4 à +6', () => {
  const ev = Object.fromEntries(E.EDGE_BY_TC.map((d) => [d.tc, d.ev]));
  assert.ok(ev[-1] < 0 && ev[1] > 0);
  assert.ok(ev[-4] < ev[0] && ev[0] < ev[3] && ev[3] < ev[6]);
  assert.deepEqual(E.EDGE_BY_TC.map((d) => d.tc), [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]);
});
