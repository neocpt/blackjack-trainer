import { handInfo, trueCount, betUnits, cellFor, cellId, DEVIATIONS, INSURANCE_INDEX, upKey, isPair } from '../engine.js';
import { Table } from '../table-engine.js';
import { state, save, addAnswer, recordCell } from '../store.js';
import { h, header, cardEl, ACTIONS, signed, fr, keys, stepper } from '../ui.js';
import { chartTable, rulesText } from '../chart.js';

const UNIT = 10;
const MAX_BET = 500;
const LEGAL_KEY = { H: 'hit', S: 'stand', D: 'double', P: 'split', R: 'surrender' };
// La table reste en mémoire quand on change d'écran : le sabot et le compte continuent.
let table = null;
let tableRules = '';

/** Déviation qui concerne la main en cours, s'il y en a une. */
function deviationFor(cards, up, canSplit) {
  const { total, soft } = handInfo(cards);
  return DEVIATIONS.find((d) => {
    if (upKey(d.up) !== upKey(up)) return false;
    const ref = d.cards.map((r) => ({ r }));
    if (isPair(ref)) return canSplit && isPair(cards) && upKey(cards[0].r) === upKey(d.cards[0]);
    return !soft && !(canSplit && isPair(cards)) && total === handInfo(ref).total;
  });
}

export function tableScreen(root) {
  const prefs = state.table;
  const signature = JSON.stringify(state.rules);
  if (!table || tableRules !== signature) {
    table = new Table({ ...state.rules }, { bankroll: prefs.bankroll });
    tableRules = signature;
  }
  let bet = table.bet || UNIT;
  let note = null;      // retour du coach sur la dernière décision
  let panel = null;     // 'chart' | 'count'
  const body = h('div');

  const persist = () => {
    // Une donne interrompue par un rechargement est remboursée.
    const pending = table.phase === 'play' || table.phase === 'insurance'
      ? table.hands.reduce((n, x) => n + x.bet, 0) + table.insuranceBet : 0;
    prefs.bankroll = table.bankroll + pending;
    save();
  };

  function judge(action) {
    const advised = table.advice();
    const legal = table.legal();
    const cards = table.hand.cards;
    const up = table.dealer[0].r;
    const cell = cellFor(cards, up, legal.split);
    const tc = trueCount(table.running, table.decksLeft);
    // Avec le compte affiché, la déviation devient la bonne réponse.
    let expected = advised, why = 'Le tableau';
    const dev = prefs.showCount ? deviationFor(cards, up, legal.split) : null;
    if (dev) {
      const best = tc >= dev.index ? dev.at : dev.below;
      if (best !== advised && legal[LEGAL_KEY[best]]) {
        expected = best;
        why = `À un compte vrai de ${signed(tc)}, la déviation (indice ${signed(dev.index)})`;
      }
    }
    const ok = action === expected;
    prefs.decisions++;
    if (ok) prefs.good++;
    addAnswer(ok);
    if (cards.length === 2 && expected === advised) recordCell(cellId(cell.cat, cell.key, cell.up), ok);
    note = prefs.coach ? { ok, text: ok
      ? `✓ ${ACTIONS[action].label} : bonne décision.${expected !== advised ? ' 💡 Déviation bien jouée.' : ''}`
      : `✗ ${why} dit « ${ACTIONS[expected].label.toLowerCase()} », tu as choisi « ${ACTIONS[action].label.toLowerCase()} ».` } : null;
  }

  const play = (a) => {
    if (table.phase !== 'play' || !table.legal()[LEGAL_KEY[a]]) return;
    judge(a);
    table.act(a);
    after();
  };
  const insure = (take) => {
    if (table.phase !== 'insurance') return;
    const tc = trueCount(table.running, table.decksLeft);
    const should = prefs.showCount && tc >= INSURANCE_INDEX;
    if (take && table.bankroll < table.bet / 2) return;
    const ok = take === should;
    note = prefs.coach ? { ok, text: ok ? (take ? '✓ Assurance justifiée par le compte.' : '✓ Bien de refuser l’assurance.')
      : take ? '✗ L’assurance est perdante à long terme (sauf à un compte vrai de +3 ou plus).' : `✗ Compte vrai ${signed(tc)} : ici un compteur prend l’assurance.` } : null;
    addAnswer(ok);
    table.insurance(take);
    after();
  };
  const deal = () => {
    if (table.phase !== 'bet' && table.phase !== 'done') return;
    bet = Math.min(bet, Math.floor(table.bankroll / UNIT) * UNIT);
    if (bet < UNIT) return;
    note = null;
    panel = null;
    table.deal(bet);
    after();
  };
  const after = () => {
    if (table.phase === 'done') prefs.hands++;
    persist();
    render();
  };

  function countPanel() {
    const input = stepper(0);
    const out = h('div.feedback');
    const check = h('button.btn.primary.wide', { onclick: () => {
      const ok = input.value === table.running;
      check.disabled = true;
      prefs.countAsked++;
      if (ok) prefs.countGood++;
      addAnswer(ok);
      const tc = trueCount(table.running, table.decksLeft);
      out.className = `feedback ${ok ? 'good' : 'bad'}`;
      out.textContent = `${ok ? '✓ Exact.' : `✗ Compte courant réel : ${signed(table.running)}.`} Environ ${fr(table.decksLeft)} paquets restants → compte vrai ${signed(tc)} → mise conseillée : ${betUnits(tc) * UNIT} jetons.`;
    } }, 'Vérifier');
    return h('div.panel', h('b', 'Ton compte courant ?'), h('small', ' (cartes visibles uniquement)'), input.el, check, out);
  }

  const toggle = (label, key) => h('label', h('input', { type: 'checkbox', checked: prefs[key], onchange: (e) => {
    prefs[key] = e.target.checked;
    if (key === 'coach') note = null;
    save();
    render();
  } }), ` ${label}`);
  const panelButton = (label, name) => h('button.link', { onclick: () => { panel = panel === name ? null : name; render(); } }, label);

  function controls() {
    const legal = table.legal();
    const surrender = table.rules.surrender && table.rules.hole === 'US';
    if (table.phase === 'insurance') {
      return h('div', h('p.center', 'Le croupier montre un As. Prendre l’assurance ?'),
        h('div.choices', { style: '--cols:2' },
          h('button.btn.choice', { onclick: () => insure(true), disabled: table.bankroll < table.bet / 2 }, 'Oui', h('kbd', 'O')),
          h('button.btn.choice', { onclick: () => insure(false) }, 'Non', h('kbd', 'N'))));
    }
    if (table.phase === 'play') {
      const list = ['H', 'S', 'D', 'P', ...(surrender ? ['R'] : [])];
      return h('div.choices', { style: `--cols:${list.length === 5 ? 3 : 2}` }, list.map((a) =>
        h('button.btn.choice', { disabled: !legal[LEGAL_KEY[a]], onclick: () => play(a) }, ACTIONS[a].label, h('kbd', ACTIONS[a].key.toUpperCase()))));
    }
    if (table.bankroll < UNIT) {
      return h('div.center', h('p', 'Plus de jetons !'),
        h('button.btn.primary', { onclick: () => { table = new Table({ ...state.rules }); prefs.bankroll = table.bankroll; save(); note = null; render(); } }, 'Recommencer avec 1000'));
    }
    const max = Math.min(MAX_BET, Math.floor(table.bankroll / UNIT) * UNIT);
    bet = Math.max(UNIT, Math.min(bet, max));
    const amount = stepper(bet, { step: UNIT, min: UNIT, max, format: String, onChange: (v) => { bet = v; } });
    const net = table.result?.net;
    return h('div',
      table.phase === 'done' ? h(`p.center.net.${net > 0 ? 'win' : net < 0 ? 'lose' : 'push'}`, net > 0 ? `Tu gagnes ${net}` : net < 0 ? `Tu perds ${-net}` : 'Donne nulle') : null,
      h('div.betline', h('span', 'Mise'), amount.el),
      h('button.btn.primary.wide', { onclick: deal }, 'Distribuer', h('kbd', 'Espace')));
  }

  function render() {
    const live = table.phase === 'play' || table.phase === 'insurance';
    const tc = trueCount(table.running, table.decksLeft);
    const dealerCards = table.dealer.map((c, i) => cardEl(c, { hidden: i === 1 && table.holeHidden }));
    // Avec la règle américaine, la carte cachée est affichée dos visible.
    const visible = table.holeHidden ? table.dealer.slice(0, 1) : table.dealer;
    const felt = h('div.felt.game',
      h('div.shoe-info', `Sabot : ${table.shoe.length} cartes`, table.shuffled && table.phase === 'bet' ? ' · neuf, le compte repart de 0' : ''),
      prefs.showCount ? h('div.count-badge', `Courant ${signed(table.running)} · Vrai ${signed(tc)} · ${fr(table.decksLeft)} paquets`) : null,
      h('div.seat', h('small', visible.length ? `Croupier · ${handInfo(visible).total}` : 'Croupier'), h('div.cards', dealerCards)),
      h('div.hands', table.hands.map((hand, i) => h(`div.seat${live && i === table.active && table.hands.length > 1 ? '.active' : ''}`,
        h('div.cards', hand.cards.map((c) => cardEl(c, { small: table.hands.length > 2 }))),
        h('small', `${hand.cards.length ? handInfo(hand.cards).total : ''} · mise ${hand.bet}`),
        table.phase === 'done' ? h(`span.tag.${hand.pay > hand.bet ? 'win' : hand.pay === hand.bet ? 'push' : 'lose'}`, hand.label) : null))));

    body.replaceChildren(
      h('div.quiz-status', h('span', `💰 ${table.bankroll} jetons`), h('span', prefs.decisions ? `Précision : ${Math.round((prefs.good / prefs.decisions) * 100)} % (${prefs.decisions})` : '')),
      h('div.tools', toggle('Coach', 'coach'), toggle('Voir le compte', 'showCount'), panelButton('🧮 Tester mon compte', 'count'), panelButton('📋 Tableau', 'chart')),
      felt,
      h(`div.coach${note ? (note.ok ? '.good' : '.bad') : ''}`, { 'aria-live': 'polite' }, note ? note.text : ''),
      controls(),
      ...(panel === 'count' ? [countPanel()] : []),
      ...(panel === 'chart' ? [h('section.panel', ['hard', 'soft', 'pair'].map((c) => chartTable(c, table.rules)))] : []));
  }

  const unbind = keys((k) => {
    if (table.phase === 'play') {
      const a = Object.keys(ACTIONS).find((x) => ACTIONS[x].key === k);
      return a ? () => play(a) : null;
    }
    if (table.phase === 'insurance') return k === 'o' ? () => insure(true) : k === 'n' ? () => insure(false) : null;
    return (k === ' ' || k === 'Enter') && panel !== 'count' ? deal : null;
  });
  render();
  root.append(header('Table de jeu'), body, h('p.rules', `${rulesText(state.rules)} · mélange aux 3/4 du sabot · jetons fictifs.`));
  return unbind;
}
