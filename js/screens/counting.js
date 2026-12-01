import { makeShoe, hiLo, countOf, trueCount, betUnits, EDGE_BY_TC, DEVIATIONS, INSURANCE_INDEX, RANKS, SUITS, deviationValid, deviationsApply } from '../engine.js';
import { COUNT_LEVELS, levelById } from '../levels.js';
import { state, isUnlocked, addAnswer, finishLevel, visit } from '../store.js';
import { h, header, cardEl, cardsEl, stepper, signed, fr, rankText, keys, ACTIONS } from '../ui.js';
import { runQuiz, resultPanel } from '../quiz.js';
import { levelList } from './home.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const randomCard = () => ({ r: pick(RANKS), s: pick(SUITS) });
const valueText = (c) => `${rankText(c.r)} → ${signed(hiLo(c.r))}`;
const numberChoices = (values) => values.map((v, i) => ({ label: signed(v), value: v, key: String(i + 1) }));

/** Choix consécutifs contenant la bonne réponse, sans la placer toujours au milieu. */
function around(answer, n = 5) {
  // La réponse + 1 est toujours proposée : c'est le piège de l'arrondi vers le haut.
  const start = answer - int(0, n - 2);
  return Array.from({ length: n }, (_, i) => start + i);
}

// Chaque fabrique renvoie une fonction « question suivante » pour le moteur de quiz.
const makers = {
  value() {
    let last;
    return () => {
      let c = randomCard();
      while (c.r === last) c = randomCard();
      last = c.r;
      return { view: h('div.felt', cardEl(c)), choices: numberChoices([-1, 0, 1]), answer: hiLo(c.r),
        explain: () => `${valueText(c)}. Rappel : 2 à 6 = +1, 7 à 9 = 0, 10 et As = −1.` };
    };
  },
  pair() {
    return () => {
      const cards = [randomCard(), randomCard()];
      return { view: h('div.felt', cardsEl(cards)), choices: numberChoices([-2, -1, 0, 1, 2]), cols: 5,
        answer: countOf(cards), explain: () => `${cards.map(valueText).join('  ·  ')}  ⇒  total ${signed(countOf(cards))}` };
    };
  },
  decks() {
    let last;
    return () => {
      let gone = int(1, 10) / 2;
      while (gone === last) gone = int(1, 10) / 2;
      last = gone;
      const left = 6 - gone;
      const values = [-1, -0.5, 0, 0.5, 1].map((d) => left + d).filter((v) => v >= 0.5 && v <= 5.5);
      return {
        view: h('div.felt', h('div.tray-wrap',
          h('div.tray', { role: 'img', 'aria-label': 'bac de défausse' }, h('div.stack', { style: `height:${(gone / 6) * 100}%` })),
          h('div.ruler', [6, 5, 4, 3, 2, 1, 0].map((n) => h('span', `${n}`)))),
        h('p', 'Défausse d’un sabot de 6 jeux. Combien de paquets reste-t-il à jouer ?')),
        choices: values.map((v, i) => ({ label: fr(v), value: v, key: String(i + 1) })), cols: values.length,
        answer: left, explain: () => `Environ ${fr(gone)} paquet(s) défaussé(s), donc 6 − ${fr(gone)} = ${fr(left)} restant(s).`,
      };
    };
  },
  true() {
    return () => {
      const left = pick([1, 1.5, 2, 2, 2.5, 3, 3, 4, 5]);
      let rc = Math.round(int(-4, 7) * left + int(-1, 1));
      if (rc === 0) rc = Math.ceil(left * 2);
      const answer = trueCount(rc, left);
      return {
        view: h('div.felt.stats', h('div', h('small', 'Compte courant'), h('b', signed(rc))), h('div', h('small', 'Paquets restants'), h('b', fr(left)))),
        choices: numberChoices(around(answer)), cols: 5, answer,
        explain: () => {
          const raw = Math.round((rc / left) * 100) / 100;
          return `${signed(rc)} ÷ ${fr(left)} = ${raw < 0 ? '−' : '+'}${fr(Math.abs(raw))} → arrondi vers le bas : ${signed(answer)}`;
        },
      };
    };
  },
  bet() {
    return () => {
      const tc = int(-3, 8);
      return {
        view: h('div.felt.stats', h('div', h('small', 'Compte vrai'), h('b', signed(tc)))),
        choices: [1, 2, 4, 6, 8].map((u, i) => ({ label: `${u} u.`, value: u, key: String(i + 1) })), cols: 5, answer: betUnits(tc),
        explain: () => `Échelle : ≤+1 → 1 · +2 → 2 · +3 → 4 · +4 → 6 · ≥+5 → 8. Ici ${signed(tc)} → ${betUnits(tc)} unité(s).`,
      };
    };
  },
  deviation() {
    let last;
    return () => {
      if (Math.random() < 0.15) {
        const tc = int(0, 6);
        return {
          view: h('div.felt', h('div.seat', h('small', 'Croupier'), cardsEl([{ r: 'A', s: '♠' }])), h('p.tc', `Compte vrai : ${signed(tc)}`), h('p', 'Tu prends l’assurance ?')),
          choices: [{ label: 'Oui', value: 'oui', key: 'o' }, { label: 'Non', value: 'non', key: 'n' }], cols: 2,
          answer: tc >= INSURANCE_INDEX ? 'oui' : 'non',
          explain: () => `Assurance : seulement à partir d’un compte vrai de +${INSURANCE_INDEX}.`,
        };
      }
      // Les indices les plus rentables (début de liste) reviennent le plus souvent.
      const list = deviationList();
      let d = list[Math.floor(Math.random() ** 1.5 * list.length)];
      while (d === last) d = pick(list);
      last = d;
      const tc = d.index + int(-3, 2);
      return {
        view: h('div.felt',
          h('div.seat', h('small', 'Croupier'), cardsEl([{ r: d.up, s: '♦' }])),
          h('div.seat', cardsEl(d.cards.map((r, i) => ({ r, s: i ? '♣' : '♠' }))), h('small', 'Toi')),
          h('p.tc', `Compte vrai : ${signed(tc)}`)),
        choices: ['H', 'S', 'D', 'P'].map((a) => ({ label: ACTIONS[a].label, value: a, key: ACTIONS[a].key, disabled: a === 'P' && d.cards[0] !== d.cards[1] })), cols: 2,
        answer: tc >= d.index ? d.at : d.below,
        explain: () => `${d.name} : ${ACTIONS[d.at].label.toLowerCase()} à partir de ${signed(d.index)}, sinon ${ACTIONS[d.below].label.toLowerCase()}.`,
      };
    };
  },
};

/** Indices valables pour les règles choisies (liste S17 complète si le croupier tire sur 17 souple). */
function deviationList() {
  return deviationsApply(state.rules) ? DEVIATIONS.filter((d) => deviationValid(d, state.rules)) : DEVIATIONS;
}

/** Défilement de cartes puis saisie du compte courant. */
function runStream(root, { cards, ms, group, rounds = 3, levelId, retry, nextHref, autostart }) {
  const box = h('div.quiz');
  root.append(box);
  let round = 0, wins = 0, timer, unbind;
  const clear = () => { clearTimeout(timer); unbind?.(); unbind = null; };

  function ready() {
    clear();
    const go = h('button.btn.primary.wide', { onclick: play }, round && rounds > 1 ? 'Manche suivante' : 'Lancer');
    box.replaceChildren(h('div.panel',
      h('p', `${rounds > 1 ? `Manche ${round + 1} / ${rounds} · ` : ''}${cards} cartes, ${group} à la fois, ${fr(ms / 1000)} s par affichage.`),
      h('p', 'Pars de 0 et garde le compte en tête.'), go));
    go.focus({ preventScroll: true });
  }

  function play() {
    clear();
    const sequence = makeShoe(Math.ceil(cards / 52)).slice(0, cards);
    let at = 0;
    const progress = h('div.quiz-status');
    const stage = h('div.felt.stream', h('b.countdown', 'Prêt ?'));
    box.replaceChildren(progress, stage, h('button.btn', { onclick: ready }, 'Interrompre'));
    const step = () => {
      if (at >= sequence.length) return ask(sequence);
      const shown = sequence.slice(at, at + group);
      at += shown.length;
      progress.textContent = `${at} / ${sequence.length} cartes`;
      // Léger vide entre deux affichages pour distinguer deux cartes identiques.
      stage.replaceChildren();
      timer = setTimeout(() => { stage.replaceChildren(cardsEl(shown)); timer = setTimeout(step, ms - 80); }, 80);
    };
    timer = setTimeout(step, 900);
  }

  function ask(sequence) {
    clear();
    const input = stepper(0);
    const validate = () => reveal(sequence, input.value);
    const ok = h('button.btn.primary.wide', { onclick: validate }, 'Valider');
    box.replaceChildren(h('div.panel', h('h2', 'Quel est le compte courant ?'), input.el, ok));
    unbind = keys((k) => (k === 'ArrowUp' || k === '+' ? () => input.add(1) : k === 'ArrowDown' || k === '-' ? () => input.add(-1) : k === 'Enter' ? validate : null));
  }

  function reveal(sequence, answer) {
    clear();
    const truth = countOf(sequence);
    const ok = answer === truth;
    addAnswer(ok);
    if (ok) wins++;
    round++;
    let acc = 0;
    const detail = h('details', h('summary', 'Revoir les cartes et le compte'),
      h('div.replay', sequence.map((c) => { acc += hiLo(c.r); return h('div', cardEl(c, { small: true }), h('small', signed(acc))); })));
    const done = round >= rounds;
    const next = h('button.btn.primary.wide', { onclick: done ? (rounds > 1 || levelId ? end : retry) : ready },
      done ? (rounds > 1 || levelId ? 'Voir le résultat' : 'Rejouer') : 'Continuer');
    box.replaceChildren(h('div.panel',
      h(`div.feedback.${ok ? 'good' : 'bad'}`, ok ? `✓ Exact : ${signed(truth)}` : `✗ Le compte était ${signed(truth)} (ta réponse : ${signed(answer)})`),
      next, detail));
    next.focus({ preventScroll: true });
  }

  function end() {
    const got = wins === rounds ? 3 : wins === rounds - 1 ? 1 : 0;
    if (levelId) finishLevel(levelId, wins / rounds, got);
    box.replaceChildren(resultPanel({
      title: got ? 'Niveau réussi !' : 'Pas encore…',
      lines: [`${wins} / ${rounds} comptes exacts`, got === 0 ? 'Il faut au moins 2 comptes exacts sur 3.' : got < 3 ? '★★★ : les 3 comptes exacts.' : null],
      got, retry, nextHref: got ? nextHref : null, backHref: '#/counting',
    }));
  }
  if (autostart) play();
  else ready();
  return clear;
}

export function countingHome(root) {
  root.append(header('Comptage des cartes', '#/blackjack'),
    h('div.tiles',
      h('a.tile', { href: '#/countdown' }, h('b', '⏱️ Défi du paquet'), h('small', 'Trouve la carte cachée')),
      h('a.tile', { href: '#/speed' }, h('b', '⚡ Vitesse libre'), h('small', 'Réglages au choix'))),
    levelList(COUNT_LEVELS, '#/counting/'),
    h('p.rules', 'Compter les cartes de tête est autorisé en soi, mais un casino peut refuser de te laisser jouer. Tout appareil d’aide est interdit.'));
}

/** Barres : ce que rapporte une mise selon le compte vrai (vert : avantage au joueur, rouge : à la banque). */
export function edgeChart() {
  const max = Math.max(...EDGE_BY_TC.map((d) => Math.abs(d.ev)));
  const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fr(Math.abs(v * 100).toFixed(1))} %`;
  const label = (tc) => (tc <= -4 ? '≤−4' : tc >= 6 ? '≥+6' : signed(tc));
  return h('figure.edge-chart',
    h('figcaption', 'Ce que rapporte une mise selon le compte vrai'),
    h('div.edge-bars', { role: 'img', 'aria-label': EDGE_BY_TC.map((d) => `compte ${label(d.tc)} : ${pct(d.ev)}`).join(', ') },
      EDGE_BY_TC.map((d) => h('div.edge-col', { title: `Compte ${label(d.tc)} : ${pct(d.ev)} par mise, ${fr((d.win * 100).toFixed(1))} % de mains gagnées` },
        h('div.edge-plot', h(`div.edge-bar.${d.ev >= 0 ? 'up' : 'down'}`, { style: `height:${Math.max(4, (Math.abs(d.ev) / max) * 50)}%` })),
        h('span', label(d.tc))))),
    h('p.hint', `Mains gagnées : ${fr((EDGE_BY_TC[0].win * 100).toFixed(1))} % à −4, ${fr((EDGE_BY_TC.at(-1).win * 100).toFixed(1))} % à +6. `
      + 'Le compte change peu tes chances de gagner une main, mais beaucoup ce que rapporte ta mise.'));
}

export function countingLevel(root, id) {
  const level = levelById(id);
  if (!level || !isUnlocked(id)) { location.hash = '#/counting'; return undefined; }
  const i = COUNT_LEVELS.indexOf(level);
  const nextHref = COUNT_LEVELS[i + 1] ? `#/counting/${COUNT_LEVELS[i + 1].id}` : null;
  const body = h('div');
  let stop;
  const start = () => {
    stop?.();
    body.replaceChildren();
    if (level.type === 'stream') stop = runStream(body, { ...level, levelId: id, retry: start, nextHref });
    else {
      const fastMs = { value: 1500, pair: 2200, decks: 4000, true: 6000, bet: 2500, deviation: 5000 }[level.type];
      stop = runQuiz(body, { next: makers[level.type](), total: level.questions, fastMs, levelId: id, retry: start, nextHref, backHref: '#/counting' });
    }
  };
  const goal = level.type === 'stream' ? 'Objectif : 2 comptes exacts sur 3.' : `Objectif : ${Math.ceil(level.questions * 0.9 - 1e-9)} bonnes réponses sur ${level.questions}.`;
  body.append(h('div.panel.lesson', h('h2', level.desc), h('ul', level.tip.map((t) => h('li', { html: t }))),
    level.type === 'bet' ? edgeChart() : null,
    h('p.goal', goal), h('button.btn.primary.wide.go', { onclick: start }, 'Commencer'),
    level.type === 'deviation' ? h('details', h('summary', 'Voir tous les indices'),
      h('ul', h('li', `Assurance : oui dès +${INSURANCE_INDEX}`), deviationList().map((d) => h('li', `${d.name} : ${ACTIONS[d.at].label.toLowerCase()} dès ${signed(d.index)}, sinon ${ACTIONS[d.below].label.toLowerCase()}`)))) : null));
  root.append(header(`Niveau ${i + 1} · ${level.title}`, '#/counting'), body);
  visit(id);
  body.querySelector('.go').focus({ preventScroll: true });
  return () => stop?.();
}

export function speedScreen(root) {
  const body = h('div');
  let stop;
  const cfg = { cards: 20, ms: 1000, group: 1 };
  const select = (label, key, options) => h('label.field', label,
    h('select', { onchange: (e) => { cfg[key] = Number(e.target.value); } },
      options.map(([v, t]) => h('option', { value: v, selected: v === cfg[key] }, t))));
  const run = (autostart) => {
    stop?.();
    body.replaceChildren();
    stop = runStream(body, { ...cfg, rounds: 1, autostart, retry: () => run(true) });
    body.append(h('button.btn.wide', { onclick: setup }, 'Changer les réglages'));
  };
  const setup = () => {
    stop?.();
    body.replaceChildren(h('div.panel',
      select('Nombre de cartes', 'cards', [10, 20, 30, 52, 104].map((n) => [n, `${n}`])),
      select('Durée d’affichage', 'ms', [2000, 1500, 1000, 700, 500, 350].map((n) => [n, `${fr(n / 1000)} s`])),
      select('Cartes à la fois', 'group', [1, 2, 3, 4].map((n) => [n, `${n}`])),
      h('button.btn.primary.wide', { onclick: () => run(true) }, 'C’est parti')));
  };
  setup();
  root.append(header('Vitesse libre', '#/counting'), body);
  return () => stop?.();
}

export function countdownScreen(root) {
  const body = h('div');
  let unbind, tick;
  const clear = () => { unbind?.(); unbind = null; clearInterval(tick); };
  function intro() {
    clear();
    body.replaceChildren(h('div.panel',
      h('p', 'Un paquet de 52 cartes est mélangé et une carte est mise de côté. Fais défiler les 51 autres à ton rythme, puis dis si la carte cachée vaut +1, 0 ou −1.'),
      h('p', 'Un paquet complet fait toujours 0. Un bon compteur finit ce défi en moins de 30 secondes.'),
      h('button.btn.primary.wide', { onclick: play }, 'Commencer')));
  }
  function play() {
    clear();
    let group = 1;
    const deck = makeShoe(1);
    const hidden = deck.pop();
    let at = 0;
    const started = performance.now();
    const time = h('span', '0 s'), progress = h('span');
    const stage = h('button.felt.stream.tap', { 'aria-label': 'Carte suivante' });
    const next = () => {
      if (at >= deck.length) return ask(hidden, (performance.now() - started) / 1000);
      const shown = deck.slice(at, at + group);
      at += shown.length;
      progress.textContent = `${at} / 51`;
      stage.replaceChildren(cardsEl(shown), h('small', at >= deck.length ? 'Touche pour répondre' : 'Touche pour continuer'));
    };
    stage.addEventListener('click', next);
    const groups = h('div.tabs', [1, 2, 3].map((n) => h(`button.btn${n === 1 ? '.on' : ''}`, { onclick: (e) => {
      group = n;
      for (const b of groups.children) b.classList.toggle('on', b === e.currentTarget);
      e.currentTarget.blur();
    } }, `${n} carte${n > 1 ? 's' : ''}`)));
    body.replaceChildren(h('div.quiz', h('div.quiz-status', progress, time), stage, groups));
    unbind = keys((k) => (k === ' ' || k === 'ArrowRight' || k === 'Enter' ? next : null));
    tick = setInterval(() => { time.textContent = `${Math.floor((performance.now() - started) / 1000)} s`; }, 250);
    next();
  }
  function ask(hidden, time) {
    clear();
    const answer = (v) => {
      clear();
      const ok = v === hiLo(hidden.r);
      addAnswer(ok);
      body.replaceChildren(h('div.panel.result', h(`div.feedback.${ok ? 'good' : 'bad'}`, ok ? '✓ Bravo !' : '✗ Raté'),
        h('p', `La carte cachée valait ${signed(hiLo(hidden.r))} :`), cardEl(hidden),
        h('p', `Temps : ${fr(time.toFixed(1))} s`),
        h('div.row', h('button.btn.primary', { onclick: play }, 'Rejouer'), h('a.btn', { href: '#/counting' }, 'Retour'))));
    };
    body.replaceChildren(h('div.panel', h('h2', 'Que vaut la carte cachée ?'),
      h('div.choices', { style: '--cols:3' }, [-1, 0, 1].map((v, i) => h('button.btn.choice', { onclick: () => answer(v) }, signed(v), h('kbd', String(i + 1)))))));
    unbind = keys((k) => (['1', '2', '3'].includes(k) ? () => answer(Number(k) - 2) : null));
  }
  intro();
  root.append(header('Défi du paquet', '#/counting'), body);
  return clear;
}
