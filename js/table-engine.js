// Machine à états d'une table : un joueur, une à cinq cases (pure, testable).
import { makeShoe, hiLo, handInfo, isNatural, isPair, bestAction } from './engine.js';
import { plus3 } from './sidebets.js';

export const PENETRATION = 0.75;
export const MAX_HANDS = 4;   // par case, après séparations
export const MAX_BOXES = 5;
export const BURNED = 5;      // cartes brûlées après chaque mélange (casinos français)
export const HOLE = 'hole';

export const totalStake = (boxes) => boxes.reduce((n, b) => n + b.main + (b.plus3 || 0), 0);

export class Table {
  constructor(rules, { bankroll = 1000, rng = Math.random, shoe } = {}) {
    this.rules = rules;
    this.rng = rng;
    this.bankroll = bankroll;
    this.phase = 'bet'; // bet | insurance | play | done
    this.shuffle(shoe);
    this.boxes = [];
    this.hands = [];
    this.dealer = [];
    this.log = []; // cartes dans l'ordre où elles sortent ; HOLE = retournement de la carte cachée
  }

  shuffle(shoe) {
    this.shoe = shoe ? [...shoe] : makeShoe(this.rules.decks, this.rng);
    // Les cartes brûlées ne sont pas vues : elles n'entrent pas dans le compte.
    this.burned = shoe ? 0 : this.shoe.splice(-BURNED).length;
    this.running = 0;
    this.seen = []; // cartes comptées depuis le dernier mélange
    this.holeHidden = false;
    this.shuffled = true;
  }

  get decksLeft() { return Math.max(0.5, Math.round((this.shoe.length / 52) * 2) / 2); }
  get needsShuffle() { return this.shoe.length < this.rules.decks * 52 * (1 - PENETRATION); }

  draw(visible = true) {
    if (!this.shoe.length) {
      const { running, seen } = this;
      this.shuffle();
      this.running = running;
      this.seen = seen;
    }
    const card = this.shoe.pop();
    this.log?.push(card);
    if (visible) this.reveal(card);
    return card;
  }

  reveal(card) {
    this.running += hiLo(card.r);
    this.seen.push(card);
  }

  /** `bets` : un nombre (une case) ou une liste [{ main, plus3 }]. */
  deal(bets) {
    if (this.phase !== 'bet' && this.phase !== 'done') throw new Error('Donne en cours');
    const boxes = (typeof bets === 'number' ? [{ main: bets }] : bets).map((b) => ({ main: b.main, plus3: b.plus3 || 0 }));
    const valid = boxes.length >= 1 && boxes.length <= MAX_BOXES && boxes.every((b) => b.main > 0 && b.plus3 >= 0);
    const stake = totalStake(boxes);
    if (!valid || stake > this.bankroll) throw new Error('Mise invalide');

    this.shuffled = false;
    if (this.needsShuffle) this.shuffle();
    this.log = []; // le journal ne concerne que la donne en cours
    this.startBankroll = this.bankroll;
    this.bankroll -= stake;
    this.boxes = boxes.map((b) => ({ ...b, insurance: 0, side: null }));
    this.result = null;

    // Ordre de distribution : une carte par case, une au croupier, puis une seconde par case.
    const firsts = this.boxes.map(() => this.draw());
    const up = this.draw();
    this.hands = this.boxes.map((b, i) => ({ box: i, cards: [firsts[i], this.draw()], bet: b.main, done: false }));
    this.dealer = [up];
    if (this.rules.hole === 'US') {
      this.dealer.push(this.draw(false));
      this.holeHidden = true;
    }
    this.settleSideBets();

    for (const hand of this.hands) if (isNatural(hand.cards)) hand.done = true;
    this.active = 0;
    this.insuranceQueue = up.r === 'A' ? this.hands.map((_, i) => i).filter((i) => !this.hands[i].done) : [];
    if (this.insuranceQueue.length) this.phase = 'insurance';
    else this.begin();
  }

  /** Le 2+1 se règle dès que les premières cartes sont connues. */
  settleSideBets() {
    this.hands.forEach((hand, i) => {
      const box = this.boxes[i];
      if (!box.plus3) return;
      const win = plus3([...hand.cards, this.dealer[0]]);
      const pay = win ? box.plus3 * (win.pays + 1) : 0;
      this.bankroll += pay;
      box.side = { stake: box.plus3, pay, label: win ? win.name : 'Perdu' };
    });
  }

  get insuranceHand() { return this.insuranceQueue?.[0]; }
  insuranceCost() { return this.hands[this.insuranceHand].bet / 2; }

  insurance(take) {
    if (this.phase !== 'insurance') return;
    const hand = this.hands[this.insuranceQueue.shift()];
    const cost = hand.bet / 2;
    if (take && cost <= this.bankroll) {
      this.boxes[hand.box].insurance = cost;
      this.bankroll -= cost;
    }
    if (!this.insuranceQueue.length) this.begin();
  }

  begin() {
    this.phase = 'play';
    // Avec carte cachée, le croupier vérifie son blackjack avant que quiconque joue.
    if (this.rules.hole === 'US' && isNatural(this.dealer)) {
      for (const hand of this.hands) hand.done = true;
      this.finish();
      return;
    }
    this.advanceHand();
  }

  get hand() { return this.hands[this.active]; }

  legal() {
    if (this.phase !== 'play') return { hit: false, stand: false, double: false, split: false, surrender: false };
    const h = this.hand, two = h.cards.length === 2;
    const inBox = this.hands.filter((x) => x.box === h.box).length;
    return {
      hit: true,
      stand: true,
      double: two && this.bankroll >= h.bet && (!h.fromSplit || this.rules.das),
      split: two && isPair(h.cards) && inBox < MAX_HANDS && this.bankroll >= h.bet,
      surrender: !!this.rules.surrender && this.rules.hole === 'US' && two && inBox === 1,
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
      const other = { box: h.box, cards: [h.cards.pop()], bet: h.bet, done: false, fromSplit: true, splitAces: aces };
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
      this.log.push(HOLE);
    }
    if (this.dealer.length === 1) this.dealer.push(this.draw());
    const dealerBJ = isNatural(this.dealer);
    const naturalHand = (h) => !h.fromSplit && isNatural(h.cards);
    const alive = this.hands.some((h) => !h.surrendered && !naturalHand(h) && handInfo(h.cards).total <= 21);
    if (alive && !dealerBJ) {
      for (;;) {
        const { total, soft } = handInfo(this.dealer);
        if (total > 17 || (total === 17 && !(soft && this.rules.dealer === 'H17'))) break;
        this.dealer.push(this.draw());
      }
    }
    const dealerTotal = handInfo(this.dealer).total;

    for (const h of this.hands) {
      const total = handInfo(h.cards).total;
      const natural = naturalHand(h);
      let pay, label;
      if (h.surrendered) [pay, label] = [h.bet / 2, 'Abandon'];
      else if (total > 21) [pay, label] = [0, 'Sauté'];
      else if (natural) [pay, label] = dealerBJ ? [h.bet, 'Égalité'] : [h.bet * 2.5, 'Blackjack !'];
      else if (dealerBJ) [pay, label] = [0, 'BJ croupier'];
      else if (dealerTotal > 21 || total > dealerTotal) [pay, label] = [h.bet * 2, 'Gagné'];
      else if (total === dealerTotal) [pay, label] = [h.bet, 'Égalité'];
      else [pay, label] = [0, 'Perdu'];
      h.pay = pay;
      h.label = label;
      this.bankroll += pay;
    }

    let insuranceNet = 0;
    for (const box of this.boxes) {
      if (!box.insurance) continue;
      if (dealerBJ) this.bankroll += box.insurance * 3;
      insuranceNet += dealerBJ ? box.insurance * 2 : -box.insurance;
    }
    this.result = { net: this.bankroll - this.startBankroll, dealerTotal, dealerBJ, insuranceNet };
    this.phase = 'done';
  }
}
