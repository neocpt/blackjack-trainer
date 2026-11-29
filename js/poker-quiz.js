// Fabriques de questions du poker (pures : elles renvoient des données, l'écran les dessine).
// Toutes les réponses chiffrées sont calculées par le moteur, pas écrites à la main.
import { makeShoe } from './engine.js';
import { evaluate, compare, describe, CATEGORIES } from './poker-hand.js';
import { GRID_RANKS, OPEN, gridClass, facingRaise, potOdds } from './poker-strategy.js';

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const int = (a, b, rng) => a + Math.floor(rng() * (b - a + 1));
const SUITS = ['♠', '♥', '♦', '♣'];
const shuffle = (list, rng) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Laquelle des deux mains gagne, sur un même tableau ? */
export function duel(rng = Math.random) {
  for (;;) {
    const deck = makeShoe(1, rng);
    const board = deck.slice(0, 5), a = deck.slice(5, 7), b = deck.slice(7, 9);
    const ha = evaluate([...a, ...board]), hb = evaluate([...b, ...board]);
    const result = compare(ha, hb);
    // Les égalités et les « hauteurs » contre « hauteurs » sont gardées rares : elles apprennent moins vite.
    if ((result === 0 && rng() > 0.15) || (ha.cat === 0 && hb.cat === 0 && rng() > 0.15)) continue;
    return { board, a, b, answer: result > 0 ? 'A' : result < 0 ? 'B' : '=', names: [describe(ha), describe(hb)] };
  }
}

/** Quelle est la meilleure combinaison possible avec ces sept cartes ? */
export function bestFive(rng = Math.random) {
  // On vise une catégorie au hasard pour ne pas poser que des paires.
  const target = int(0, 6, rng);
  let cards, hand;
  for (let tries = 0; tries < 4000; tries++) {
    cards = makeShoe(1, rng).slice(0, 7);
    hand = evaluate(cards);
    if (hand.cat === target) break;
  }
  const others = shuffle(CATEGORIES.map((_, i) => i).filter((i) => i !== hand.cat && Math.abs(i - hand.cat) <= 3), rng).slice(0, 3);
  return { hole: cards.slice(0, 2), board: cards.slice(2), answer: hand.cat, options: [hand.cat, ...others].sort((a, b) => a - b), name: describe(hand) };
}

/** Deux cartes réelles correspondant à une case de la grille. */
export function dealClass(cls, rng = Math.random) {
  const rank = (r) => (r === 'T' ? '10' : r);
  const suits = shuffle(SUITS, rng);
  const suited = cls[2] === 's';
  return [{ r: rank(cls[0]), s: suits[0] }, { r: rank(cls[1]), s: suited ? suits[0] : suits[1] }];
}

const ALL_CLASSES = GRID_RANKS.flatMap((_, row) => GRID_RANKS.map((__, col) => gridClass(row, col)));
/** Une main est « à la frontière » si une case voisine de la grille a une autre réponse. */
function isEdge(cls, decide) {
  for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) {
    if (gridClass(r, c) !== cls) continue;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
      .some(([y, x]) => y >= 0 && y < 13 && x >= 0 && x < 13 && decide(gridClass(y, x)) !== decide(cls));
  }
  return false;
}
/** Tire surtout les mains qui font réfléchir : jouables et frontières, quelques évidences. */
function drawClass(decide, rng, previous) {
  const edge = ALL_CLASSES.filter((h) => isEdge(h, decide));
  const played = ALL_CLASSES.filter((h) => decide(h) !== 'fold');
  for (;;) {
    const x = rng();
    const cls = pick(x < 0.5 ? edge : x < 0.8 ? played : ALL_CLASSES, rng);
    if (cls !== previous) return cls;
  }
}

export function openQuestion(position, rng = Math.random, previous) {
  const decide = (h) => (OPEN[position].has(h) ? 'raise' : 'fold');
  const cls = drawClass(decide, rng, previous);
  return { position, cls, cards: dealClass(cls, rng), answer: decide(cls) };
}

export function facingQuestion(rng = Math.random, previous) {
  const inBB = rng() < 0.35;
  const decide = (h) => facingRaise(h, inBB);
  const cls = drawClass(decide, rng, previous);
  return { inBB, cls, cards: dealClass(cls, rng), answer: decide(cls) };
}

// ---- Tirages et « outs » ----
const RANK_LIST = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const DRAWS = [
  { id: 'flush', goal: 4, label: 'une quinte ou une couleur' },
  { id: 'oesd', goal: 4, label: 'une quinte ou une couleur' },
  { id: 'gutshot', goal: 4, label: 'une quinte ou une couleur' },
  { id: 'combo', goal: 4, label: 'une quinte ou une couleur' },
  { id: 'set', goal: 3, label: 'un brelan ou mieux' },
  { id: 'full', goal: 6, label: 'un full ou mieux' },
];
const EXPECTED = { flush: [9], oesd: [8], gutshot: [4], combo: [12, 15], set: [2], full: [4] };

/** Les cartes restantes qui donnent au moins la catégorie visée. */
export function countOuts(hole, board, goal) {
  const used = new Set([...hole, ...board].map((c) => c.r + c.s));
  return makeShoe(1, () => 0.5).filter((c) => !used.has(c.r + c.s) && evaluate([...hole, ...board, c]).cat >= goal);
}

export function outsQuestion(rng = Math.random) {
  const kind = pick(DRAWS, rng);
  for (;;) {
    const deck = makeShoe(1, rng);
    let hole = deck.slice(0, 2);
    const board = deck.slice(2, 5);
    // On fabrique plus facilement certaines situations en imposant des paires ou des couleurs.
    if (kind.id === 'set' || kind.id === 'full') {
      const rank = pick(RANK_LIST, rng);
      const suits = shuffle(SUITS, rng);
      if (kind.id === 'set') hole = [{ r: rank, s: suits[0] }, { r: rank, s: suits[1] }];
      else board[0] = { r: hole[0].r, s: suits.find((s) => s !== hole[0].s) }, board[1] = { r: hole[1].r, s: suits.find((s) => s !== hole[1].s) };
    }
    const all = [...hole, ...board];
    if (new Set(all.map((c) => c.r + c.s)).size !== 5) continue;
    const now = evaluate(all).cat;
    const boardRanks = new Set(board.map((c) => c.r)).size;
    if (boardRanks !== 3) continue;
    const flushCount = Math.max(...SUITS.map((s) => all.filter((c) => c.s === s).length));
    if (kind.id === 'set' && (now !== 1 || flushCount >= 4)) continue;
    if (kind.id === 'full' && (now !== 2 || flushCount >= 4 || hole[0].r === hole[1].r)) continue;
    if (kind.goal === 4 && now > 1) continue;
    if (kind.id === 'flush' && flushCount !== 4) continue;
    if ((kind.id === 'oesd' || kind.id === 'gutshot') && flushCount >= 4) continue;
    if (kind.id === 'combo' && flushCount !== 4) continue;
    const outs = countOuts(hole, board, kind.goal);
    if (!EXPECTED[kind.id].includes(outs.length)) continue;
    // Le tirage doit dépendre des cartes du joueur.
    return { kind: kind.id, goal: kind.label, hole, board, answer: outs.length, outs };
  }
}

/** Règle des 2 et 4. */
export function ruleQuestion(rng = Math.random) {
  const outs = pick([4, 8, 9, 12, 15, 2, 6], rng);
  const flop = rng() < 0.5;
  const answer = outs * (flop ? 4 : 2);
  const options = shuffle([...new Set([answer, outs * (flop ? 2 : 4), answer + 7, Math.max(2, answer - 6), answer + 14])].slice(0, 4), rng).sort((a, b) => a - b);
  // Probabilité exacte, pour montrer la qualité de l'approximation.
  const exact = flop ? 1 - ((47 - outs) / 47) * ((46 - outs) / 46) : outs / 46;
  return { outs, flop, answer, options, exact };
}

export function oddsQuestion(rng = Math.random) {
  const pot = pick([60, 100, 120, 200, 300], rng);
  const fraction = pick([0.25, 1 / 3, 0.5, 2 / 3, 1, 2], rng);
  const bet = Math.round(pot * fraction);
  const answer = Math.round(potOdds(pot + bet, bet) * 100);
  const wrong = [Math.round((bet / pot) * 100), Math.round((bet / (pot + bet)) * 100), answer + 8, Math.max(5, answer - 7), answer + 15];
  const options = [answer, ...shuffle([...new Set(wrong)].filter((v) => Math.abs(v - answer) > 3), rng).slice(0, 3)].sort((a, b) => a - b);
  return { pot, bet, answer, options };
}

/** Suivre ou passer avec un tirage, à une carte de la fin. Seuls les cas nets sont posés. */
export function callQuestion(rng = Math.random) {
  for (;;) {
    const outs = pick([4, 8, 9, 12, 15, 2], rng);
    const pot = pick([60, 100, 150, 200, 300], rng);
    const bet = Math.round(pot * pick([0.15, 0.25, 0.5, 0.75, 1], rng));
    const need = potOdds(pot + bet, bet);
    const chance = outs / 46;
    if (Math.abs(chance - need) < 0.04) continue;
    return { outs, pot, bet, need, chance, answer: chance > need ? 'call' : 'fold' };
  }
}

