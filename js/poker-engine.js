// Table de No-Limit Hold'em (pure, sans DOM) : utilisable dans le navigateur comme sur un serveur.
import { makeShoe } from './engine.js';
import { evaluate, compare, describe } from './poker-hand.js';

export const SEATS = 6;
export const SB = 5;
export const BB = 10;
export const BUY_IN = 100 * BB;
export const STREETS = ['preflop', 'flop', 'turn', 'river'];

export class PokerTable {
  /** players : [{ name, stack? }] (2 à 6). `deck` impose l'ordre des cartes (tests). */
  constructor(players, { rng = Math.random, deck, button = -1 } = {}) {
    if (players.length < 2 || players.length > SEATS) throw new Error('De 2 à 6 joueurs');
    this.rng = rng;
    this.fixedDeck = deck;
    this.seats = players.map((p) => ({ ...p, stack: p.stack ?? BUY_IN, cards: [], bet: 0, total: 0, folded: true, allIn: false }));
    this.button = button;
    this.phase = 'idle'; // idle | playing | done
    this.board = [];
    this.handNumber = 0;
  }

  // ---- Utilitaires ----
  nextSeat(from, test) {
    for (let i = 1; i <= this.seats.length; i++) {
      const index = (from + i) % this.seats.length;
      if (test(this.seats[index], index)) return index;
    }
    return -1;
  }
  get live() { return this.seats.filter((s) => !s.folded); }
  get pot() { return this.seats.reduce((n, s) => n + s.total, 0); }
  draw() { return this.deck.pop(); }

  post(index, amount) {
    const seat = this.seats[index];
    const paid = Math.min(amount, seat.stack);
    seat.stack -= paid;
    seat.bet += paid;
    seat.total += paid;
    if (!seat.stack) seat.allIn = true;
    return paid;
  }

  startHand() {
    if (this.phase === 'playing') throw new Error('Une main est en cours');
    // Cash game : un joueur sans jetons se recave avant la main suivante.
    for (const s of this.seats) if (s.stack <= 0) { s.stack = BUY_IN; s.rebuys = (s.rebuys || 0) + 1; }
    this.deck = this.fixedDeck ? [...this.fixedDeck].reverse() : makeShoe(1, this.rng);
    this.board = [];
    this.result = null;
    this.handNumber++;
    for (const s of this.seats) Object.assign(s, { cards: [], bet: 0, total: 0, folded: false, allIn: false, acted: false, locked: false, last: '' });
    this.button = this.nextSeat(this.button, () => true);
    const headsUp = this.seats.length === 2;
    this.sbSeat = headsUp ? this.button : this.nextSeat(this.button, () => true);
    this.bbSeat = this.nextSeat(this.sbSeat, () => true);
    for (let round = 0; round < 2; round++) {
      let index = this.button;
      for (let i = 0; i < this.seats.length; i++) {
        index = this.nextSeat(index, () => true);
        this.seats[index].cards.push(this.draw());
      }
    }
    this.post(this.sbSeat, SB);
    this.post(this.bbSeat, BB);
    this.seats[this.sbSeat].last = 'Petite blinde';
    this.seats[this.bbSeat].last = 'Grosse blinde';
    this.currentBet = BB;
    this.minRaise = BB;
    this.street = 'preflop';
    this.raises = 0;     // relances volontaires avant le flop
    this.history = [];
    this.phase = 'playing';
    this.toAct = this.bbSeat;
    this.advance();
  }

  /** Actions permises au joueur qui doit parler. `raise` donne les bornes de la mise totale. */
  legal() {
    if (this.phase !== 'playing') return null;
    const s = this.seats[this.toAct];
    const toCall = Math.max(0, this.currentBet - s.bet);
    const max = s.bet + s.stack;
    const others = this.seats.some((o) => o !== s && !o.folded && !o.allIn);
    const canRaise = !s.locked && s.stack > toCall && others;
    return {
      fold: toCall > 0,
      check: toCall === 0,
      call: toCall > 0 ? Math.min(toCall, s.stack) : 0,
      raise: canRaise ? { min: Math.min(max, this.currentBet + this.minRaise), max } : null,
    };
  }

  act(type, amount) {
    const can = this.legal();
    if (!can) return false;
    const index = this.toAct;
    const s = this.seats[index];
    if (type === 'fold') {
      if (!can.fold) return false;
      s.folded = true;
      s.last = 'Passe';
    } else if (type === 'check') {
      if (!can.check) return false;
      s.last = 'Parole';
    } else if (type === 'call') {
      if (!can.call) return false;
      this.post(index, can.call);
      s.last = s.allIn ? 'Tapis' : 'Suit';
    } else if (type === 'raise') {
      if (!can.raise || !Number.isInteger(amount) || amount < can.raise.min || amount > can.raise.max) return false;
      const increment = amount - this.currentBet;
      const opening = this.currentBet === 0;
      this.post(index, amount - s.bet);
      const full = increment >= this.minRaise;
      for (const other of this.seats) {
        if (other === s || other.folded || other.allIn) continue;
        // Un tapis trop court pour relancer pleinement ne rouvre pas les enchères à ceux qui ont déjà parlé.
        if (full) other.locked = false;
        else if (other.acted) other.locked = true;
        other.acted = false;
      }
      if (full) this.minRaise = increment;
      this.currentBet = amount;
      if (this.street === 'preflop') this.raises++;
      s.last = s.allIn ? 'Tapis' : opening ? 'Mise' : 'Relance';
    } else return false;
    s.acted = true;
    this.history.push({ seat: index, type, street: this.street, amount: s.bet });
    this.advance();
    return true;
  }

  needsToAct(s) { return !s.folded && !s.allIn && (!s.acted || s.bet < this.currentBet); }

  advance() {
    if (this.live.length === 1) return this.finish();
    const next = this.nextSeat(this.toAct, (s) => this.needsToAct(s));
    const able = this.live.filter((s) => !s.allIn);
    // S'il ne reste qu'un joueur capable de miser et qu'il a égalisé, plus rien à décider.
    if (next >= 0 && !(able.length === 1 && able[0].bet >= this.currentBet)) {
      this.toAct = next;
      return undefined;
    }
    return this.nextStreet();
  }

  nextStreet() {
    if (this.street === 'river') return this.finish();
    for (const s of this.seats) {
      Object.assign(s, { bet: 0, acted: false, locked: false });
      if (!s.folded && !s.allIn) s.last = '';
    }
    this.currentBet = 0;
    this.minRaise = BB;
    this.street = STREETS[STREETS.indexOf(this.street) + 1];
    this.draw(); // carte brûlée
    for (let i = 0; i < (this.street === 'flop' ? 3 : 1); i++) this.board.push(this.draw());
    if (this.live.filter((s) => !s.allIn).length <= 1) return this.nextStreet();
    this.toAct = this.nextSeat(this.button, (s) => this.needsToAct(s));
    return undefined;
  }

  /** Découpe le pot en pot principal et pots annexes selon les mises de chacun. */
  pots() {
    const levels = [...new Set(this.seats.filter((s) => !s.folded && s.total > 0).map((s) => s.total))].sort((a, b) => a - b);
    const pots = [];
    let previous = 0;
    for (const level of levels) {
      const amount = this.seats.reduce((n, s) => n + Math.max(0, Math.min(s.total, level) - previous), 0);
      const eligible = this.seats.map((s, i) => i).filter((i) => !this.seats[i].folded && this.seats[i].total >= level);
      if (amount) pots.push({ amount, eligible });
      previous = level;
    }
    // Jetons d'un joueur couché au-delà de la plus haute mise encore en jeu.
    const extra = this.seats.reduce((n, s) => n + Math.max(0, s.total - previous), 0);
    if (extra && pots.length) pots[pots.length - 1].amount += extra;
    return pots;
  }

  finish() {
    const showdown = this.live.length > 1;
    const hands = this.seats.map((s) => (showdown && !s.folded ? evaluate([...s.cards, ...this.board]) : null));
    const won = this.seats.map(() => 0);
    const pots = this.pots().map((pot) => {
      let winners = pot.eligible;
      if (showdown) {
        const best = pot.eligible.reduce((a, i) => (!a || compare(hands[i], a) > 0 ? hands[i] : a), null);
        winners = pot.eligible.filter((i) => compare(hands[i], best) === 0);
      }
      // Les jetons indivisibles vont aux premiers gagnants à gauche du bouton.
      const order = [...winners].sort((a, b) => ((a - this.button - 1 + SEATS) % this.seats.length) - ((b - this.button - 1 + SEATS) % this.seats.length));
      const share = Math.floor(pot.amount / order.length);
      let rest = pot.amount - share * order.length;
      for (const i of order) {
        const gain = share + (rest-- > 0 ? 1 : 0);
        this.seats[i].stack += gain;
        won[i] += gain;
      }
      return { amount: pot.amount, winners, name: showdown ? describe(hands[winners[0]]) : '' };
    });
    this.result = { showdown, pots, won, names: hands.map((x) => (x ? describe(x) : '')), net: this.seats.map((s, i) => won[i] - s.total) };
    this.phase = 'done';
    return undefined;
  }

  /** Vue d'un joueur : les cartes des autres restent cachées (indispensable pour les parties en ligne). */
  view(me) {
    const reveal = this.phase === 'done' && this.result.showdown;
    return this.seats.map((s, i) => ({ ...s, cards: i === me || (reveal && !s.folded) ? s.cards : s.cards.map(() => null) }));
  }
}
