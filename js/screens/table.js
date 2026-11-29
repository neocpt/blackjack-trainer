import { hiLo, handInfo, trueCount, betUnits, cellFor, cellId, coachDecision, deviationsApply, reason, INSURANCE_INDEX } from '../engine.js';
import { Table, totalStake, MAX_BOXES, HOLE } from '../table-engine.js';
import { PLUS3_PAYS, plus3Edge } from '../sidebets.js';
import { state, save, addAnswer, recordCell } from '../store.js';
import { h, header, cardEl, ACTIONS, signed, fr, keys, stepper } from '../ui.js';
import { chartTable, legend, rulesText, SECTION_TITLES } from '../chart.js';
import { chipTray, shoeEl, discardEl, chipStack, flyFromShoe, celebrate } from '../scene.js';
import { VERSION } from '../version.js';

// Mise minimale annoncée par le Pharaon : 10. Les autres limites sont des valeurs du jeu.
const LIMITS = { main: [10, 500], plus3: [5, 100] };
const UNIT = LIMITS.main[0];
const CHIPS = [5, 10, 25, 50, 100];
// Délai entre deux cartes, en millisecondes.
const SPEEDS = [[1100, '🐢 Lent'], [700, '🃏 Normal'], [350, '🐇 Rapide'], [0, '⚡ Direct']];
const SVG = 'http://www.w3.org/2000/svg';
const LEGAL_KEY = { H: 'hit', S: 'stand', D: 'double', P: 'split', R: 'surrender' };
const ICONS = { H: '+', S: '−', D: '×2', P: '⇆', R: '⚑' };

// La table reste en mémoire quand on change d'écran : le sabot et le compte continuent.
let table = null;
let tableRules = '';

const emptySpots = () => Array.from({ length: MAX_BOXES }, () => ({ main: 0, plus3: 0 }));
const usedSpots = (spots) => spots.map((s, i) => ({ ...s, spot: i })).filter((s) => s.main > 0);
function loadSpots(saved) {
  const spots = emptySpots();
  if (Array.isArray(saved)) saved.slice(0, MAX_BOXES).forEach((s, i) => { spots[i] = { main: s.main || 0, plus3: s.plus3 || 0 }; });
  if (!usedSpots(spots).length) spots[2] = { main: UNIT, plus3: 0 };
  return spots;
}

/** Inscriptions arquées du tapis. */
function feltPrint(rules) {
  const lines = [
    ['M 20 32 Q 300 90 580 32', 'print-big', 'BLACKJACK PAIE 3 POUR 2'],
    ['M 20 62 Q 300 120 580 62', 'print-small', rules.dealer === 'S17' ? 'LE CROUPIER TIRE SUR 16 ET RESTE SUR 17' : 'LE CROUPIER TIRE SUR 17 SOUPLE'],
    ['M 60 104 Q 300 152 540 104', 'print-insurance', 'ASSURANCE PAIE 2 CONTRE 1'],
  ];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 600 142');
  svg.setAttribute('class', 'print');
  svg.setAttribute('aria-hidden', 'true');
  lines.forEach(([d, cls, text], i) => {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('id', `arc${i}`);
    path.setAttribute('fill', 'none');
    const label = document.createElementNS(SVG, 'text');
    label.setAttribute('class', cls);
    const along = document.createElementNS(SVG, 'textPath');
    along.setAttribute('href', `#arc${i}`);
    along.setAttribute('startOffset', '50%');
    along.setAttribute('text-anchor', 'middle');
    along.textContent = text;
    label.append(along);
    if (cls === 'print-insurance') {
      path.setAttribute('class', 'ribbon');
      path.removeAttribute('fill');
    }
    svg.append(path, label);
  });
  return svg;
}

/** Cartes en éventail : elles se chevauchent pour tenir dans la largeur de la case. */
function fan(cards, hiddenIndex = -1, animate = null) {
  return h('div.fan', { style: `--n:${Math.max(1, cards.length)}` }, cards.map((c, i) => {
    const el = cardEl(c, { hidden: i === hiddenIndex });
    if (animate?.card === c) el.classList.add(animate.flip ? 'flip' : 'deal-in');
    return el;
  }));
}

export function tableScreen(root) {
  const prefs = state.table;
  const signature = JSON.stringify(state.rules);
  if (!table || tableRules !== signature) {
    table = new Table({ ...state.rules }, { bankroll: prefs.bankroll });
    tableRules = signature;
  }
  let spots = loadSpots(prefs.lastBets);
  let betting = table.phase === 'bet'; // on pose les jetons (sinon on voit les cartes)
  let message = '';
  let note = null;      // retour du coach sur la dernière décision
  let sheet = null;     // panneau ouvert : { el, input?, validate? }
  const body = h('div.table-body');
  const overlay = h('div');
  // ---- Distribution progressive ----
  let queue = [];           // ce que le moteur a sorti mais que l'écran n'a pas encore montré
  let latest = null;        // dernière carte montrée, pour l'animer
  let timer;
  const dealing = () => queue.length > 0;
  /** Une carte est-elle déjà sur le tapis ? */
  const onFelt = (card) => !queue.includes(card);
  const flipPending = () => queue.includes(HOLE);
  const holeFaceDown = () => table.holeHidden || flipPending();
  /** Compte des seules cartes visibles : il ne doit pas devancer la distribution. */
  const shownRunning = () => table.running - queue.reduce((n, item) => {
    if (item === HOLE) return n + hiLo(table.dealer[1].r);
    const faceDown = item === table.dealer[1] && (table.holeHidden || flipPending());
    return faceDown ? n : n + hiLo(item.r);
  }, 0);
  const shownShoe = () => table.shoe.length + queue.filter((item) => item !== HOLE).length;

  function step() {
    const item = queue.shift();
    latest = item === HOLE ? { card: table.dealer[1], flip: true } : { card: item };
    if (!queue.length) return settle();
    render();
    timer = setTimeout(step, prefs.speed);
    return undefined;
  }
  function settle() {
    clearTimeout(timer);
    queue = [];
    if (table.phase === 'done') prefs.hands += table.boxes.length;
    persist();
    render();
    latest = null;
    if (table.phase === 'done') {
      const blackjack = table.hands.some((x) => x.label === 'Blackjack !');
      if (blackjack || table.result.net > 0) celebrate(body.querySelector('.felt'), blackjack);
    }
  }
  /** Montre les cartes sorties depuis `from` dans le journal du moteur. */
  function animate(from) {
    clearTimeout(timer);
    queue = table.log.slice(from);
    latest = null;
    persist();
    if (!queue.length || !prefs.speed) return settle();
    render();
    timer = setTimeout(step, Math.min(prefs.speed, 250));
    return undefined;
  }

  // Les mises engagées sont déjà retirées : recharger la page en pleine donne les fait perdre.
  const persist = () => { prefs.bankroll = table.bankroll; save(); };
  const currentCount = () => trueCount(table.running, table.decksLeft);
  const between = () => (table.phase === 'bet' || table.phase === 'done') && !dealing();
  const boxName = (boxIndex) => `Case ${table.spotOf[boxIndex] + 1}`;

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
    if (dealing() || table.phase !== 'play' || !table.legal()[LEGAL_KEY[a]]) return;
    judge(a);
    const from = table.log.length;
    table.act(a);
    animate(from);
  };

  const canInsure = () => table.bankroll >= table.insuranceCost();
  function answerInsurance(take) {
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
      note = prefs.coach ? { ok, text } : null;
    }
    table.insurance(take);
  }
  /** `all` : même réponse pour toutes les cases restantes (une seule décision est jugée). */
  function insure(take, all = false) {
    if (dealing() || table.phase !== 'insurance' || (take && !canInsure())) return;
    const from = table.log.length;
    answerInsurance(take);
    while (all && table.phase === 'insurance') table.insurance(take);
    animate(from);
  }

  function deal() {
    if (!between()) return;
    const used = usedSpots(spots);
    if (!used.length) { message = 'Pose au moins une mise sur une case.'; betting = true; render(); return; }
    if (totalStake(used) > table.bankroll) { message = 'Pas assez de jetons pour ces mises.'; betting = true; render(); return; }
    note = null;
    message = '';
    table.aided = false;
    table.spotOf = used.map((s) => s.spot);
    table.deal(used);
    betting = false;
    prefs.lastBets = spots.map((s) => ({ ...s }));
    animate(0);
  }

  // ---- Pose des jetons ----
  function place(index, kind) {
    if (!between()) return;
    betting = true;
    message = '';
    const spot = { ...spots[index] };
    if (!prefs.chip) { // gomme
      if (kind === 'main') spot.main = spot.plus3 = 0;
      else spot.plus3 = 0;
    } else {
      const [min, max] = LIMITS[kind];
      if (kind === 'plus3' && !spot.main) { message = 'Pose d’abord la mise principale sur cette case.'; render(); return; }
      if (spot[kind] === max) message = `Maximum ${max} sur cet emplacement.`;
      spot[kind] = Math.min(max, Math.max(min, spot[kind] + prefs.chip));
    }
    const next = spots.map((s, i) => (i === index ? spot : s));
    if (totalStake(usedSpots(next)) > table.bankroll) message = 'Pas assez de jetons pour ajouter ce jeton.';
    else spots = next;
    render();
  }
  const clearBets = () => { spots = emptySpots(); message = ''; betting = true; render(); };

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

  function openSideBet() {
    const edge = fr((plus3Edge(table.rules.decks) * 100).toFixed(1));
    open('Pari annexe 2+1', h('div',
      h('p', 'Tes deux cartes et la première carte du croupier forment une main de trois cartes. Le pari est réglé dès la distribution. Seule la meilleure combinaison est payée.'),
      h('table.pays', h('tbody', PLUS3_PAYS.map((p) => h('tr', h('th', p.name, h('small', ` ${p.desc}`)), h('td', `${p.pays} pour 1`))))),
      h('p.warn', `Avec ce barème et ${table.rules.decks} jeux, le casino garde en moyenne ${edge} % de chaque mise 2+1. C’est bien plus que sur la mise principale bien jouée : pour perdre le moins possible, ne le joue pas.`),
      h('p.rules', 'Barème du règlement des casinos français. Celui affiché à ta table fait foi.')));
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
      step(`4. Ce que tu en fais : mise ${betUnits(tc) * UNIT} par case`,
        `${outlook(tc)}. Plus le compte vrai est haut, plus il reste de 10 et d’As en proportion, et plus tu peux miser.`,
        `Échelle du jeu : +1 ou moins → ${UNIT} · +2 → ${2 * UNIT} · +3 → ${4 * UNIT} · +4 → ${6 * UNIT} · +5 ou plus → ${8 * UNIT} jetons.`),
      step('Les cases à cocher',
        '« Voir le compte » affiche ce bandeau. Décoche-la pour t’entraîner à compter de tête.',
        '« Coach compteur » : le coach attend les coups qui changent avec le compte (les « déviations ») et juge l’assurance dessus.')));
  }

  function countBadge() {
    // Toujours présent pour que l'écran ne bouge pas quand on affiche le compte.
    if (!prefs.showCount) return h('div.count-badge.invisible', { 'aria-hidden': 'true' }, h('span', '·'), h('small', '·'));
    const running = shownRunning();
    const tc = trueCount(running, table.decksLeft);
    return h('button.count-badge', { onclick: () => { if (!dealing()) openHelp(); }, 'aria-label': 'Comprendre le compte' },
      h('span', `Courant ${signed(running)} ÷ ${fr(table.decksLeft)} paquets → Vrai ${signed(tc)}`),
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

  const spotButton = (index, kind, amount, label) => h(`button.${kind === 'main' ? 'spot' : 'side'}${amount ? '.filled' : ''}`,
    { onclick: () => place(index, kind), 'aria-label': `${label}, case ${index + 1}${amount ? `, ${amount} jetons` : ''}` },
    amount ? chipStack(amount, CHIPS) : h('span.hint', kind === 'main' ? String(index + 1) : '2+1'));

  function betRow() {
    return h('div.seats.betting', spots.map((s, i) => h(`div.place.p${i}`,
      spotButton(i, 'plus3', s.plus3, 'Pari 2 plus 1'),
      spotButton(i, 'main', s.main, 'Mise principale'))));
  }

  function playRow() {
    const live = table.phase === 'play' || table.phase === 'insurance';
    return h(`div.seats.playing.n${table.boxes.length}`, table.boxes.map((box, b) => {
      const spot = table.spotOf[b];
      const asked = table.phase === 'insurance' && table.hands[table.insuranceHand].box === b;
      const hands = table.hands.map((hand, i) => ({ hand, i })).filter((x) => x.hand.box === b);
      return h(`div.place.p${spot}`,
        hands.map(({ hand, i }) => {
          const cards = hand.cards.filter(onFelt);
          const { total, soft } = handInfo(cards);
          const active = !dealing() && (asked || (live && table.phase === 'play' && i === table.active));
          const finished = table.phase === 'done' && !dealing();
          return h(`div.hand${active ? '.active' : ''}`,
            finished ? h(`span.flag.${hand.pay > hand.bet ? 'win' : hand.pay === hand.bet ? 'push' : 'lose'}`, hand.label.replace(' !', '')) : null,
            fan(cards, -1, latest),
            cards.length ? h(`span.score${total > 21 ? '.over' : ''}`, soft && total < 21 ? `${total - 10}/${total}` : String(total)) : null,
            h('span.stake', chipStack(hand.bet, CHIPS)));
        }),
        box.side && !dealing() ? h(`span.sidetag.${box.side.pay ? 'win' : 'lose'}`, { title: box.side.label },
          box.side.pay ? `${box.side.label} +${box.side.pay - box.side.stake}` : `2+1 −${box.side.stake}`) : null,
        box.insurance ? h('small', `assuré ${box.insurance}`) : null,
        h('span.number', String(spot + 1)));
    }));
  }

  function result() {
    if (table.phase !== 'done' || betting || dealing()) return null;
    const { net, insuranceNet } = table.result;
    const text = net > 0 ? `Tu gagnes ${net}` : net < 0 ? `Tu perds ${-net}` : 'Total : 0';
    const detail = insuranceNet ? ` (dont assurance ${signed(insuranceNet)})` : '';
    return h(`div.net.${net > 0 ? 'win' : net < 0 ? 'lose' : 'push'}`, text + detail);
  }

  function banner() {
    if (message) return message;
    if (dealing()) return table.shuffled ? '🔀 Sabot neuf, 5 cartes brûlées : le compte repart de 0.' : '';
    if (between() && table.needsShuffle) return '✂️ Carte de coupe atteinte : mélange à la prochaine donne. Dernier moment pour tester ton compte.';
    if (table.shuffled) return '🔀 Sabot neuf, 5 cartes brûlées : le compte repart de 0.';
    return '';
  }

  function controls() {
    if (dealing()) {
      return [h('p.center', 'Distribution…'), h('button.btn.wide', { onclick: settle }, 'Passer l’animation', h('kbd', 'Échap'))];
    }
    const legal = table.legal();
    const surrender = table.rules.surrender && table.rules.hole === 'US';
    if (table.phase === 'insurance') {
      const many = table.insuranceQueue.length > 1;
      const choice = (label, take, all, key) => h('button.btn.choice', { onclick: () => insure(take, all), disabled: take && !canInsure() }, label, key ? h('kbd', key) : null);
      return [h('p.center', `${boxName(table.hands[table.insuranceHand].box)} : assurance (${table.insuranceCost()} jetons, paie 2 contre 1) ?`),
        h('div.choices', { style: '--cols:2' }, choice('Oui', true, false, 'O'), choice('Non', false, false, 'N'),
          many ? choice('Oui pour toutes', true, true) : null, many ? choice('Non pour toutes', false, true) : null)];
    }
    if (table.phase === 'play') {
      const { hand } = table;
      const sameBox = table.hands.filter((x) => x.box === hand.box);
      const part = sameBox.length > 1 ? `, main ${sameBox.indexOf(hand) + 1}` : '';
      const { total, soft } = handInfo(hand.cards);
      const up = table.dealer[0].r;
      const list = ['H', 'S', 'D', 'P', ...(surrender ? ['R'] : [])];
      return [h('p.center.turn', `${boxName(hand.box)}${part} : ${total}${soft ? ' souple' : ''} contre ${up === 'A' ? 'As' : up}`),
        h('div.moves', list.map((a) =>
          h(`button.move.m${a}`, { disabled: !legal[LEGAL_KEY[a]], onclick: () => play(a) },
            h('span.icon', { 'aria-hidden': 'true' }, ICONS[a]), h('span.label', ACTIONS[a].label), h('kbd', ACTIONS[a].key.toUpperCase()))))];
    }
    if (table.bankroll < UNIT) {
      return [h('p.center', 'Plus de jetons !'),
        h('button.btn.primary.wide', { onclick: () => { table = new Table({ ...state.rules }); persist(); note = null; betting = true; render(); } }, 'Recommencer avec 1000')];
    }
    const stake = totalStake(usedSpots(spots));
    const pickChip = (value, label, text) => h(`button.chip.pick${prefs.chip === value ? '.on' : ''}${value ? '' : '.eraser'}`,
      { 'data-v': value, 'aria-label': label, 'aria-pressed': String(prefs.chip === value),
        onclick: () => { prefs.chip = value; betting = true; save(); render(); } }, text);
    const again = table.phase === 'done' && !betting;
    return [h('div.rack', CHIPS.map((v) => pickChip(v, `Jeton ${v}`, String(v))), pickChip(0, 'Gomme : retirer une mise', '⌫')),
      h('div.betbar',
        again ? h('button.btn', { onclick: () => { betting = true; render(); } }, 'Changer les mises')
          : h('button.btn', { onclick: clearBets, disabled: !stake }, 'Effacer'),
        h('button.btn.primary', { onclick: deal, disabled: !stake }, again ? `Rejouer · ${stake}` : `Distribuer · ${stake}`, h('kbd', 'Espace')))];
  }

  const speedSelect = () => h('select.speed', { 'aria-label': 'Vitesse de distribution des cartes', onchange: (e) => { prefs.speed = Number(e.target.value); e.target.blur(); save(); } },
    SPEEDS.map(([ms, name]) => h('option', { value: ms, selected: ms === prefs.speed }, name)));

  function render() {
    const showCards = !betting && table.boxes.length > 0;
    const dealerCards = table.dealer.filter(onFelt);
    const faceDown = holeFaceDown();
    const visible = faceDown ? dealerCards.slice(0, 1) : dealerCards;
    // Tant que les cartes sortent, les gains ne sont pas encore crédités à l'écran.
    const bank = dealing()
      ? table.startBankroll - table.hands.reduce((n, x) => n + x.bet, 0) - table.boxes.reduce((n, b) => n + b.plus3 + b.insurance, 0)
      : table.bankroll;
    const felt = h('div.felt.casino', { 'data-felt': state.felt },
      h('div.stage', discardEl(), chipTray(), shoeEl(shownShoe()),
        banner() ? h('div.banner', { 'aria-live': 'polite' }, banner()) : null),
      countBadge(),
      h('div.dealer',
        showCards ? [fan(dealerCards, faceDown ? 1 : -1, latest), visible.length ? h('span.score', String(handInfo(visible).total)) : null]
          : h('small', 'Choisis un jeton, puis touche les cases à jouer')),
      h('div.middle', feltPrint(table.rules), result()),
      showCards ? playRow() : betRow());

    body.replaceChildren(
      h('div.quiz-status', h('span', `💰 ${bank} jetons`), h('span', prefs.decisions ? `Précision : ${Math.round((prefs.good / prefs.decisions) * 100)} % (${prefs.decisions})` : '')),
      h('div.tools',
        toggle('Coach', 'coach', 'Corrige chaque décision'),
        toggle('Voir le compte', 'showCount', 'Affiche le compte'),
        toggle('Coach compteur', 'counter', 'Juge aussi les déviations et l’assurance selon le compte')),
      h('div.tools.second',
        speedSelect(),
        h('button.link', { onclick: () => { if (!dealing()) openCount(); }, 'aria-label': 'Tester mon compte' }, '🧮 Compte'),
        h('button.link', { onclick: openChart }, '📋 Tableau'),
        h('button.link', { onclick: openSideBet }, '❓ 2+1')),
      prefs.counter && !deviationsApply(table.rules)
        ? h('p.warn', 'Déviations désactivées : les indices du jeu sont prévus pour un croupier qui reste sur 17 souple. L’assurance reste jugée sur le compte.') : '',
      felt,
      h(`div.coach${note ? (note.ok ? '.good' : '.bad') : ''}`, { 'aria-live': 'polite' }, note ? note.text : ''),
      h('div.actions', controls()));
    flyFromShoe(body);
    // La main à jouer reste visible quand les mains séparées allongent le tapis.
    if (table.phase === 'play' && !dealing()) body.querySelector('.hand.active')?.scrollIntoView({ block: 'nearest' });
  }

  const unbind = keys((k) => {
    if (sheet) {
      if (k === 'Escape') return close;
      if (!sheet.input) return null;
      if (k === 'ArrowUp' || k === '+') return () => sheet.input.add(1);
      if (k === 'ArrowDown' || k === '-') return () => sheet.input.add(-1);
      return k === 'Enter' ? sheet.validate : null;
    }
    if (dealing()) return k === 'Escape' ? settle : null;
    if (k === 'c') return openCount;
    if (table.phase === 'play') {
      const a = Object.keys(ACTIONS).find((x) => ACTIONS[x].key === k);
      return a ? () => play(a) : null;
    }
    if (table.phase === 'insurance') return k === 'o' ? () => insure(true) : k === 'n' ? () => insure(false) : null;
    // Entre deux donnes : 1 à 5 posent le jeton choisi sur la case correspondante.
    if (/^[1-5]$/.test(k)) return () => place(Number(k) - 1, 'main');
    if (k === 'Delete' || k === 'Backspace') return clearBets;
    return k === ' ' || k === 'Enter' ? deal : null;
  });
  render();
  root.append(header('Table de jeu', '#/blackjack'), body, h('p.rules', `${rulesText(state.rules)} · 2+1 · jusqu’à ${MAX_BOXES} mains · jetons fictifs · v${VERSION}.`), overlay);
  return () => { clearTimeout(timer); unbind(); };
}
