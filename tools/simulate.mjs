// Simulation de stratégies de mise sur le moteur du jeu (1 000 jetons, 10 000 donnes).
//   node tools/simulate.mjs <stratégie> [joueurs=2000] [donnes=10000] > resultat.json
//   node tools/simulate.mjs liste
// Mises en multiples de 5 (plus petit jeton du jeu). Une donne « regardée » (wonging) ne coûte rien
// mais fait avancer le sabot et le compte, comme à une vraie table.
import { Table } from '../js/table-engine.js';
import { DEFAULT_RULES, trueCount, betUnits, coachDecision, INSURANCE_INDEX } from '../js/engine.js';

const START = 1000, CHIP = 5, STEP = 250, VAR = 1.33;
const rules = { ...DEFAULT_RULES };
const floorChip = (x) => Math.floor(x / CHIP) * CHIP;
// Avantage du joueur selon le compte vrai, mesuré sur 4 millions de donnes (tableau + déviations).
export const edge = (tc) => 0.005 * Math.min(tc, 8) - 0.003;

// Chaque stratégie : counter (compte et dévie ?) et bet(tc, bankroll) → mise, ou 0 pour regarder sans jouer.
export const STRATEGIES = {
  'tableau-10': { name: 'Tableau seul, mise 10', counter: false, bet: () => 10 },
  'tableau-5': { name: 'Tableau seul, mise 5', counter: false, bet: () => 5 },
  'echelle-10': { name: 'Comptage, échelle du jeu ×10', counter: true, bet: (tc) => 10 * betUnits(tc) },
  'echelle-5': { name: 'Comptage, échelle du jeu ×5', counter: true, bet: (tc) => 5 * betUnits(tc) },
  'kelly-1': { name: 'Comptage, Kelly', counter: true, bet: (tc, b) => Math.max(CHIP, floorChip(b * edge(tc) / VAR)) },
  'kelly-05': { name: 'Comptage, demi-Kelly', counter: true, bet: (tc, b) => Math.max(CHIP, floorChip(0.5 * b * edge(tc) / VAR)) },
  'wong-kelly-1': { name: 'Comptage + sortir si compte < +1, Kelly', counter: true, bet: (tc, b) => (tc < 1 ? 0 : Math.max(CHIP, floorChip(b * edge(tc) / VAR))) },
  'wong-kelly-05': { name: 'Comptage + sortir si compte < +1, demi-Kelly', counter: true, bet: (tc, b) => (tc < 1 ? 0 : Math.max(CHIP, floorChip(0.5 * b * edge(tc) / VAR))) },
  'wong-kelly-2': { name: 'Comptage + sortir si compte < +1, double Kelly', counter: true, bet: (tc, b) => (tc < 1 ? 0 : Math.max(CHIP, floorChip(2 * b * edge(tc) / VAR))) },
  'wong-kelly-075': { name: 'Comptage + sortir si compte < +1, ¾ Kelly', counter: true, bet: (tc, b) => (tc < 1 ? 0 : Math.max(CHIP, floorChip(0.75 * b * edge(tc) / VAR))) },
  'wong2-kelly-1': { name: 'Comptage + sortir si compte < +2, Kelly', counter: true, bet: (tc, b) => (tc < 2 ? 0 : Math.max(CHIP, floorChip(b * edge(tc) / VAR))) },
  'wong0-kelly-1': { name: 'Comptage + sortir si compte < 0, Kelly', counter: true, bet: (tc, b) => (tc < 0 ? 0 : Math.max(CHIP, floorChip(b * edge(tc) / VAR))) },
  'kelly-2': { name: 'Comptage, double Kelly', counter: true, bet: (tc, b) => Math.max(CHIP, floorChip(2 * b * edge(tc) / VAR)) },
  'wong-echelle-5': { name: 'Comptage + sortir si compte < +1, échelle ×5', counter: true, bet: (tc) => (tc < 1 ? 0 : 5 * betUnits(tc)) },
  'wong-echelle-10': { name: 'Comptage + sortir si compte < +1, échelle ×10', counter: true, bet: (tc) => (tc < 1 ? 0 : 10 * betUnits(tc)) },
};

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tcOf = (t) => trueCount(t.running, t.decksLeft);

function playRound(t, stake, counter) {
  t.deal(stake);
  while (t.phase === 'insurance') t.insurance(counter && tcOf(t) >= INSURANCE_INDEX);
  while (t.phase === 'play') t.act(coachDecision(t.hand.cards, t.dealer[0].r, rules, t.legal(), tcOf(t), counter).expected);
}

export function play(strategy, seed, rounds) {
  const t = new Table(rules, { bankroll: START, rng: mulberry32(seed) });
  const curve = [START];
  let wagered = 0, played = 0, peakBet = 0;
  for (let n = 1; n <= rounds; n++) {
    if (t.bankroll >= CHIP) {
      const tc = t.needsShuffle ? 0 : tcOf(t);
      const want = strategy.bet(tc, t.bankroll);
      if (want > 0) {
        const stake = Math.min(floorChip(t.bankroll), want);
        playRound(t, stake, strategy.counter);
        wagered += t.hands.reduce((s, h) => s + h.bet, 0);
        played++;
        peakBet = Math.max(peakBet, stake);
      } else {
        // On regarde la donne sans miser : le sabot avance, notre cagnotte ne bouge pas.
        const mine = t.bankroll;
        t.bankroll = 1e9;
        playRound(t, CHIP, strategy.counter);
        t.bankroll = mine;
      }
    }
    if (n % STEP === 0) curve.push(t.bankroll);
  }
  return { final: t.bankroll, curve, wagered, played, peakBet };
}

export function summarize(runs) {
  const N = runs.length;
  const f = runs.map((r) => r.final).sort((a, b) => a - b);
  const q = (p) => f[Math.floor(p * (N - 1))];
  const W = runs.reduce((s, r) => s + r.wagered, 0);
  const pts = runs[0].curve.length;
  const at = (fn) => Array.from({ length: pts - 1 }, (_, i) => runs.filter((r) => fn(r.curve[i + 1])).length / N);
  return {
    pWin: f.filter((x) => x > START).length / N,
    pRuin: f.filter((x) => x < CHIP).length / N,
    pHalf: f.filter((x) => x < START / 2).length / N,
    mean: f.reduce((a, b) => a + b, 0) / N,
    p10: q(0.1), p25: q(0.25), median: q(0.5), p75: q(0.75), p90: q(0.9),
    edge: (f.reduce((a, b) => a + b, 0) - START * N) / W,
    handsPlayed: runs.reduce((s, r) => s + r.played, 0) / N,
    avgBet: W / runs.reduce((s, r) => s + r.played, 0),
    peakBet: runs.map((r) => r.peakBet).sort((a, b) => a - b)[Math.floor(N / 2)],
    probCurve: at((x) => x > START),
    ruinCurve: at((x) => x < CHIP),
  };
}

// Avantage et mains gagnées selon le compte vrai au moment de la donne (source de EDGE_BY_TC).
function byCount(rounds = 4e6) {
  const t = new Table(rules, { bankroll: 1e12, rng: mulberry32(7) });
  const B = {};
  for (let i = 0; i < rounds; i++) {
    const tc = Math.max(-4, Math.min(6, t.needsShuffle ? 0 : tcOf(t)));
    playRound(t, 10, true);
    const u = t.result.net / 10, b = (B[tc] ??= { n: 0, w: 0, s: 0 });
    b.n++; b.s += u; if (u > 0) b.w++;
  }
  return Object.entries(B).map(([tc, b]) => ({ tc: +tc, ev: +(b.s / b.n).toFixed(3), win: +(b.w / b.n).toFixed(3), share: +(b.n / rounds).toFixed(3) }))
    .sort((a, b) => a.tc - b.tc);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [key, players = 2000, rounds = 10000] = process.argv.slice(2);
  if (key === 'compte') { console.log(JSON.stringify(byCount(Number(players === 2000 ? 4e6 : players)))); process.exit(0); }
  if (!STRATEGIES[key]) { console.log(Object.keys(STRATEGIES).join('\n')); process.exit(key === 'liste' ? 0 : 1); }
  const s = STRATEGIES[key];
  const runs = [];
  for (let p = 0; p < Number(players); p++) runs.push(play(s, 1 + p, Number(rounds)));
  console.log(JSON.stringify({ key, name: s.name, players: Number(players), rounds: Number(rounds), ...summarize(runs) }));
}
