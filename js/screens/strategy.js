import { ROWS, UPS, SUITS, DEFAULT_RULES, strategyCode, resolve, reason, cellId, handInfo, rowLabel } from '../engine.js';
import { STRATEGY_LEVELS, levelById } from '../levels.js';
import { state, recordCell, isUnlocked, addAnswer, rewardOnce, visit } from '../store.js';
import { h, header, cardEl, cardsEl, ACTIONS, CODES, upText, keys } from '../ui.js';
import { chartTable, legend, rulesText, SECTION_TITLES } from '../chart.js';
import { runQuiz } from '../quiz.js';
import { levelList } from './home.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const TENS = ['10', 'J', 'Q', 'K'];
const cardOf = (v) => ({ r: v === 'T' || v === 10 ? pick(TENS) : v === 'A' || v === 11 ? 'A' : String(v), s: pick(SUITS) });

/** Fabrique une vraie main de deux cartes correspondant à une case. */
export function dealFor(cat, row) {
  let cards;
  if (cat === 'pair') cards = [cardOf(row), cardOf(row)];
  else if (cat === 'soft') cards = [cardOf('A'), cardOf(row - 11)];
  else {
    const total = row === 8 ? pick([5, 6, 7, 8]) : row === 18 ? pick([18, 19]) : row;
    const combos = [];
    for (let a = 2; a <= 10; a++) {
      const b = total - a;
      if (b >= 2 && b <= 10 && b !== a) combos.push([a, b]);
    }
    cards = pick(combos).map(cardOf);
  }
  return Math.random() < 0.5 ? cards : cards.reverse();
}

const expandCells = (groups) => groups.flatMap(([cat, rows]) =>
  rows.flatMap((row) => UPS.map((up) => ({ cat, row, up, id: cellId(cat, row, up) }))));
const allCells = () => expandCells([['hard', ROWS.hard], ['soft', ROWS.soft], ['pair', ROWS.pair]]);

/** Tire une case au hasard, plus souvent celles ratées ; jamais deux fois de suite la même. */
function picker(cells) {
  let last;
  return () => {
    const pool = cells.length > 1 ? cells.filter((c) => c !== last) : cells;
    const weights = pool.map((c) => 1 + (state.cells[c.id]?.w || 0) * 2);
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    last = pool.find((_, i) => (x -= weights[i]) < 0) || pool[pool.length - 1];
    return last;
  };
}

export function explainCell(cat, row, up, rules, cards, action) {
  const code = strategyCode(cat, row, up, rules);
  return h('div',
    h('p', `${rowLabel(cat, row)} contre ${upText(up)} : `, h('b', CODES[code].label.toLowerCase()), '.'),
    h('p', reason(cards, up, action)),
    h('div.mini', chartTable(cat, rules, { rows: [row], highlight: { key: row, up } })));
}

function strategyQuestion(c) {
  const rules = state.rules;
  const cards = dealFor(c.cat, c.row);
  const surrender = rules.surrender && rules.hole === 'US';
  const can = { double: true, split: c.cat === 'pair', surrender };
  const { total, soft } = handInfo(cards);
  const list = ['H', 'S', 'D', 'P', ...(surrender ? ['R'] : [])];
  const answer = resolve(strategyCode(c.cat, c.row, c.up, rules), can);
  return {
    view: h('div.felt',
      h('div.seat', h('small', 'Croupier'), h('div.cards', cardEl(cardOf(c.up)), cardEl(null, { hidden: true }))),
      h('div.seat', cardsEl(cards), h('small', c.cat === 'pair' ? `Toi · paire` : `Toi · ${total}${soft ? ' souple' : ''}`))),
    choices: list.map((a) => ({ label: ACTIONS[a].label, value: a, key: ACTIONS[a].key, disabled: a === 'P' && !can.split })),
    cols: list.length === 5 ? 3 : 2,
    answer,
    explain: () => explainCell(c.cat, c.row, c.up, rules, cards, answer),
    onAnswer: (ok) => recordCell(c.id, ok),
  };
}

const weakCount = () => Object.values(state.cells).filter((c) => c.w > 0).length;

export function strategyHome(root) {
  const weak = weakCount();
  const tile = (href, title, sub, cls = '') => h(`a.tile${cls}`, { href }, h('b', title), h('small', sub));
  root.append(header('Tableau de stratégie', '#/blackjack'),
    h('div.tiles',
      tile('#/chart', '📋 Le tableau', 'Consulter'),
      tile('#/fill', '🖌️ Le remplir', 'De mémoire'),
      tile('#/practice', '♾️ Libre', 'Sans fin'),
      tile('#/mistakes', '🎯 Mes erreurs', weak ? `${weak} case${weak > 1 ? 's' : ''} à revoir` : 'Rien à revoir', weak ? '.alert' : '')),
    h('p.rules', `Règles : ${rulesText(state.rules)}. `, h('a', { href: '#/settings' }, 'Modifier')),
    levelList(STRATEGY_LEVELS, '#/strategy/'));
}

export function strategyLevel(root, id) {
  const level = levelById(id);
  if (!level || !isUnlocked(id)) { location.hash = '#/strategy'; return undefined; }
  const total = level.questions || 20;
  const pass = level.pass || 0.9;
  const i = STRATEGY_LEVELS.indexOf(level);
  const nextHref = STRATEGY_LEVELS[i + 1] ? `#/strategy/${STRATEGY_LEVELS[i + 1].id}` : null;
  let stop;
  const body = h('div');
  const start = () => {
    stop?.();
    body.replaceChildren();
    const draw = picker(expandCells(level.cells));
    stop = runQuiz(body, { next: () => strategyQuestion(draw()), total, pass, timeLimit: level.timeLimit,
      levelId: id, retry: start, nextHref, backHref: '#/strategy' });
  };
  const rules = state.rules;
  const changed = rules.dealer !== DEFAULT_RULES.dealer || rules.das !== DEFAULT_RULES.das
    || rules.hole !== DEFAULT_RULES.hole || (rules.surrender && rules.hole === 'US');
  body.append(h('div.panel.lesson',
    h('h2', level.desc), h('ul', level.tip.map((t) => h('li', { html: t }))),
    changed ? h('p.warn', '⚠️ Tes règles changent certaines cases par rapport à ces astuces (abandon et exceptions compris) : c’est le tableau ci-dessous qui fait foi.') : null,
    h('p.goal', `Objectif : ${Math.ceil(pass * total - 1e-9)} bonnes réponses sur ${total}.`),
    h('button.btn.primary.wide.go', { onclick: start }, 'Commencer'),
    level.cells.map(([cat, rows]) => h('div', h('h3', SECTION_TITLES[cat]), chartTable(cat, state.rules, { rows }))),
    legend(state.rules)));
  root.append(header(`Niveau ${i + 1} · ${level.title}`, '#/strategy'), body);
  visit(id);
  body.querySelector('.go').focus({ preventScroll: true });
  return () => stop?.();
}

export function practice(root, mistakesOnly) {
  const cells = allCells();
  root.append(header(mistakesOnly ? 'Mes erreurs' : 'Entraînement libre', '#/strategy'));
  if (!mistakesOnly) {
    const draw = picker(cells);
    return runQuiz(root, { next: () => strategyQuestion(draw()), backHref: '#/strategy' });
  }
  const weak = () => cells.filter((c) => state.cells[c.id]?.w > 0);
  if (!weak().length) {
    root.append(h('div.panel', h('p', 'Aucune erreur à revoir. Les cases que tu rates apparaissent ici, jusqu’à ce que tu les réussisses.'),
      h('a.btn.primary', { href: '#/strategy' }, 'Retour aux niveaux')));
    return undefined;
  }
  let last;
  return runQuiz(root, { backHref: '#/strategy', next: () => {
    let pool = weak();
    if (!pool.length) pool = cells;
    last = pick(pool.length > 1 ? pool.filter((x) => x !== last) : pool);
    return strategyQuestion(last);
  } });
}

export function chartScreen(root) {
  root.append(header('Le tableau', '#/strategy'),
    h('p.rules', `${rulesText(state.rules)}. `, h('a', { href: '#/settings' }, 'Modifier')),
    legend(state.rules),
    ...Object.keys(SECTION_TITLES).map((cat) => h('section.panel', h('h2', SECTION_TITLES[cat]), chartTable(cat, state.rules))),
    h('p.rules', 'Colonnes : carte visible du croupier. Lignes : ta main. Ne prends jamais l’assurance (sauf si tu comptes les cartes).'));
}

export function fillScreen(root) {
  const rules = state.rules;
  const surrender = rules.surrender && rules.hole === 'US';
  const body = h('div');
  let cat = 'hard', brush = 'H', painting = false;
  const grids = { hard: {}, soft: {}, pair: {} }; // la saisie survit au changement d'onglet
  const peeked = new Set(); // grilles dont une correction a déjà été vue
  let filled = grids.hard;
  const palette = () => ['H', 'S', 'D', 'Ds', ...(cat === 'pair' ? ['P'] : []),
    ...(surrender ? ['Rh', ...(rules.dealer === 'H17' ? ['Rs', ...(cat === 'pair' ? ['Rp'] : [])] : [])] : [])];

  function render() {
    const tds = new Map();
    const checked = new Set(); // cases déjà vérifiées pendant cet essai
    let done = false;
    const paint = (td, id) => {
      if (done) return;
      filled[id] = brush;
      td.className = CODES[brush].cls;
      td.textContent = CODES[brush].text;
    };
    const table = chartTable(cat, rules, { cell: (c, row, up) => {
      const id = `${row}:${up}`;
      const td = h('td.empty', { role: 'button', tabindex: 0, 'aria-label': `${rowLabel(c, row)} contre ${upText(up)}` });
      tds.set(id, { td, row, up });
      // « click » couvre doigt, souris et clavier sans gêner le défilement.
      td.addEventListener('click', () => paint(td, id));
      td.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { e.preventDefault(); painting = true; paint(td, id); } });
      td.addEventListener('pointerenter', () => { if (painting) paint(td, id); });
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); paint(td, id); } });
      return td;
    } });
    table.classList.add('fill');
    const out = h('div.feedback', { 'aria-live': 'polite' });
    const checkBtn = h('button.btn.primary.wide', { onclick: () => {
      const count = Object.keys(filled).length;
      const missing = tds.size - count;
      if (!count) { out.className = 'feedback bad'; out.textContent = 'Remplis au moins une case (une ligne suffit pour vérifier).'; return; }
      let wrong = 0, fresh = 0;
      for (const [id, { td, row, up }] of tds) {
        if (!filled[id]) continue;
        const want = strategyCode(cat, row, up, rules);
        const ok = filled[id] === want;
        if (!checked.has(id)) {
          checked.add(id);
          fresh++;
          recordCell(cellId(cat, row, up), ok);
        }
        if (!ok) {
          wrong++;
          td.className = `${CODES[want].cls} ko`;
          td.replaceChildren(h('s', CODES[filled[id]].text), CODES[want].text);
        }
      }
      const complete = !missing && !wrong && !peeked.has(cat);
      const bonus = complete && rewardOnce(`fill:${cat}:${JSON.stringify(rules)}`, 100);
      if (wrong) peeked.add(cat);
      if (fresh) addAnswer(!wrong);
      // Une vérification partielle sans erreur laisse continuer ; sinon la grille est figée.
      done = !missing || wrong > 0;
      out.className = `feedback ${wrong ? 'bad' : 'good'}`;
      out.textContent = `${count - wrong} / ${count} justes${missing ? ` (${missing} case${missing > 1 ? 's' : ''} vide${missing > 1 ? 's' : ''})` : ''}.`
        + (wrong ? ' Les cases entourées sont corrigées (barré : ta réponse).' : '')
        + (bonus ? ' 🏆 Grille complète sans faute du premier coup : +100 XP.' : '');
      checkBtn.disabled = done;
      out.scrollIntoView({ block: 'nearest' });
    } }, 'Vérifier');
    if (!palette().includes(brush)) brush = 'H';
    const brushes = h('div.brushes', palette().map((k) => h(`button.brush.${CODES[k].cls}${k === brush ? '.on' : ''}`,
      { title: CODES[k].label, 'aria-pressed': String(k === brush), onclick: (e) => {
        brush = k;
        for (const b of brushes.children) {
          b.classList.toggle('on', b === e.currentTarget);
          b.setAttribute('aria-pressed', String(b === e.currentTarget));
        }
      } }, h('b', CODES[k].text), h('small', CODES[k].label))));
    for (const [id, { td }] of tds) {
      const code = CODES[filled[id]];
      if (code) { td.className = code.cls; td.textContent = code.text; }
    }
    body.replaceChildren(
      h('div.tabs', Object.entries({ hard: 'Dures', soft: 'Souples', pair: 'Paires' }).map(([k, label]) =>
        h(`button.btn${k === cat ? '.on' : ''}`, { onclick: () => { cat = k; filled = grids[k]; render(); } }, label))),
      h('p.rules', 'Choisis une action en bas, puis touche les cases.', h('span.mouse', ' À la souris, tu peux glisser.')),
      table, checkBtn, out,
      h('button.btn.wide', { onclick: () => { filled = grids[cat] = {}; render(); } }, 'Effacer'),
      brushes);
  }
  const release = () => { painting = false; };
  document.addEventListener('pointerup', release);
  const unbind = keys((k) => {
    const b = body.querySelectorAll('.brush')[Number(k) - 1];
    return b ? () => b.click() : null;
  });
  render();
  root.append(header('Remplir le tableau', '#/strategy'), body);
  return () => { document.removeEventListener('pointerup', release); unbind(); };
}
