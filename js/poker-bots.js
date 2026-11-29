// Adversaires simulés. Chaque style déforme les mêmes repères : plus ou moins de mains, d'agressivité et de bluff.
import { OPEN, facingRaise, handClass, positionOf, equity, potOdds, clampRaise, CALL } from './poker-strategy.js';
import { BB } from './poker-engine.js';
import { pv } from './poker-hand.js';

export const BOTS = [
  { name: 'Camille', style: 'Serrée', loose: 0, aggression: 0.55, bluff: 0.04, avatar: '#2f80ed' },
  { name: 'Sam', style: 'Équilibré', loose: 0.1, aggression: 0.6, bluff: 0.1, avatar: '#f2994a' },
  { name: 'Lou', style: 'Suiveuse', loose: 0.75, aggression: 0.15, bluff: 0.02, avatar: '#27ae60' },
  { name: 'Max', style: 'Agressif', loose: 0.45, aggression: 0.85, bluff: 0.2, avatar: '#eb5757' },
  { name: 'Alex', style: 'Solide', loose: 0.05, aggression: 0.7, bluff: 0.07, avatar: '#9b51e0' },
];

/** Main « jouable » élargie pour les joueurs larges : paire, As, deux hautes cartes ou assorties proches. */
function speculative(cards) {
  const [a, b] = cards.map((c) => pv(c.r)).sort((x, y) => y - x);
  const suited = cards[0].s === cards[1].s;
  return a === b || a === 14 || (a >= 10 && b >= 9) || (suited && a - b <= 3);
}

/** Renvoie { type, amount } toujours jouable. */
export function botAction(table, bot, rng = Math.random) {
  const seat = table.toAct;
  const me = table.seats[seat];
  const legal = table.legal();
  const passive = () => (legal.check ? { type: 'check' } : { type: 'fold' });
  const call = () => (legal.call ? { type: 'call' } : { type: 'check' });
  const raise = (amount) => (legal.raise ? { type: 'raise', amount: clampRaise(legal, amount) } : call());

  if (table.street === 'preflop') {
    const cls = handClass(me.cards);
    const pos = positionOf(table, seat);
    const wide = rng() < bot.loose && speculative(me.cards);
    if (!table.raises) {
      const good = pos === 'BB' ? OPEN.HJ.has(cls) : OPEN[pos].has(cls);
      if (good && rng() < 0.35 + bot.aggression * 0.65) return raise(BB * (2.5 + rng()));
      if (good || wide) return legal.check ? { type: 'check' } : call();
      return passive();
    }
    const choice = facingRaise(cls, pos === 'BB');
    // Grosses relances : seules les vraies mains continuent.
    const expensive = legal.call > BB * 12;
    if (choice === 'raise' && rng() < 0.4 + bot.aggression * 0.6) return raise(table.currentBet * 3);
    if (choice === 'raise') return call();
    if (expensive) return ['JJ', 'TT', 'AQs'].includes(cls) ? call() : passive();
    if ((choice === 'call' && (CALL.has(cls) || rng() < 0.8)) || (wide && legal.call <= BB * 4)) return call();
    return passive();
  }

  const opponents = table.live.length - 1;
  const eq = equity(me.cards, table.board, opponents, 160, rng);
  const pot = table.pot;
  const fair = 1 / (opponents + 1);
  const value = eq > fair + (opponents > 1 ? 0.2 : 0.18);
  if (legal.check) {
    if ((value && rng() < bot.aggression + 0.15) || rng() < bot.bluff) return raise(me.bet + pot * (0.4 + rng() * 0.4));
    return { type: 'check' };
  }
  const need = potOdds(pot, legal.call) + 0.06 - bot.loose * 0.14;
  if (eq > 0.8 - 0.1 * (opponents - 1) && rng() < bot.aggression) return raise(table.currentBet + pot * 0.8);
  if (rng() < bot.bluff * 0.35) return raise(table.currentBet * 2.5);
  return eq >= need ? call() : passive();
}
