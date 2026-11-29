// Évaluation des mains de Texas Hold'em (pure). La meilleure combinaison de 5 cartes parmi 5 à 7.
export const CATEGORIES = ['Carte haute', 'Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush'];

const VALUES = { A: 14, K: 13, Q: 12, J: 11, 10: 10, T: 10 };
export const pv = (r) => VALUES[r] || Number(r);

/** Plus haute carte d'une suite parmi des valeurs, ou 0. L'As compte aussi pour 1. */
function straightHigh(values) {
  const set = new Set(values);
  if (set.has(14)) set.add(1);
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((i) => set.has(high - i))) return high;
  }
  return 0;
}

/** Renvoie { cat, score } ; `score` se compare élément par élément. */
export function evaluate(cards) {
  const values = cards.map((c) => pv(c.r)).sort((a, b) => b - a);
  const suits = {};
  for (const c of cards) (suits[c.s] ||= []).push(pv(c.r));
  const flush = Object.values(suits).find((v) => v.length >= 5)?.sort((a, b) => b - a);
  const result = (cat, ...rest) => ({ cat, score: [cat, ...rest] });

  if (flush) {
    const high = straightHigh(flush);
    if (high) return result(8, high);
  }
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  // Les groupes les plus nombreux d'abord, puis les plus hauts.
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const [first, second] = groups;
  const kickers = (used, n) => values.filter((v) => !used.includes(v)).slice(0, n);

  if (first[1] === 4) return result(7, first[0], ...kickers([first[0]], 1));
  if (first[1] === 3 && second?.[1] >= 2) return result(6, first[0], second[0]);
  if (flush) return result(5, ...flush.slice(0, 5));
  const high = straightHigh(values);
  if (high) return result(4, high);
  if (first[1] === 3) return result(3, first[0], ...kickers([first[0]], 2));
  if (first[1] === 2 && second?.[1] === 2) return result(2, first[0], second[0], ...kickers([first[0], second[0]], 1));
  if (first[1] === 2) return result(1, first[0], ...kickers([first[0]], 3));
  return result(0, ...values.slice(0, 5));
}

export function compare(a, b) {
  for (let i = 0; i < Math.max(a.score.length, b.score.length); i++) {
    const d = (a.score[i] || 0) - (b.score[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

const NAMES = { 14: 'As', 13: 'Rois', 12: 'Dames', 11: 'Valets' };
const plural = (v) => NAMES[v] || `${v}`;
const SINGLE = { 14: 'As', 13: 'Roi', 12: 'Dame', 11: 'Valet' };
const single = (v) => SINGLE[v] || `${v}`;

/** Nom lisible : « Paire de Rois », « Quinte au Valet »… */
export function describe(hand) {
  const [cat, a, b] = hand.score;
  if (cat === 0) return `Hauteur ${single(a)}`;
  if (cat === 1) return `Paire de ${plural(a)}`;
  if (cat === 2) return `Double paire ${plural(a)} et ${plural(b)}`;
  if (cat === 3) return `Brelan de ${plural(a)}`;
  if (cat === 4) return `Quinte, hauteur ${single(a)}`;
  if (cat === 5) return `Couleur, hauteur ${single(a)}`;
  if (cat === 6) return `Full aux ${plural(a)} par les ${plural(b)}`;
  if (cat === 7) return `Carré de ${plural(a)}`;
  return a === 14 ? 'Quinte flush royale' : `Quinte flush, hauteur ${single(a)}`;
}
