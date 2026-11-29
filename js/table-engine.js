// Machine à états d'une table à un joueur (pure, testable).
import { makeShoe, hiLo, handInfo, isNatural, isPair, bestAction } from './engine.js';

export const PENETRATION = 0.75;
export const MAX_HANDS = 4;

export class Table {
  constructor(rules, { bankroll = 1000, rng = Math.random, shoe } = {}) {
    this.rules = rules;
    this.rng = rng;
    this.bankroll = bankroll;
    this.phase = 'bet'; // bet | insurance | play | done
    this.shuffle(shoe);
    this.hands = [];
    this.dealer = [];
  }

  shuffle(shoe) {
    this.shoe = shoe ? [...shoe] : makeShoe(this.rules.decks, this.rng);
    this.running = 0;
    this.seen = []; // cartes comptées depuis le dernier mélange
    this.holeHidden = false;
    this.shuffled = true;
  }

  get decksLeft() { return Math.max(0.5, Math.round((this.shoe.length / 52) * 2) / 2); }
  get needsShuffle() { return this.shoe.length < this.rules.decks * 52 * (1 - PENETRATION); }

  draw(visible = true) {
    if (!this.shoe.length) {
      const keep = this.running, seen = this.seen;
      this.shuffle();
      this.running = keep;
      this.seen = seen;
    }
    const card = this.shoe.pop();
    if (visible) this.reveal(card);
    return card;
  }

  reveal(card) {
    this.running += hiLo(card.r);
    this.seen.push(card);
  }

  deal(bet) {
    if (this.phase !== 'bet' && this.phase !== 'done') throw new Error('Donne en cours');
    if (!(bet > 0) || bet > this.bankroll) throw new Error('Mise invalide');
    this.shuffled = false;
    if (this.needsShuffle) this.shuffle();
    this.bankroll -= bet;
    this.bet = bet;
    this.insuranceBet = 0;
    this.result = null;
    const first = this.draw();
    const up = this.draw();
    const second = this.draw();
    this.dealer = [up];
    if (this.rules.hole === 'US') {
      this.dealer.push(this.draw(false));
      this.holeHidden = true;
    }
    this.hands = [{ cards: [first, second], bet, done: false }];
    this.active = 0;
    this.phase = 'play';
    if (up.r === 'A' && !isNatural(this.hands[0].cards)) this.phase = 'insurance';
    else this.afterDeal();
  }

  insurance(take) {
    if (this.phase !== 'insurance') return;
    const cost = this.bet / 2;
    if (take && cost <= this.bankroll) {
      this.insuranceBet = cost;
      this.bankroll -= cost;
    }
    this.phase = 'play';
    this.afterDeal();
  }

  afterDeal() {
    const peekBJ = this.rules.hole === 'US' && isNatural(this.dealer);
    if (peekBJ || isNatural(this.hands[0].cards)) {
      this.hands[0].done = true;
      this.finish();
    }
  }

  get hand() { return this.hands[this.active]; }

  legal() {
    if (this.phase !== 'play') return { hit: false, stand: false, double: false, split: false, surrender: false };
    const h = this.hand, two = h.cards.length === 2;
    return {
      hit: true,
      stand: true,
      double: two && this.bankroll >= h.bet && (!h.fromSplit || this.rules.das),
      split: two && isPair(h.cards) && this.hands.length < MAX_HANDS && this.bankroll >= h.bet,
      surrender: !!this.rules.surrender && this.rules.hole === 'US' && two && this.hands.length === 1,
    };
  }

  advice() {
    return bestAction(this.hand.cards, this.dealer[0].r, this.rules, this.legal());
  }

  act(a) {
    const can = this.legal();
    const allowed = { H: can.hit, S: can.stand, D: can.double, P: can.split, R: can.surrender };
    if (!allowed[a]) return false;
    const h = this.hand;
    if (a === 'H') {
      h.cards.push(this.draw());
      if (handInfo(h.cards).total >= 21) h.done = true;
    } else if (a === 'S') h.done = true;
    else if (a === 'D') {
      this.bankroll -= h.bet;
      h.bet *= 2;
      h.doubled = true;
      h.cards.push(this.draw());
      h.done = true;
    } else if (a === 'R') {
      h.surrendered = true;
      h.done = true;
    } else {
      this.bankroll -= h.bet;
      const aces = h.cards[0].r === 'A';
      const other = { cards: [h.cards.pop()], bet: h.bet, done: false, fromSplit: true, splitAces: aces };
      h.fromSplit = true;
      h.splitAces = aces;
      this.hands.splice(this.active + 1, 0, other);
      this.completeSplit(h);
    }
    this.advanceHand();
    return true;
  }

  completeSplit(h) {
    h.cards.push(this.draw());
    // As séparés : une seule carte ; un 21 termine la main.
    if (h.splitAces || handInfo(h.cards).total === 21) h.done = true;
  }

  advanceHand() {
    while (this.phase === 'play' && this.hand.done) {
      if (this.active === this.hands.length - 1) return this.finish();
      this.active++;
      if (this.hand.cards.length === 1) this.completeSplit(this.hand);
    }
  }

  finish() {
    if (this.holeHidden) {
      this.reveal(this.dealer[1]);
      this.holeHidden = false;
    }
    if (this.dealer.length === 1) this.dealer.push(this.draw());
    const natural = this.hands.length === 1 && !this.hands[0].fromSplit && isNatural(this.hands[0].cards);
    const dealerBJ = isNatural(this.dealer);
    const alive = this.hands.some((h) => !h.surrendered && handInfo(h.cards).total <= 21);
    if (alive && !natural && !dealerBJ) {
      for (;;) {
        const { total, soft } = handInfo(this.dealer);
        if (total > 17 || (total === 17 && !(soft && this.rules.dealer === 'H17'))) break;
        this.dealer.push(this.draw());
      }
    }
    const dealerTotal = handInfo(this.dealer).total;
    let paid = 0, staked = 0;
    for (const h of this.hands) {
      staked += h.bet;
      const total = handInfo(h.cards).total;
      let pay, label;
      if (h.surrendered) [pay, label] = [h.bet / 2, 'Abandon'];
      else if (total > 21) [pay, label] = [0, 'Sauté'];
      else if (natural) [pay, label] = dealerBJ ? [h.bet, 'Égalité'] : [h.bet * 2.5, 'Blackjack !'];
      else if (dealerBJ) [pay, label] = [0, 'Blackjack croupier'];
      else if (dealerTotal > 21 || total > dealerTotal) [pay, label] = [h.bet * 2, 'Gagné'];
      else if (total === dealerTotal) [pay, label] = [h.bet, 'Égalité'];
      else [pay, label] = [0, 'Perdu'];
      h.pay = pay;
      h.label = label;
      paid += pay;
    }
    const insuranceNet = this.insuranceBet ? (dealerBJ ? this.insuranceBet * 2 : -this.insuranceBet) : 0;
    if (this.insuranceBet) {
      staked += this.insuranceBet;
      if (dealerBJ) paid += this.insuranceBet * 3;
    }
    this.bankroll += paid;
    this.result = { net: paid - staked, dealerTotal, dealerBJ, insuranceNet };
    this.phase = 'done';
  }
}

