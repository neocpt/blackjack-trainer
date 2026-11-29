import { hiLo, handInfo, trueCount, betUnits, cellFor, cellId, coachDecision, deviationsApply, reason, INSURANCE_INDEX } from '../engine.js';
import { Table } from '../table-engine.js';
import { state, save, addAnswer, recordCell } from '../store.js';
import { h, header, cardEl, ACTIONS, signed, fr, keys, stepper } from '../ui.js';
import { chartTable, legend, rulesText, SECTION_TITLES } from '../chart.js';

const UNIT = 10;
const MAX_BET = 500;
const LEGAL_KEY = { H: 'hit', S: 'stand', D: 'double', P: 'split', R: 'surrender' };
// La table reste en mémoire quand on change d'écran : le sabot et le compte continuent.
let table = null;
let tableRules = '';

export function tableScreen(root) {
  const prefs = state.table;
  const signature = JSON.stringify(state.rules);
  if (!table || tableRules !== signature) {
    table = new Table({ ...state.rules }, { bankroll: prefs.bankroll });
    tableRules = signature;
  }
  let bet = table.bet || UNIT;
  let note = null;      // retour du coach sur la dernière décision
  let sheet = null;     // panneau ouvert : { el, input?, validate? }
  const body = h('div.table-body');
  const overlay = h('div');

  // Les mises engagées sont déjà retirées : recharger la page en pleine donne les fait perdre.
  const persist = () => { prefs.bankroll = table.bankroll; save(); };
  const currentCount = () => trueCount(table.running, table.decksLeft);

  function judge(action) {
    const legal = table.legal();
    const { cards } = table.hand;
    const up = table.dealer[0].r;
    const tc = currentCount();
    const { expected, basic, deviation } = coachDecision(cards, up, table.rules, legal, tc, prefs.counter);
    const ok = action === expected;
    const verb = (a) => ACTIONS[a].label.toLowerCase();
    // Une décision prise avec le tableau sous les yeux n'est pas comptée.
    if (!table.aided) {
      prefs.decisions++;
      if (ok) prefs.good++;
      addAnswer(ok);
      if (cards.length === 2 && expected === basic) {
        const cell = cellFor(cards, up, legal.split);
        recordCell(cellId(cell.cat, cell.key, cell.up), ok);
      }
    }
    const why = deviation
      ? `Déviation : à un compte vrai de ${signed(tc)} (indice ${signed(deviation.index)}), on joue « ${verb(expected)} » au lieu de « ${verb(basic)} ».`
      : reason(cards, up, expected);
    note = prefs.coach ? { ok, text: [
      ok ? `✓ ${ACTIONS[action].label} : bonne décision.` : `✗ Il fallait ${verb(expected)}, tu as choisi « ${verb(action)} ».`,
      !ok || deviation ? why : '',
      table.aided ? '(Tableau consulté : non compté.)' : '',
    ].filter(Boolean).join(' ') } : null;
  }

  const play = (a) => {
    if (table.phase !== 'play' || !table.legal()[LEGAL_KEY[a]]) return;
    judge(a);
    table.act(a);
    after();
  };

  const canInsure = () => table.bankroll >= table.bet / 2;
  const insure = (take) => {
    if (table.phase !== 'insurance' || (take && !canInsure())) return;
    note = null;
    // Sans assez de jetons il n'y a pas de choix : rien à juger.
    if (canInsure()) {
      const tc = currentCount();
      const should = prefs.counter && tc >= INSURANCE_INDEX;
      const ok = take === should;
      if (!table.aided) addAnswer(ok);
      let text;
      if (ok) text = take ? `✓ Assurance justifiée : compte vrai ${signed(tc)}.` : '✓ Bien de refuser l’assurance.';
      else if (take) text = prefs.counter ? `✗ Compte vrai ${signed(tc)} : sous +${INSURANCE_INDEX}, l’assurance est perdante.` : '✗ Sans compter les cartes, l’assurance est perdante à long terme.';
      else text = `✗ Compte vrai ${signed(tc)} : à partir de +${INSURANCE_INDEX}, un compteur prend l’assurance.`;
      if (prefs.coach) note = { ok, text };
    }
    table.insurance(take);
    after();
  };

  const deal = () => {
    if (table.phase !== 'bet' && table.phase !== 'done') return;
    bet = Math.min(bet, Math.floor(table.bankroll / UNIT) * UNIT);
    if (bet < UNIT) return;
    note = null;
    table.aided = false;
    table.deal(bet);
    after();
  };

  function after() {
    if (table.phase === 'done') prefs.hands++;
    persist();
    render();
  }

  // ---- Panneaux superposés ----
  function close() {
    sheet = null;
    overlay.replaceChildren();
  }
  function open(title, content, extra = {}) {
    const el = h('div.sheet', { role: 'dialog', 'aria-label': title },
      h('div.sheet-box',
        h('div.row.between', h('b', title), h('button.btn.close', { onclick: close, 'aria-label': 'Fermer' }, '✕')),
        content));
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    overlay.replaceChildren(el);
    sheet = { el, ...extra };
  }

  function openChart() {
    if (table.phase === 'play' || table.phase === 'insurance') table.aided = true;
    open('Le tableau', h('div', legend(table.rules),
      Object.keys(SECTION_TITLES).map((c) => h('div', h('h3', SECTION_TITLES[c]), chartTable(c, table.rules)))));
  }

  function replay() {
    let total = table.running - table.seen.reduce((n, c) => n + hiLo(c.r), 0);
    return h('details', h('summary', 'Revoir les cartes comptées et le cumul'),
      h('div.replay', table.seen.map((c) => { total += hiLo(c.r); return h('div', cardEl(c, { small: true }), h('small', signed(total))); })));
  }

  function openCount() {
    const input = stepper(0);
    const out = h('div.feedback', { 'aria-live': 'polite' });
    const extra = h('div');
    const key = `${table.shoe.length}:${table.seen.length}`;
    const training = prefs.showCount || table.testedAt === key;
    let done = false;
    const validate = () => {
      if (done) return;
      done = true;
      check.disabled = true;
      const ok = input.value === table.running;
      if (!training) {
        prefs.countAsked++;
        if (ok) prefs.countGood++;
        addAnswer(ok);
      }
      table.testedAt = key;
      const tc = currentCount();
      out.className = `feedback ${ok ? 'good' : 'bad'}`;
      out.textContent = `${ok ? '✓ Exact.' : `✗ Compte courant réel : ${signed(table.running)}.`} Environ ${fr(table.decksLeft)} paquets restants, donc compte vrai ${signed(tc)}. Mise conseillée : ${betUnits(tc) * UNIT} jetons.`;
      extra.replaceChildren(replay());
    };
    const check = h('button.btn.primary.wide', { onclick: validate }, 'Vérifier');
    open('Ton compte courant ?', h('div',
      h('small', training ? 'Entraînement non compté (compte affiché ou déjà vérifié à cet instant).' : 'Cartes visibles uniquement, depuis le dernier mélange.'),
      input.el, check, out, extra), { input, validate });
  }

  const outlook = (tc) => (tc >= 2 ? 'Favorable' : tc >= 0 ? 'Neutre' : 'Défavorable');
  const decimal = (n) => (n < 0 ? '−' : '+') + fr(Math.abs(Math.round(n * 100) / 100));

  /** Explication du compte avec les chiffres du moment. */
  function openHelp() {
    const tc = currentCount();
    const raw = table.running / table.decksLeft;
    const step = (title, ...text) => h('div.step', h('h3', title), ...text.map((t) => h('p', t)));
    open('Comprendre le compte', h('div',
      step(`1. Compte courant : ${signed(table.running)}`,
        'Chaque carte sortie depuis le dernier mélange compte : 2 à 6 = +1 · 7, 8, 9 = 0 · 10, J, Q, K, As = −1.',
        'Positif : il est sorti surtout des petites cartes. Négatif : surtout des grosses.'),
      step(`2. Paquets restants : ${fr(table.decksLeft)}`, 'Ce qu’il reste à distribuer dans le sabot, au demi-paquet près.'),
      step(`3. Compte vrai : ${signed(tc)}`,
        `${signed(table.running)} ÷ ${fr(table.decksLeft)} = ${table.running ? decimal(raw) : '0'}, arrondi vers le bas : ${signed(tc)}.`),
      step(`4. Ce que tu en fais : mise ${betUnits(tc) * UNIT}`,
        `${outlook(tc)}. Plus le compte vrai est haut, plus il reste de 10 et d’As en proportion, et plus tu peux miser.`,
        `Échelle du jeu : +1 ou moins → ${UNIT} · +2 → ${2 * UNIT} · +3 → ${4 * UNIT} · +4 → ${6 * UNIT} · +5 ou plus → ${8 * UNIT} jetons.`),
      step('Les cases à cocher',
        '« Voir le compte » affiche ce bandeau. Décoche-la pour t’entraîner à compter de tête.',
        '« Coach compteur » : le coach attend les coups qui changent avec le compte (les « déviations ») et juge l’assurance dessus.')));
  }

  function countBadge() {
    // Toujours présent pour que l'écran ne bouge pas quand on affiche le compte.
    if (!prefs.showCount) return h('div.count-badge.invisible', { 'aria-hidden': 'true' }, h('span', '·'), h('small', '·'));
    const tc = currentCount();
    return h('button.count-badge', { onclick: openHelp, 'aria-label': 'Comprendre le compte' },
      h('span', `Courant ${signed(table.running)} ÷ ${fr(table.decksLeft)} paquets → Vrai ${signed(tc)}`),
      h('small', `${outlook(tc)} · mise conseillée : ${betUnits(tc) * UNIT}  ⓘ`));
  }

  // ---- Affichage ----
  const toggle = (label, key, title) => h('label', { title }, h('input', { type: 'checkbox', checked: prefs[key], onchange: (e) => {
    prefs[key] = e.target.checked;
    note = null;
    e.target.blur();
    save();
    render();
  } }), ` ${label}`);

  function controls() {
    const legal = table.legal();
    const surrender = table.rules.surrender && table.rules.hole === 'US';
    if (table.phase === 'insurance') {
      return [h('p.center', `As du croupier. Assurance (${table.bet / 2} jetons, paie 2 contre 1 s’il a un blackjack) ?`),
        h('div.choices', { style: '--cols:2' },
          h('button.btn.choice', { onclick: () => insure(true), disabled: !canInsure() }, 'Oui', h('kbd', 'O')),
          h('button.btn.choice', { onclick: () => insure(false) }, 'Non', h('kbd', 'N')))];
    }
    if (table.phase === 'play') {
      const list = ['H', 'S', 'D', 'P', ...(surrender ? ['R'] : [])];
      return [h('div.choices', { style: `--cols:${list.length === 5 ? 3 : 2}` }, list.map((a) =>
        h('button.btn.choice', { disabled: !legal[LEGAL_KEY[a]], onclick: () => play(a) }, ACTIONS[a].label, h('kbd', ACTIONS[a].key.toUpperCase()))))];
    }
    if (table.bankroll < UNIT) {
      return [h('p.center', 'Plus de jetons !'),
        h('button.btn.primary.wide', { onclick: () => { table = new Table({ ...state.rules }); persist(); note = null; render(); } }, 'Recommencer avec 1000')];
    }
    const max = Math.min(MAX_BET, Math.floor(table.bankroll / UNIT) * UNIT);
    bet = Math.max(UNIT, Math.min(bet, max));
    const amount = stepper(bet, { step: UNIT, min: UNIT, max, format: String, onChange: (v) => { bet = v; } });
    controls.amount = amount;
    return [h('div.betline', h('span', 'Mise'), amount.el),
      h('button.btn.primary.wide', { onclick: deal }, 'Distribuer', h('kbd', 'Espace'))];
  }

  function banner() {
    const between = table.phase === 'bet' || table.phase === 'done';
    if (between && table.needsShuffle) return '✂️ Carte de coupe atteinte : mélange à la prochaine donne. Dernier moment pour tester ton compte.';
    if (table.shuffled) return '🔀 Sabot neuf : le compte repart de 0.';
    return '';
  }

  function result() {
    if (table.phase !== 'done') return null;
    const { net, insuranceNet } = table.result;
    const text = net > 0 ? `Tu gagnes ${net}` : net < 0 ? `Tu perds ${-net}` : 'Donne nulle';
    const detail = insuranceNet ? ` (dont assurance ${signed(insuranceNet)})` : '';
    return h(`div.net.${net > 0 ? 'win' : net < 0 ? 'lose' : 'push'}`, text + detail);
  }

  function render() {
    controls.amount = null;
    const live = table.phase === 'play' || table.phase === 'insurance';
    const dealerCards = table.dealer.map((c, i) => cardEl(c, { hidden: i === 1 && table.holeHidden }));
    const visible = table.holeHidden ? table.dealer.slice(0, 1) : table.dealer;
    const crowded = table.hands.length > 2 || table.hands.some((x) => x.cards.length > 4);
    const felt = h(`div.felt.game${crowded ? '.crowded' : ''}`,
      h('div.shoe-info', `Sabot : ${table.shoe.length} cartes`),
      countBadge(),
      banner() ? h('div.banner', banner()) : null,
      h('div.seat', h('small', visible.length ? `Croupier · ${handInfo(visible).total}` : 'Croupier'), h('div.cards', dealerCards)),
      h('div.hands', table.hands.map((hand, i) => h(`div.seat${live && i === table.active && table.hands.length > 1 ? '.active' : ''}`,
        h('div.cards', hand.cards.map((c) => cardEl(c))),
        h('small', `${hand.cards.length ? handInfo(hand.cards).total : ''} · mise ${hand.bet}`),
        table.phase === 'done' ? h(`span.tag.${hand.pay > hand.bet ? 'win' : hand.pay === hand.bet ? 'push' : 'lose'}`, hand.label) : null))),
      result());

    body.replaceChildren(
      h('div.quiz-status', h('span', `💰 ${table.bankroll} jetons`), h('span', prefs.decisions ? `Précision : ${Math.round((prefs.good / prefs.decisions) * 100)} % (${prefs.decisions})` : '')),
      h('div.tools',
        toggle('Coach', 'coach', 'Corrige chaque décision'),
        toggle('Voir le compte', 'showCount', 'Affiche le compte'),
        toggle('Coach compteur', 'counter', 'Juge aussi les déviations et l’assurance selon le compte'),
        h('button.link', { onclick: openCount }, '🧮 Tester mon compte'),
        h('button.link', { onclick: openChart }, '📋 Tableau')),
      prefs.counter && !deviationsApply(table.rules)
        ? h('p.warn', 'Déviations désactivées : les indices du jeu sont prévus pour S17 avec carte cachée. L’assurance reste jugée sur le compte.') : '',
      felt,
      h(`div.coach${note ? (note.ok ? '.good' : '.bad') : ''}`, { 'aria-live': 'polite' }, note ? note.text : ''),
      h('div.actions', controls()));
  }

  const unbind = keys((k) => {
    if (sheet) {
      if (k === 'Escape') return close;
      if (!sheet.input) return null;
      if (k === 'ArrowUp' || k === '+') return () => sheet.input.add(1);
      if (k === 'ArrowDown' || k === '-') return () => sheet.input.add(-1);
      return k === 'Enter' ? sheet.validate : null;
    }
    if (k === 'c') return openCount;
    if (table.phase === 'play') {
      const a = Object.keys(ACTIONS).find((x) => ACTIONS[x].key === k);
      return a ? () => play(a) : null;
    }
    if (table.phase === 'insurance') return k === 'o' ? () => insure(true) : k === 'n' ? () => insure(false) : null;
    if (k === 'ArrowUp') return () => controls.amount?.add(1);
    if (k === 'ArrowDown') return () => controls.amount?.add(-1);
    return k === ' ' || k === 'Enter' ? deal : null;
  });
  render();
  root.append(header('Table de jeu'), body, h('p.rules', `${rulesText(state.rules)} · mélange aux 3/4 du sabot · jetons fictifs.`), overlay);
  return unbind;
}
