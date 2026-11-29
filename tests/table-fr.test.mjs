// Table à plusieurs cases et paris annexes du casino français.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RULES as R } from '../js/engine.js';
import { Table, totalStake, HOLE } from '../js/table-engine.js';
import { plus3, plus3Edge } from '../js/sidebets.js';

const c = (text) => ({ r: text.slice(0, -1), s: text.slice(-1) });
const cards = (...list) => list.map(c);
// Les cartes sont tirées dans l'ordre donné.
const rigged = (list, rules = R) => new Table(rules, {
  shoe: [...Array.from({ length: 200 }, () => c('7♣')), ...cards(...list).reverse()],
});

test('2+1 cartes : combinaisons et paiements du texte officiel', () => {
  assert.equal(plus3(cards('5♠', '6♠', '7♠')).pays, 30);
  assert.equal(plus3(cards('Q♥', 'K♥', 'A♥')).pays, 30);
  assert.equal(plus3(cards('9♠', '9♥', '9♦')).pays, 20);
  assert.equal(plus3(cards('A♠', '2♥', '3♦')).pays, 10);
  assert.equal(plus3(cards('2♣', '9♣', 'K♣')).pays, 5);
  assert.equal(plus3(cards('K♠', 'A♥', '2♦')), null);
  assert.equal(plus3(cards('10♠', 'J♥', 'K♦')), null);
});

test('plusieurs cases : ordre de distribution et jeu case par case', () => {
  // case 1 : 10,9 ; case 2 : 8,8 (séparée : +3 puis +10) ; case 3 : 6,5 doublée (+9) ; croupier 6, caché 10, tire 5
  const t = rigged(['10♠', '8♠', '6♠', '6♦', '9♠', '8♥', '5♠', '10♦', '3♠', '10♥', '9♥', '5♦']);
  t.deal([{ main: 10 }, { main: 10 }, { main: 10 }]);
  assert.deepEqual(t.hands.map((h) => h.cards.map((x) => x.r)), [['10', '9'], ['8', '8'], ['6', '5']]);
  assert.equal(t.dealer.length, 2);
  assert.equal(t.holeHidden, true);
  assert.ok(t.act('S'));
  assert.ok(t.act('P'));
  assert.deepEqual(t.hands.map((h) => h.box), [0, 1, 1, 2]);
  t.act('S');
  t.act('S');
  assert.ok(t.act('D'));
  assert.equal(t.phase, 'done');
  assert.equal(t.result.dealerTotal, 21);
  assert.equal(t.result.net, -50);
});

test('2+1 payé dès la distribution, une fois par case', () => {
  // case 1 : 5♠,6♠ ; case 2 : 9♥,2♦ ; croupier 7♠ visible, 10♦ caché
  const t = rigged(['5♠', '9♥', '7♠', '6♠', '2♦', '10♦']);
  t.deal([{ main: 10, plus3: 5 }, { main: 10, plus3: 5 }]);
  assert.deepEqual(t.boxes.map((b) => [b.side.label, b.side.pay]), [['Tierce flush', 155], ['Perdu', 0]]);
  assert.equal(t.bankroll, 1000 - 30 + 155);
});

test('avec carte cachée : le blackjack du croupier est vérifié avant tout double', () => {
  const t = rigged(['6♠', 'K♠', '5♠', 'A♦', '9♠']);
  t.deal(10);
  assert.equal(t.phase, 'done');
  assert.equal(t.result.net, -10);
});

test('sans carte cachée : un blackjack du croupier prend aussi les doubles', () => {
  const t = rigged(['6♠', '10♠', '5♠', '9♦', 'A♠'], { ...R, hole: 'ENHC' });
  t.deal(10);
  t.act('D');
  assert.equal(t.result.dealerBJ, true);
  assert.equal(t.result.net, -20);
});

test('assurance proposée case par case', () => {
  const t = rigged(['10♠', '9♠', 'A♠', '9♥', '8♠', 'K♠']);
  t.deal([{ main: 10 }, { main: 20 }]);
  assert.equal(t.phase, 'insurance');
  assert.equal(t.insuranceCost(), 5);
  t.insurance(true);
  assert.equal(t.insuranceCost(), 10);
  t.insurance(false);
  assert.equal(t.phase, 'done'); // le croupier vérifie son blackjack
  assert.equal(t.result.insuranceNet, 10);
  assert.equal(t.result.net, -30 + 10);
});

test('mises refusées : banque insuffisante, six cases, mise nulle', () => {
  const t = new Table(R, { bankroll: 100 });
  assert.throws(() => t.deal([{ main: 101 }]));
  assert.throws(() => t.deal([{ main: 90, plus3: 20 }]));
  assert.throws(() => t.deal([{ main: 0, plus3: 5 }]));
  assert.throws(() => t.deal(Array.from({ length: 6 }, () => ({ main: 10 }))));
  assert.equal(t.bankroll, 100);
});

test('avantage du casino sur le 2+1 (6 jeux, barème français)', () => {
  const edge = plus3Edge(6);
  assert.ok(edge > 0.1 && edge < 0.2, String(edge));
});

test('simulation à 5 cases avec 2+1 : jamais bloquée, argent conservé', () => {
  for (const rules of [R, { ...R, hole: 'ENHC' }, { ...R, surrender: true, dealer: 'H17' }]) {
    const t = new Table(rules, { bankroll: 1e9 });
    for (let i = 0; i < 3000; i++) {
      const boxes = Array.from({ length: 1 + (i % 5) }, () => ({ main: 10, plus3: i % 2 ? 5 : 0 }));
      const before = t.bankroll;
      t.deal(boxes);
      let guard = 0;
      while (t.phase === 'insurance') t.insurance(guard++ % 2 === 0);
      while (t.phase === 'play') {
        assert.ok(t.act(t.advice()));
        assert.ok(guard++ < 200);
      }
      const insured = t.boxes.reduce((n, b) => n + b.insurance, 0);
      const staked = totalStake(boxes) + insured + t.hands.reduce((n, h) => n + h.bet, 0) - boxes.reduce((n, b) => n + b.main, 0);
      const paid = t.hands.reduce((n, h) => n + h.pay, 0) + t.boxes.reduce((n, b) => n + (b.side?.pay || 0), 0) + (t.result.dealerBJ ? insured * 3 : 0);
      assert.equal(t.bankroll - before, paid - staked);
      assert.equal(t.result.net, paid - staked);
    }
  }
});

test('journal de distribution : ordre réel des cartes, puis retournement de la carte cachée', () => {
  const t = rigged(['10♠', '8♥', '6♦', '9♣', '7♥', '5♠', '4♦']);
  t.deal([{ main: 10 }, { main: 10 }]);
  const names = () => t.log.map((x) => (x === HOLE ? HOLE : x.r + x.s));
  assert.deepEqual(names(), ['10♠', '8♥', '6♦', '9♣', '7♥', '5♠']);
  t.act('S');
  t.act('S');
  assert.deepEqual(names().slice(6), [HOLE, '4♦', '7♣']);
});

test('journal de distribution : à chaque donne, uniquement les cartes présentes sur le tapis', () => {
  const t = new Table(R, { bankroll: 1e9 });
  for (let i = 0; i < 500; i++) {
    t.deal(Array.from({ length: 1 + (i % 5) }, () => ({ main: 10 })));
    while (t.phase === 'insurance') t.insurance(false);
    while (t.phase === 'play') t.act(t.advice());
    const logged = t.log.filter((x) => x !== HOLE);
    const onTable = [...t.dealer, ...t.hands.flatMap((h) => h.cards)];
    assert.equal(logged.length, onTable.length, `donne ${i + 1}`);
    assert.ok(logged.every((card) => onTable.includes(card)), `donne ${i + 1}`);
  }
});
