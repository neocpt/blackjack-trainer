// Simulation : bots « tableau seul » et « tableau + comptage Hi-Lo » sur le moteur du jeu.
// node tools/simulate.mjs [mains=10000] [joueurs=1000] [unité=10] > resultats.json
import { Table } from '../js/table-engine.js';
import { DEFAULT_RULES, trueCount, betUnits, coachDecision, INSURANCE_INDEX } from '../js/engine.js';

const HANDS = Number(process.argv[2] || 10000);
const PLAYERS = Number(process.argv[3] || 1000);
const UNIT = Number(process.argv[4] || 10);
const START = 1000;
const STEP = 250;
const rules = { ...DEFAULT_RULES };

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tcOf = (t) => trueCount(t.running, t.decksLeft);

function play(counter, seed) {
  const t = new Table(rules, { bankroll: START, rng: mulberry32(seed) });
  const curve = [START];
  let wagered = 0, played = 0, won = 0, lost = 0;
  for (let n = 1; n <= HANDS; n++) {
    if (t.bankroll >= UNIT) {
      const tc = t.needsShuffle ? 0 : tcOf(t);
      const bet = Math.min(t.bankroll, counter ? UNIT * betUnits(tc) : UNIT);
      t.deal(bet);
      while (t.phase === 'insurance') t.insurance(counter && tcOf(t) >= INSURANCE_INDEX);
      while (t.phase === 'play') {
        const can = t.legal();
        const a = coachDecision(t.hand.cards, t.dealer[0].r, rules, can, tcOf(t), counter).expected;
        t.act(a);
      }
      const net = t.result.net;
      wagered += t.hands.reduce((s, h) => s + h.bet, 0);
      played++;
      if (net > 0) won++; else if (net < 0) lost++;
    }
    if (n % STEP === 0) curve.push(t.bankroll);
  }
  return { final: t.bankroll, curve, wagered, played, won, lost };
}

const out = { hands: HANDS, players: PLAYERS, unit: UNIT, start: START, step: STEP, rules, bots: {} };
for (const [key, counter] of [['basic', false], ['counter', true]]) {
  const t0 = Date.now();
  const runs = [];
  for (let p = 0; p < PLAYERS; p++) runs.push(play(counter, 1 + p)); // mêmes graines : mêmes sabots au départ
  process.stderr.write(`${key}: ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
  out.bots[key] = runs;
}
console.log(JSON.stringify(out));
