// Pari annexe « 2 + 1 cartes » (21+3). Combinaisons et gains : arrêté du 14 mai 2007, article 55-4
// (version en vigueur depuis le 06/10/2021, consultée sur Légifrance le 29/11/2026).
// « x pour 1 » : le joueur gagne x fois sa mise et la récupère.

const ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export const PLUS3_PAYS = [
  { name: 'Tierce flush', desc: 'qui se suivent, même couleur', pays: 30 },
  { name: 'Brelan', desc: 'même hauteur', pays: 20 },
  { name: 'Tierce', desc: 'qui se suivent', pays: 10 },
  { name: 'Couleur', desc: 'même couleur (♠ ♥ ♦ ♣)', pays: 5 },
];

/** Les deux cartes du joueur et la première du croupier. Seule la meilleure combinaison est payée. */
export function plus3(cards) {
  const flush = cards.every((c) => c.s === cards[0].s);
  const trips = cards.every((c) => c.r === cards[0].r);
  const ranks = cards.map((c) => ORDER.indexOf(c.r)).sort((a, b) => a - b);
  // L'As vaut 1 (A-2-3) ou suit le Roi (Q-K-A).
  const straight = new Set(ranks).size === 3 && (ranks[2] - ranks[0] === 2 || String(ranks) === '0,11,12');
  const index = straight && flush ? 0 : trips ? 1 : straight ? 2 : flush ? 3 : -1;
  return index < 0 ? null : PLUS3_PAYS[index];
}

/** Avantage du casino sur le 2+1, calculé exactement sur toutes les mains d'un sabot neuf. */
export function plus3Edge(decks = 6) {
  const suits = ['♠', '♥', '♦', '♣'];
  const types = suits.flatMap((s) => ORDER.map((r) => ({ r, s })));
  let total = 0, value = 0;
  for (let i = 0; i < 52; i++) {
    for (let j = 0; j < 52; j++) {
      for (let k = 0; k < 52; k++) {
        const ways = decks * (decks - (j === i)) * (decks - (k === i) - (k === j));
        const win = plus3([types[i], types[j], types[k]]);
        total += ways;
        value += ways * (win ? win.pays : -1);
      }
    }
  }
  return -value / total;
}
