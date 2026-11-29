// Repères pour débuter en cash game à 6 : mains à jouer avant le flop selon la position, calculs et conseil.
// Ces tableaux sont une simplification pédagogique, pas la solution exacte d'un solveur.
import { makeShoe } from './engine.js';
import { evaluate, compare } from './poker-hand.js';
import { BB } from './poker-engine.js';

export const GRID_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const index = (r) => GRID_RANKS.indexOf(r);
const short = (r) => (r === '10' ? 'T' : r);

/** « AKs » (assorties), « AKo » (dépareillées) ou « TT » (paire). */
export function handClass(cards) {
  let [a, b] = cards.map((c) => ({ r: short(c.r), s: c.s }));
  if (index(a.r) > index(b.r)) [a, b] = [b, a];
  if (a.r === b.r) return a.r + b.r;
  return a.r + b.r + (a.s === b.s ? 's' : 'o');
}
/** Case de la grille 13 × 13 : assorties au-dessus de la diagonale. */
export const gridClass = (row, col) => (row === col ? GRID_RANKS[row] + GRID_RANKS[col]
  : row < col ? `${GRID_RANKS[row]}${GRID_RANKS[col]}s` : `${GRID_RANKS[col]}${GRID_RANKS[row]}o`);
export const combos = (cls) => (cls.length === 2 ? 6 : cls[2] === 's' ? 4 : 12);

/** Développe « 55+, A9s+, A5s-A4s, KQo ». */
export function range(text) {
  const out = new Set();
  for (const part of text.split(',').map((p) => p.trim()).filter(Boolean)) {
    const [from, to] = part.replace('+', '').split('-');
    if (from[0] === from[1]) {
      const low = index(from[0]);
      const high = part.endsWith('+') ? 0 : to ? index(to[0]) : low;
      for (let i = Math.min(low, high); i <= Math.max(low, high); i++) out.add(GRID_RANKS[i] + GRID_RANKS[i]);
    } else {
      const [a, b, kind] = from;
      const low = index(b);
      const high = part.endsWith('+') ? index(a) + 1 : to ? index(to[1]) : low;
      for (let i = Math.min(low, high); i <= Math.max(low, high); i++) out.add(a + GRID_RANKS[i] + kind);
    }
  }
  return out;
}

export const POSITIONS = {
  UTG: { name: 'Premier à parler (UTG)', text: '55+, A9s+, A5s-A4s, KTs+, QTs+, JTs, T9s, AJo+, KQo' },
  HJ: { name: 'Milieu (HJ)', text: '44+, A7s+, A5s-A3s, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+' },
  CO: { name: 'Avant le bouton (CO)', text: '22+, A2s+, K8s+, Q9s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo' },
  BTN: { name: 'Bouton (BTN)', text: '22+, A2s+, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 64s+, 54s, A2o+, K9o+, Q9o+, J9o+, T9o, 98o' },
  SB: { name: 'Petite blinde (SB)', text: '22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 76s, 65s, A7o+, A5o, K9o+, QTo+, JTo' },
};
export const OPEN = Object.fromEntries(Object.entries(POSITIONS).map(([k, v]) => [k, range(v.text)]));

// Face à une seule relance (repère unique quelle que soit la position de la relance).
export const THREE_BET = range('QQ+, AKs, AKo');
export const CALL = range('22-JJ, AQs-ATs, KQs-KJs, QJs, JTs, T9s, 98s, AQo');
export const BB_CALL = new Set([...CALL, ...range('A2s+, K9s+, Q9s+, J9s+, T8s+, 97s+, 87s, 76s, 65s, AJo-ATo, KQo-KJo, QJo')]);
export const facingRaise = (cls, inBB) => (THREE_BET.has(cls) ? 'raise' : (inBB ? BB_CALL : CALL).has(cls) ? 'call' : 'fold');

/** Nom de la position d'un siège (de 2 à 6 joueurs). */
export function positionOf(table, seat) {
  if (seat === table.bbSeat) return 'BB';
  if (seat === table.button) return 'BTN';
  if (seat === table.sbSeat) return 'SB';
  const n = table.seats.length;
  const beforeButton = (table.button - seat + n) % n; // 1 = juste avant le bouton
  return beforeButton === 1 ? 'CO' : beforeButton === 2 ? 'HJ' : 'UTG';
}

/** Probabilité de gagner (égalités partagées) contre des mains tirées au hasard, par simulation. */
export function equity(hole, board, opponents = 1, iterations = 600, rng = Math.random) {
  const used = new Set([...hole, ...board].map((c) => c.r + c.s));
  const deck = makeShoe(1, () => 0.5).filter((c) => !used.has(c.r + c.s));
  let score = 0;
  for (let it = 0; it < iterations; it++) {
    // Mélange partiel : seules les cartes nécessaires sont tirées.
    const need = opponents * 2 + 5 - board.length;
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(rng() * (deck.length - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const full = board.concat(deck.slice(0, 5 - board.length));
    let at = 5 - board.length;
    const mine = evaluate(hole.concat(full));
    let tied = 1, lost = false;
    for (let o = 0; o < opponents; o++) {
      const result = compare(mine, evaluate([deck[at++], deck[at++], ...full]));
      if (result < 0) { lost = true; break; }
      if (result === 0) tied++;
    }
    if (!lost) score += 1 / tied;
  }
  return score / iterations;
}

/** Part minimale de victoires pour que suivre soit rentable. */
export const potOdds = (pot, toCall) => toCall / (pot + toCall);
export const percent = (x) => `${Math.round(x * 100)} %`;

/** Mise arrondie et ramenée dans les bornes permises. */
export const clampRaise = (legal, amount) => Math.max(legal.raise.min, Math.min(legal.raise.max, Math.round(amount)));

/**
 * Conseil pour le joueur qui doit parler.
 * `accept` liste les actions jugées correctes (deux quand la décision est serrée).
 */
export function advice(table, { rng = Math.random, iterations = 700 } = {}) {
  const seat = table.toAct;
  const me = table.seats[seat];
  const legal = table.legal();
  const make = (action, why, amount, accept = [action]) => ({
    action, why, accept,
    amount: action === 'raise' && legal.raise ? clampRaise(legal, amount) : undefined,
  });

  if (table.street === 'preflop') {
    const cls = handClass(me.cards);
    const pos = positionOf(table, seat);
    const limpers = table.history.filter((a) => a.street === 'preflop' && a.type === 'call').length;
    if (!table.raises) {
      if (pos === 'BB') {
        const strong = OPEN.HJ.has(cls);
        return strong && legal.raise ? make('raise', `${cls} est assez forte pour relancer les joueurs qui ont seulement suivi.`, BB * (3 + limpers), ['raise', 'check'])
          : make('check', 'Personne n’a relancé : tu vois le flop gratuitement.');
      }
      return OPEN[pos].has(cls) && legal.raise
        ? make('raise', `${cls} fait partie des mains à ouvrir en position ${pos}.`, BB * (2.5 + limpers))
        : make(legal.check ? 'check' : 'fold', `${cls} n’est pas dans les mains à jouer en position ${pos}.`);
    }
    if (table.raises >= 2) {
      const premium = ['AA', 'KK', 'QQ', 'AKs'].includes(cls);
      return premium ? make(legal.raise ? 'raise' : 'call', `Deux relances : seules les très grosses mains continuent, et ${cls} en est une.`, table.currentBet * 2.3, ['raise', 'call'])
        : make('fold', `Il y a déjà eu deux relances : ${cls} est le plus souvent dominée.`);
    }
    const choice = facingRaise(cls, pos === 'BB');
    if (choice === 'raise') return make(legal.raise ? 'raise' : 'call', `Face à une relance, ${cls} sur-relance.`, table.currentBet * 3);
    if (choice === 'call') return make('call', `Face à une relance, ${cls} se contente de suivre.`);
    return make(legal.check ? 'check' : 'fold', `Face à une relance, ${cls} est trop faible.`);
  }

  const opponents = table.live.length - 1;
  const eq = equity(me.cards, table.board, opponents, iterations, rng);
  const pot = table.pot;
  const strong = Math.max(0.35, 0.78 - 0.12 * (opponents - 1) - (opponents > 2 ? 0.02 : 0));
  const chances = `Environ ${percent(eq)} de victoires contre ${opponents} main${opponents > 1 ? 's' : ''} au hasard`;
  if (legal.check) {
    if (eq >= strong && legal.raise) return make('raise', `${chances} : mise pour faire payer les mains plus faibles.`, me.bet + pot * 0.66, eq < strong + 0.06 ? ['raise', 'check'] : ['raise']);
    return make('check', `${chances} : pas assez pour miser avec profit.`, undefined, eq > strong - 0.06 && legal.raise ? ['check', 'raise'] : ['check']);
  }
  const need = potOdds(pot, legal.call);
  // Un adversaire qui mise a rarement une main au hasard : on exige une marge.
  const margin = 0.08;
  if (eq >= strong + margin && legal.raise) return make('raise', `${chances} : ta main est forte, relance.`, table.currentBet + pot, ['raise', 'call']);
  const price = `il en faut au moins ${percent(need)} pour suivre (cote du pot), un peu plus face à une vraie mise`;
  if (eq >= need + margin) return make('call', `${chances} ; ${price}.`);
  if (eq <= need) return make('fold', `${chances} ; ${price}.`);
  return make('fold', `${chances} ; ${price}. Décision serrée.`, undefined, ['fold', 'call']);
}

