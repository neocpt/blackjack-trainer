// Moteur pur (aucun accès au DOM) : cartes, stratégie de base, comptage Hi-Lo.
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['♠', '♥', '♦', '♣'];
export const UPS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'A'];

/** Table du Pharaon (Lyon) : 6 jeux, reste sur tous les 17, deuxième carte du croupier cachée. */
export const DEFAULT_RULES = { dealer: 'S17', das: true, surrender: false, hole: 'US', decks: 6 };

export const value = (r) => (r === 'A' ? 11 : ['10', 'J', 'Q', 'K', 'T'].includes(r) ? 10 : Number(r));
export const upKey = (r) => (value(r) === 10 ? 'T' : r);
export const hiLo = (r) => (value(r) >= 10 ? -1 : value(r) <= 6 ? 1 : 0);

export function handInfo(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { total += value(c.r); if (c.r === 'A') aces++; }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isPair = (cards) => cards.length === 2 && upKey(cards[0].r) === upKey(cards[1].r);
export const isNatural = (cards) => cards.length === 2 && handInfo(cards).total === 21;

// Codes : H tirer, S rester, D doubler sinon tirer, Ds doubler sinon rester,
// P séparer, Rh abandon sinon tirer, Rs abandon sinon rester, Rp abandon sinon séparer.
export const ROWS = {
  hard: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],   // 8 = « 8 et moins », 18 = « 18 et plus »
  soft: [13, 14, 15, 16, 17, 18, 19, 20],
  pair: ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'A'],
};

const dv = (up) => (up === 'A' ? 11 : up === 'T' ? 10 : Number(up));
const between = (n, a, b) => n >= a && n <= b;

function hardCode(total, up, rules) {
  const d = dv(up), h17 = rules.dealer === 'H17', enhc = rules.hole === 'ENHC';
  if (rules.surrender && !enhc) {
    if (total === 16 && d >= 9) return 'Rh';
    if (total === 15 && (d === 10 || (h17 && d === 11))) return 'Rh';
    if (total === 17 && h17 && d === 11) return 'Rs';
  }
  if (total >= 17) return 'S';
  if (total >= 13) return d <= 6 ? 'S' : 'H';
  if (total === 12) return between(d, 4, 6) ? 'S' : 'H';
  if (total === 11) {
    if (enhc) return d <= 9 ? 'D' : 'H';
    return d <= 10 || h17 ? 'D' : 'H';
  }
  if (total === 10) return d <= 9 ? 'D' : 'H';
  if (total === 9) return between(d, 3, 6) ? 'D' : 'H';
  return 'H';
}

function softCode(total, up, rules) {
  const d = dv(up), h17 = rules.dealer === 'H17';
  if (total >= 20) return 'S';
  if (total === 19) return h17 && d === 6 ? 'Ds' : 'S';
  if (total === 18) {
    if (between(d, h17 ? 2 : 3, 6)) return 'Ds';
    return d <= 8 ? 'S' : 'H';
  }
  if (total === 17) return between(d, 3, 6) ? 'D' : 'H';
  if (total >= 15) return between(d, 4, 6) ? 'D' : 'H';
  if (total >= 13) return between(d, 5, 6) ? 'D' : 'H';
  return 'H';
}

function pairCode(rank, up, rules) {
  const d = dv(up), { das } = rules, enhc = rules.hole === 'ENHC';
  switch (rank) {
    case 'A': return enhc && d === 11 ? 'H' : 'P';
    case 'T': return 'S';
    case '9': return d === 7 || d >= 10 ? 'S' : 'P';
    case '8':
      if (enhc && d >= 10) return 'H';
      return rules.surrender && !enhc && rules.dealer === 'H17' && d === 11 ? 'Rp' : 'P';
    case '7': return d <= 7 ? 'P' : 'H';
    case '6':
      if (between(d, das ? 2 : 3, 6)) return 'P';
      return 'H';
    case '5': return hardCode(10, up, rules);
    case '4': return das && between(d, 5, 6) ? 'P' : 'H';
    default: return between(d, das ? 2 : 4, 7) ? 'P' : 'H'; // paires de 2 et de 3
  }
}

/** Code du tableau. cat : 'hard' | 'soft' | 'pair' ; key : total ou rang de la paire. */
export function strategyCode(cat, key, up, rules = DEFAULT_RULES) {
  if (cat === 'pair') return pairCode(String(key), up, rules);
  if (cat === 'soft') return softCode(Number(key), up, rules);
  return hardCode(Number(key), up, rules);
}

/** Traduit un code en action jouable selon ce qui est autorisé. */
export function resolve(code, can) {
  if (code === 'D') return can.double ? 'D' : 'H';
  if (code === 'Ds') return can.double ? 'D' : 'S';
  if (code === 'Rh') return can.surrender ? 'R' : 'H';
  if (code === 'Rs') return can.surrender ? 'R' : 'S';
  if (code === 'Rp') return can.surrender ? 'R' : 'P';
  return code;
}

/** Case du tableau correspondant à une main (une paire non séparable compte comme un total). */
export function cellFor(cards, up, canSplit = true) {
  const u = upKey(up);
  if (canSplit && isPair(cards)) return { cat: 'pair', key: upKey(cards[0].r), up: u };
  const { total, soft } = handInfo(cards);
  return { cat: soft && total >= 13 ? 'soft' : 'hard', key: total, up: u };
}

export function bestAction(cards, up, rules, can) {
  const c = cellFor(cards, up, can.split);
  const { total, soft } = handInfo(cards);
  if (c.cat !== 'pair' && soft && total === 12) return 'H';
  return resolve(strategyCode(c.cat, c.key, c.up, rules), can);
}

/** Clé de ligne du tableau (regroupe « 8 et moins » et « 18 et plus »). */
export const rowKey = (cat, key) => (cat === 'hard' ? Math.min(18, Math.max(8, key)) : key);
export const cellId = (cat, key, up) => `${cat}:${rowKey(cat, key)}:${up}`;

export function rowLabel(cat, key) {
  const n = (k) => (k === 'T' ? '10' : k);
  if (cat === 'pair') return `${n(key)},${n(key)}`;
  if (cat === 'soft') return `A,${key - 11}`;
  return key === 8 ? '≤8' : key === 18 ? '18+' : String(key);
}

export function makeShoe(decks = 6, rng = Math.random) {
  const shoe = [];
  for (let d = 0; d < decks; d++) for (const s of SUITS) for (const r of RANKS) shoe.push({ r, s });
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}
export const countOf = (cards) => cards.reduce((n, c) => n + hiLo(c.r), 0);

/** Convention du jeu : le compte vrai est arrondi vers le bas. */
export const trueCount = (running, decksLeft) => Math.floor(running / decksLeft + 1e-9);

/**
 * Ce que rapporte une mise selon le compte vrai au moment de la donne (tableau + déviations, règles par défaut),
 * et part des mains gagnées. Mesuré sur 4 millions de donnes : `node tools/simulate.mjs compte`.
 * tc -4 regroupe « −4 et moins », tc 6 « +6 et plus ».
 */
export const EDGE_BY_TC = [
  { tc: -4, ev: -0.028, win: 0.426 }, { tc: -3, ev: -0.021, win: 0.428 }, { tc: -2, ev: -0.009, win: 0.432 },
  { tc: -1, ev: -0.007, win: 0.433 }, { tc: 0, ev: -0.001, win: 0.435 }, { tc: 1, ev: 0.002, win: 0.436 },
  { tc: 2, ev: 0.006, win: 0.437 }, { tc: 3, ev: 0.014, win: 0.439 }, { tc: 4, ev: 0.013, win: 0.437 },
  { tc: 5, ev: 0.029, win: 0.442 }, { tc: 6, ev: 0.039, win: 0.442 },
];

/** Exemple d'échelle de mise (en unités). */
export const betUnits = (tc) => (tc <= 1 ? 1 : tc === 2 ? 2 : tc === 3 ? 4 : tc === 4 ? 6 : 8);

// Déviations Hi-Lo classiques (« Illustrious 18 », indices 6 jeux S17) : action `at` si TC >= index, sinon `below`.
export const DEVIATIONS = [
  { name: '16 contre 10', cards: ['10', '6'], up: '10', index: 0, at: 'S', below: 'H' },
  { name: '15 contre 10', cards: ['10', '5'], up: '10', index: 4, at: 'S', below: 'H' },
  { name: '10,10 contre 5', cards: ['10', '10'], up: '5', index: 5, at: 'P', below: 'S' },
  { name: '10,10 contre 6', cards: ['10', '10'], up: '6', index: 4, at: 'P', below: 'S' },
  { name: '10 contre 10', cards: ['6', '4'], up: '10', index: 4, at: 'D', below: 'H' },
  { name: '12 contre 3', cards: ['10', '2'], up: '3', index: 2, at: 'S', below: 'H' },
  { name: '12 contre 2', cards: ['10', '2'], up: '2', index: 3, at: 'S', below: 'H' },
  { name: '11 contre As', cards: ['6', '5'], up: 'A', index: 1, at: 'D', below: 'H' },
  { name: '9 contre 2', cards: ['5', '4'], up: '2', index: 1, at: 'D', below: 'H' },
  { name: '10 contre As', cards: ['6', '4'], up: 'A', index: 4, at: 'D', below: 'H' },
  { name: '9 contre 7', cards: ['5', '4'], up: '7', index: 3, at: 'D', below: 'H' },
  { name: '16 contre 9', cards: ['10', '6'], up: '9', index: 5, at: 'S', below: 'H' },
  { name: '13 contre 2', cards: ['10', '3'], up: '2', index: -1, at: 'S', below: 'H' },
  { name: '12 contre 4', cards: ['10', '2'], up: '4', index: 0, at: 'S', below: 'H' },
  { name: '12 contre 5', cards: ['10', '2'], up: '5', index: -2, at: 'S', below: 'H' },
  { name: '12 contre 6', cards: ['10', '2'], up: '6', index: -1, at: 'S', below: 'H' },
  { name: '13 contre 3', cards: ['10', '3'], up: '3', index: -2, at: 'S', below: 'H' },
];
export const INSURANCE_INDEX = 3;

/** Les indices de déviation du jeu sont prévus pour un croupier qui reste sur 17 souple (S17). */
export const deviationsApply = (rules) => rules.dealer === 'S17';

/**
 * Sans carte cachée, tirer ou rester se décide comme avec carte cachée (un blackjack du croupier
 * coûte la mise dans les deux cas), et contre 2 à 9 il n'y a aucune différence. Seuls les doubles
 * et séparations contre 10 ou As changent : on les retire.
 */
export const deviationValid = (d, rules) => deviationsApply(rules)
  && !(rules.hole === 'ENHC' && ['D', 'P'].includes(d.at) && ['T', 'A'].includes(upKey(d.up)));

/** Déviation qui concerne la main, sachant l'action `basic` du tableau. */
export function deviationFor(cards, up, basic) {
  // L'abandon reste prioritaire sur les indices de jeu.
  if (basic === 'R') return null;
  const { total, soft } = handInfo(cards);
  return DEVIATIONS.find((d) => {
    if (upKey(d.up) !== upKey(up)) return false;
    const ref = d.cards.map((r) => ({ r }));
    if (isPair(ref)) return isPair(cards) && upKey(cards[0].r) === upKey(d.cards[0]);
    // Une paire que le tableau sépare ne se joue pas comme un total ; 5,5 se joue comme un 10.
    return !soft && basic !== 'P' && total === handInfo(ref).total;
  }) || null;
}

/** Décision attendue par le coach : tableau seul, ou tableau + déviations (mode compteur). */
export function coachDecision(cards, up, rules, can, tc, counter) {
  const basic = bestAction(cards, up, rules, can);
  const plain = { expected: basic, basic, deviation: null };
  if (!counter || !deviationsApply(rules)) return plain;
  const dev = deviationFor(cards, up, basic);
  if (!dev || !deviationValid(dev, rules)) return plain;
  const wanted = tc >= dev.index ? dev.at : dev.below;
  const allowed = { H: true, S: true, D: can.double, P: can.split, R: can.surrender }[wanted];
  return wanted !== basic && allowed ? { expected: wanted, basic, deviation: dev } : plain;
}

/** Explication en une phrase d'une décision du tableau. */
export function reason(cards, up, action) {
  const d = value(up === 'T' ? '10' : up);
  const { total, soft } = handInfo(cards);
  const pair = isPair(cards) ? upKey(cards[0].r) : null;
  if (action === 'R') return 'Cette main perd si souvent qu’il vaut mieux sauver la moitié de la mise.';
  if (action === 'P') {
    if (pair === 'A') return 'Deux mains qui partent chacune avec un As valent bien mieux qu’un 12.';
    if (pair === '8') return '16 est une très mauvaise main ; deux mains qui partent de 8 s’en sortent mieux.';
    return 'Ici, deux mains séparées rapportent plus (ou perdent moins) qu’une seule.';
  }
  if (action === 'D') return 'Tu es en bonne position face à cette carte : mise davantage et prends une seule carte.';
  if (action === 'S') {
    if (soft) return `${total} souple suffit ici : essayer de l’améliorer rapporte moins.`;
    if (pair === 'T') return '20 gagne presque toujours : ne le casse pas.';
    if (total >= 17) return 'Tirer te ferait sauter trop souvent.';
    return 'Le croupier est en difficulté : ne prends pas le risque de sauter, laisse-le prendre ce risque.';
  }
  if (soft) return 'Ton As peut valoir 1 : une carte ne peut pas te faire sauter, tente d’améliorer.';
  if (total <= 11) return d >= 7 || total <= 8 ? 'Aucune carte ne peut te faire sauter : prends-en une.' : 'Aucune carte ne peut te faire sauter.';
  return 'Si tu restes, le croupier fera souvent mieux : tu dois tenter d’améliorer.';
}
