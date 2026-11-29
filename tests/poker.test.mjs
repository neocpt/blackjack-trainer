import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeShoe } from '../js/engine.js';
import { evaluate, compare, describe } from '../js/poker-hand.js';
import { PokerTable, BB, BUY_IN } from '../js/poker-engine.js';
import { range, handClass, gridClass, combos, equity, potOdds, advice, OPEN, GRID_RANKS, positionOf } from '../js/poker-strategy.js';
import { botAction, BOTS } from '../js/poker-bots.js';

const c = (t) => ({ r: t.slice(0, -1), s: t.slice(-1) });
const cards = (text) => text.split(' ').map(c);
const ev = (text) => evaluate(cards(text));

test('classement des mains', () => {
  const order = ['A♠ K♦ 9♣ 5♥ 2♠', '2♠ 2♦ 9♣ 5♥ 3♠', '2♠ 2♦ 3♣ 3♥ 4♠', '2♠ 2♦ 2♣ 5♥ 3♠', 'A♠ 2♦ 3♣ 4♥ 5♠',
    '2♠ 4♠ 6♠ 8♠ 10♠', '2♠ 2♦ 2♣ 3♥ 3♠', '2♠ 2♦ 2♣ 2♥ 3♠', 'A♠ 2♠ 3♠ 4♠ 5♠'].map(ev);
  order.forEach((hand, i) => assert.equal(hand.cat, i, describe(hand)));
  for (let i = 1; i < order.length; i++) assert.equal(compare(order[i], order[i - 1]), 1);
});

test('cas fins : roue, kickers, meilleure main parmi sept', () => {
  assert.equal(compare(ev('A♠ 2♦ 3♣ 4♥ 5♠'), ev('2♦ 3♣ 4♥ 5♠ 6♦')), -1);
  assert.equal(compare(ev('A♠ A♦ K♣ 7♥ 2♠'), ev('A♣ A♥ Q♣ 7♦ 2♦')), 1);
  assert.equal(compare(ev('A♠ K♦ Q♣ J♥ 9♠'), ev('A♦ K♣ Q♥ J♠ 9♦')), 0);
  assert.equal(describe(ev('K♠ K♦ 9♣ 9♥ 2♠ 2♦ A♣')), 'Double paire Rois et 9');
  assert.equal(describe(ev('5♠ 5♦ 5♣ 8♥ 8♠ 8♦ A♣')), 'Full aux 8 par les 5');
  assert.equal(describe(ev('10♥ J♥ Q♥ K♥ A♥ 2♠ 2♦')), 'Quinte flush royale');
});

test('fréquences sur 5 cartes conformes aux probabilités connues', () => {
  const counts = Array(9).fill(0);
  const deck = makeShoe(1);
  for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) for (let k = j + 1; k < 52; k++)
    for (let l = k + 1; l < 52; l++) for (let m = l + 1; m < 52; m++) counts[evaluate([deck[i], deck[j], deck[k], deck[l], deck[m]]).cat]++;
  assert.deepEqual(counts, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
});

// Distribution : à partir du joueur à gauche du bouton (bouton au siège 0 ici), une carte chacun, deux tours.
const rigged = (stacks, holes, board) => {
  const n = stacks.length;
  const order = Array.from({ length: n }, (_, i) => (i + 1) % n);
  const dealt = [0, 1].flatMap((round) => order.map((i) => c(holes[i].split(' ')[round])));
  const [f1, f2, f3, turn, river] = cards(board);
  const burn = c('2♣');
  const table = new PokerTable(stacks.map((stack, i) => ({ name: `J${i}`, stack })), { deck: [...dealt, burn, f1, f2, f3, burn, turn, burn, river] });
  table.startHand();
  return table;
};

test('blindes, ordre de parole et option de la grosse blinde', () => {
  const t = rigged([1000, 1000, 1000], ['A♠ A♦', 'K♠ K♦', 'Q♠ Q♦'], '3♥ 7♦ 9♣ J♠ 4♥');
  assert.deepEqual([t.button, t.sbSeat, t.bbSeat, t.toAct], [0, 1, 2, 0]);
  t.act('call');
  t.act('call');
  assert.equal(t.toAct, 2);
  assert.equal(t.legal().check, true);
  t.act('check');
  assert.equal(t.street, 'flop');
  assert.equal(t.toAct, 1);
});

test('à deux : le bouton paie la petite blinde et parle en premier avant le flop', () => {
  const t = rigged([1000, 1000], ['A♠ A♦', 'K♠ K♦'], '3♥ 7♦ 9♣ J♠ 4♥');
  assert.deepEqual([t.button, t.sbSeat, t.bbSeat, t.toAct], [0, 0, 1, 0]);
  t.act('call');
  t.act('check');
  assert.equal(t.toAct, 1);
});

test('pots annexes : chacun ne gagne que ce qu’il peut couvrir', () => {
  // J0 (100) a la meilleure main, J1 (300) la deuxième, J2 (1000) la moins bonne.
  const t = rigged([100, 300, 1000], ['A♠ A♦', 'K♠ K♦', 'Q♠ Q♦'], '3♥ 7♦ 9♣ J♠ 4♥');
  t.act('raise', 100);
  t.act('raise', 300);
  t.act('call');
  assert.equal(t.phase, 'done');
  assert.deepEqual(t.result.pots.map((p) => [p.amount, p.winners]), [[300, [0]], [400, [1]]]);
  assert.deepEqual(t.seats.map((s) => s.stack), [300, 400, 700]);
});

test('partage et jeton indivisible', () => {
  const t = rigged([1000, 1000, 1000], ['A♠ K♦', 'A♦ K♠', '2♠ 7♦'], 'Q♥ J♦ 10♣ 4♠ 3♥');
  t.act('call');
  t.act('call');
  t.act('check');
  for (let i = 0; i < 9; i++) t.act('check');
  assert.equal(t.phase, 'done');
  assert.deepEqual(t.result.pots[0].winners, [0, 1]);
  assert.equal(t.seats.reduce((n, s) => n + s.stack, 0), 3000);
});

test('relance minimale, et tapis trop court qui ne rouvre pas les enchères', () => {
  const t = rigged([1000, 1000, 75], ['A♠ A♦', 'K♠ K♦', 'Q♠ Q♦'], '3♥ 7♦ 9♣ J♠ 4♥');
  assert.deepEqual(t.legal().raise, { min: 20, max: 1000 });
  assert.equal(t.act('raise', 19), false);
  t.act('raise', 50);
  t.act('call');
  assert.equal(t.legal().raise.max, 75);
  t.act('raise', 75); // +25, moins qu'une relance complète de 40
  assert.equal(t.toAct, 0);
  assert.equal(t.legal().raise, null);
  assert.equal(t.legal().call, 25);
});

test('tout le monde passe : le pot revient au dernier sans montrer ses cartes', () => {
  const t = rigged([1000, 1000, 1000], ['A♠ A♦', 'K♠ K♦', 'Q♠ Q♦'], '3♥ 7♦ 9♣ J♠ 4♥');
  t.act('raise', 30);
  t.act('fold');
  t.act('fold');
  assert.equal(t.result.showdown, false);
  assert.equal(t.result.net[0], 15);
  assert.ok(t.view(1)[0].cards.every((x) => x === null));
});

test('simulation de 4000 mains avec les adversaires : jamais bloquée, jetons conservés', () => {
  const t = new PokerTable([{ name: 'moi' }, ...BOTS]);
  let money = 6 * BUY_IN;
  for (let h = 0; h < 4000; h++) {
    const broke = t.seats.filter((s) => s.stack <= 0).length;
    money += broke * BUY_IN;
    t.startHand();
    let guard = 0;
    while (t.phase === 'playing') {
      const bot = BOTS[(t.toAct + h) % BOTS.length];
      // Quelques actions au hasard pour explorer les tapis et les petites relances.
      let move = botAction(t, bot);
      if (Math.random() < 0.12 && t.legal().raise) {
        const { min, max } = t.legal().raise;
        move = { type: 'raise', amount: Math.random() < 0.4 ? max : min + Math.floor(Math.random() * (max - min + 1)) };
      }
      assert.ok(t.act(move.type, move.amount), JSON.stringify(move));
      assert.ok(guard++ < 200);
    }
    assert.equal(t.seats.reduce((n, s) => n + s.stack, 0), money, `main ${h}`);
    assert.equal(t.result.net.reduce((a, b) => a + b, 0), 0);
    assert.ok(t.seats.every((s) => s.stack >= 0));
  }
});

test('tableaux avant le flop : notation, taille et ordre des positions', () => {
  assert.deepEqual([...range('QQ+, AQs+')].sort(), ['AA', 'AKs', 'AQs', 'KK', 'QQ']);
  assert.deepEqual([...range('A5s-A3s, 22-44')].sort(), ['22', '33', '44', 'A3s', 'A4s', 'A5s']);
  assert.equal(handClass(cards('7♠ A♠')), 'A7s');
  assert.equal(handClass(cards('10♠ 10♦')), 'TT');
  let total = 0;
  for (let r = 0; r < 13; r++) for (let col = 0; col < 13; col++) total += combos(gridClass(r, col));
  assert.equal(total, 1326);
  const share = (pos) => [...OPEN[pos]].reduce((n, h) => n + combos(h), 0) / 1326;
  assert.ok(share('UTG') < share('HJ') && share('HJ') < share('CO') && share('CO') < share('BTN'));
  for (const [a, b] of [['UTG', 'HJ'], ['HJ', 'CO'], ['CO', 'BTN']]) {
    for (const h of OPEN[a]) assert.ok(OPEN[b].has(h), `${h} ouverte en ${a} mais pas en ${b}`);
  }
  for (const set of Object.values(OPEN)) for (const h of set) assert.ok(GRID_RANKS.includes(h[0]) && GRID_RANKS.includes(h[1]));
});

test('équité et cote du pot', () => {
  assert.ok(Math.abs(equity(cards('A♠ A♦'), [], 1, 20000) - 0.852) < 0.012);
  assert.ok(Math.abs(equity(cards('7♠ 2♦'), [], 1, 20000) - 0.346) < 0.015);
  assert.equal(equity(cards('10♥ J♥'), cards('Q♥ K♥ A♥'), 3, 200), 1);
  assert.equal(potOdds(150, 50), 0.25);
});

test('le conseil propose toujours une action jouable', () => {
  const t = new PokerTable([{ name: 'moi' }, ...BOTS]);
  for (let h = 0; h < 150; h++) {
    t.startHand();
    while (t.phase === 'playing') {
      const tip = advice(t, { iterations: 60 });
      const legal = t.legal();
      assert.ok({ fold: legal.fold, check: legal.check, call: legal.call > 0, raise: !!legal.raise }[tip.action], `${tip.action} ${t.street}`);
      assert.ok(tip.accept.includes(tip.action));
      assert.ok(['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'].includes(positionOf(t, t.toAct)));
      assert.ok(t.act(tip.action, tip.amount));
    }
  }
});

test('questions : réponses cohérentes avec le moteur sur des milliers de tirages', async () => {
  const Q = await import('../js/poker-quiz.js');
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const d = Q.duel();
    const r = compare(evaluate([...d.a, ...d.board]), evaluate([...d.b, ...d.board]));
    assert.equal(d.answer, r > 0 ? 'A' : r < 0 ? 'B' : '=');
    const b = Q.bestFive();
    assert.ok(b.options.includes(b.answer) && new Set(b.options).size === 4);
    const o = Q.outsQuestion();
    seen.add(`${o.kind}:${o.answer}`);
    assert.equal(new Set([...o.hole, ...o.board].map((x) => x.r + x.s)).size, 5);
    const expected = { flush: [9], oesd: [8], gutshot: [4], combo: [12, 15], set: [2], full: [4] }[o.kind];
    assert.ok(expected.includes(o.answer), `${o.kind} ${o.answer}`);
    const odds = Q.oddsQuestion();
    assert.ok(odds.options.includes(odds.answer) && new Set(odds.options).size === odds.options.length && odds.options.length === 4);
    const rule = Q.ruleQuestion();
    assert.ok(rule.options.includes(rule.answer));
    const call = Q.callQuestion();
    assert.equal(call.answer, call.outs / 46 > call.bet / (call.pot + 2 * call.bet) ? 'call' : 'fold');
    const open = Q.openQuestion('CO');
    assert.equal(open.answer, OPEN.CO.has(handClass(open.cards)) ? 'raise' : 'fold');
    const f = Q.facingQuestion();
    assert.equal(handClass(f.cards), f.cls);
  }
  for (const kind of ['flush', 'oesd', 'gutshot', 'combo', 'set', 'full']) assert.ok([...seen].some((s) => s.startsWith(kind)), kind);
});
