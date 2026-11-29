// Menus, leçons, tableaux et lexique du poker.
import { CATEGORIES } from '../poker-hand.js';
import { GRID_RANKS, gridClass, combos, OPEN, POSITIONS, THREE_BET, CALL, BB_CALL, facingRaise, percent } from '../poker-strategy.js';
import * as Q from '../poker-quiz.js';
import { POKER_LEVELS, levelById } from '../levels.js';
import { isUnlocked, visit } from '../store.js';
import { h, header, cardEl, keys } from '../ui.js';
import { runQuiz } from '../quiz.js';
import { levelList } from './home.js';

const ACTION = { raise: 'Relancer', call: 'Suivre', fold: 'Passer' };
const row = (cards, opts) => h('div.cards.four', cards.map((c) => cardEl(c, opts)));
const labelled = (label, content) => h('div.seat', h('small', label), content);

const HAND_EXAMPLES = [
  ['Quinte flush', '9♥ 10♥ J♥ Q♥ K♥', '5 cartes qui se suivent, même couleur'],
  ['Carré', '8♠ 8♥ 8♦ 8♣ K♠', '4 cartes de même hauteur'],
  ['Full', 'Q♠ Q♥ Q♦ 4♣ 4♠', 'un brelan et une paire'],
  ['Couleur', 'A♦ J♦ 8♦ 5♦ 2♦', '5 cartes de même couleur'],
  ['Quinte', '5♠ 6♥ 7♦ 8♣ 9♠', '5 cartes qui se suivent'],
  ['Brelan', '7♠ 7♥ 7♦ K♣ 2♠', '3 cartes de même hauteur'],
  ['Double paire', 'J♠ J♥ 5♦ 5♣ A♠', 'deux paires'],
  ['Paire', '10♠ 10♥ A♦ 8♣ 3♠', '2 cartes de même hauteur'],
  ['Carte haute', 'A♠ J♥ 8♦ 5♣ 2♠', 'rien de tout ça : la plus haute carte compte'],
];
const parse = (text) => text.split(' ').map((t) => ({ r: t.slice(0, -1), s: t.slice(-1) }));
const handsList = () => h('ol.ranking', HAND_EXAMPLES.map(([name, example, desc]) =>
  h('li', h('div', h('b', name), h('small', desc)), row(parse(example), { small: true }))));

/** Grille 13 × 13. `decide(main)` renvoie 'raise', 'call' ou 'fold'. */
export function handGrid(decide, highlight) {
  return h('table.hgrid', h('tbody', GRID_RANKS.map((_, r) => h('tr', GRID_RANKS.map((__, c) => {
    const cls = gridClass(r, c);
    return h(`td.g-${decide(cls)}${highlight === cls ? '.hl' : ''}`, cls);
  })))));
}
const share = (set) => percent([...set].reduce((n, x) => n + combos(x), 0) / 1326);
const gridLegend = (items) => h('ul.legend', items.map(([cls, text]) => h('li', h(`span.sw.g-${cls}`), text)));
const openDecide = (pos) => (cls) => (OPEN[pos].has(cls) ? 'raise' : 'fold');

const choices = (list) => list.map(([value, label, key]) => ({ value, label, key }));
const felt = (...kids) => h('div.felt', ...kids);

// Une fabrique par type de niveau : renvoie la fonction « question suivante » du quiz.
const makers = {
  duel: () => () => {
    const q = Q.duel();
    return {
      view: felt(labelled('Tableau', row(q.board, { small: true })),
        h('div.versus', labelled('Main A', row(q.a)), labelled('Main B', row(q.b)))),
      choices: choices([['A', 'A gagne', '1'], ['=', 'Égalité', '2'], ['B', 'B gagne', '3']]),
      answer: q.answer,
      explain: () => `A : ${q.names[0]}. B : ${q.names[1]}.`,
    };
  },
  best: () => () => {
    const q = Q.bestFive();
    return {
      view: felt(labelled('Tableau', row(q.board, { small: true })), labelled('Tes cartes', row(q.hole))),
      choices: q.options.map((cat, i) => ({ value: cat, label: CATEGORIES[cat], key: String(i + 1) })), cols: 2,
      answer: q.answer,
      explain: () => `Ta meilleure main : ${q.name}.`,
    };
  },
  open: (level) => {
    let last;
    return () => {
      const position = level.positions[Math.floor(Math.random() * level.positions.length)];
      const q = Q.openQuestion(position, Math.random, last);
      last = q.cls;
      return {
        view: felt(h('p.tc', `Tu es : ${POSITIONS[position].name}`), row(q.cards), h('small', 'Personne n’a misé avant toi.')),
        choices: choices([['raise', 'Relancer', 'r'], ['fold', 'Passer', 'p']]), cols: 2,
        answer: q.answer,
        explain: () => h('div', h('p', `${q.cls} en ${position} : ${ACTION[q.answer].toLowerCase()}.`), handGrid(openDecide(position), q.cls)),
      };
    };
  },
  facing: () => {
    let last;
    return () => {
      const q = Q.facingQuestion(Math.random, last);
      last = q.cls;
      return {
        view: felt(h('p.tc', q.inBB ? 'Tu es en grosse blinde' : 'Tu parles après la relance'), row(q.cards), h('small', 'Un joueur a relancé à 3 blindes.')),
        choices: choices([['raise', 'Sur-relancer', 'r'], ['call', 'Suivre', 's'], ['fold', 'Passer', 'p']]),
        answer: q.answer,
        explain: () => h('div', h('p', `${q.cls} : ${q.answer === 'raise' ? 'sur-relancer' : ACTION[q.answer].toLowerCase()}.`), handGrid((x) => facingRaise(x, q.inBB), q.cls)),
      };
    };
  },
  outs: () => () => {
    const q = Q.outsQuestion();
    const options = [...new Set([q.answer, 2, 4, 8, 9, 12, 15])].sort((a, b) => a - b);
    const near = options.filter((v) => v !== q.answer).sort((a, b) => Math.abs(a - q.answer) - Math.abs(b - q.answer)).slice(0, 3);
    return {
      view: felt(labelled('Flop', row(q.board)), labelled('Tes cartes', row(q.hole)), h('p.tc', `Combien de cartes te donnent ${q.goal} au tournant ?`)),
      choices: [q.answer, ...near].sort((a, b) => a - b).map((v, i) => ({ value: v, label: String(v), key: String(i + 1) })), cols: 4,
      answer: q.answer,
      explain: () => h('div', h('p', `${q.answer} outs :`), h('div.cards.four', q.outs.map((c) => cardEl(c, { small: true })))),
    };
  },
  rule: () => () => {
    const q = Q.ruleQuestion();
    return {
      view: felt(h('p.tc', `${q.outs} outs ${q.flop ? 'au flop (2 cartes à venir)' : 'au tournant (1 carte à venir)'}`), h('p', 'Chances approximatives de toucher ?')),
      choices: q.options.map((v, i) => ({ value: v, label: `${v} %`, key: String(i + 1) })), cols: q.options.length,
      answer: q.answer,
      explain: () => `Règle des 2 et 4 : ${q.outs} × ${q.flop ? 4 : 2} = ${q.answer} %. Valeur exacte : ${percent(q.exact)}.`,
    };
  },
  odds: () => () => {
    const q = Q.oddsQuestion();
    return {
      view: felt(h('div.versus', labelled('Pot avant la mise', h('b.money', String(q.pot))), labelled('Mise adverse', h('b.money', String(q.bet)))), h('p.tc', 'Quelle part de victoires faut-il pour suivre ?')),
      choices: q.options.map((v, i) => ({ value: v, label: `${v} %`, key: String(i + 1) })), cols: q.options.length,
      answer: q.answer,
      explain: () => `Tu paies ${q.bet} pour jouer un pot final de ${q.pot} + ${q.bet} + ${q.bet} = ${q.pot + 2 * q.bet}. ${q.bet} ÷ ${q.pot + 2 * q.bet} = ${q.answer} %.`,
    };
  },
  call: () => () => {
    const q = Q.callQuestion();
    return {
      view: felt(h('p.tc', `Au tournant, tu as ${q.outs} outs`), h('div.versus', labelled('Pot avant la mise', h('b.money', String(q.pot))), labelled('Mise adverse', h('b.money', String(q.bet)))), h('small', 'Aucune mise après la rivière à prévoir.')),
      choices: choices([['call', 'Suivre', 's'], ['fold', 'Passer', 'p']]), cols: 2,
      answer: q.answer,
      explain: () => `Chances : ${q.outs} sur 46, soit ${percent(q.chance)}. Il faut ${percent(q.need)}. ${q.answer === 'call' ? 'Suivre rapporte.' : 'Suivre coûte plus que ça ne rapporte.'}`,
    };
  },
};

export function pokerHome(root) {
  const tile = (href, title, sub) => h('a.tile', { href }, h('b', title), h('small', sub));
  root.append(header('Poker Texas Hold’em'),
    h('a.btn.primary.wide.play', { href: '#/poker/table' }, '♣ Jouer : cash game à 6', h('small', 'Contre l’ordinateur, avec un coach')),
    h('div.tiles',
      tile('#/poker/hands', '🏆 Les mains', 'Du plus fort au plus faible'),
      tile('#/poker/chart', '📋 Mains de départ', 'Les tableaux par position'),
      tile('#/poker/rules', '📖 Règles et lexique', 'Comprendre le jeu'),
      tile('#/stats', '📈 Mes progrès', 'Précision')),
    levelList(POKER_LEVELS, '#/poker/'),
    h('p.rules', 'Les parties en ligne avec des amis ne sont pas encore disponibles.'));
}

export function pokerLevel(root, id) {
  const level = levelById(id);
  if (!level || !isUnlocked(id)) { location.hash = '#/poker'; return undefined; }
  const i = POKER_LEVELS.indexOf(level);
  const total = level.questions || 15;
  const nextHref = POKER_LEVELS[i + 1] ? `#/poker/${POKER_LEVELS[i + 1].id}` : null;
  const body = h('div');
  let stop;
  const start = () => {
    stop?.();
    body.replaceChildren();
    stop = runQuiz(body, { next: makers[level.type](level), total, pass: 0.85, fastMs: level.fastMs || 6000, levelId: id, retry: start, nextHref, backHref: '#/poker' });
  };
  body.append(h('div.panel.lesson', h('h2', level.desc), h('ul', level.tip.map((t) => h('li', { html: t }))),
    h('p.goal', `Objectif : ${Math.ceil(total * 0.85 - 1e-9)} bonnes réponses sur ${total}.`),
    h('button.btn.primary.wide.go', { onclick: start }, 'Commencer'),
    level.type === 'duel' || level.type === 'best' ? handsList() : null,
    level.type === 'open' ? level.positions.map((p) => h('div', h('h3', `${POSITIONS[p].name} · environ ${share(OPEN[p])} des mains`), handGrid(openDecide(p)))) : null,
    level.type === 'facing' ? h('div', h('h3', 'Hors grosse blinde'), handGrid((x) => facingRaise(x, false)), h('h3', 'En grosse blinde'), handGrid((x) => facingRaise(x, true))) : null));
  root.append(header(`Niveau ${i + 1} · ${level.title}`, '#/poker'), body);
  visit(id);
  body.querySelector('.go').focus({ preventScroll: true });
  return () => stop?.();
}

export function pokerHands(root) {
  root.append(header('Les mains', '#/poker'), h('div.panel', h('p.rules', 'De la plus forte à la plus faible. On garde les 5 meilleures cartes parmi les 7.'), handsList()));
}

export function pokerChart(root) {
  const body = h('div');
  let tab = 'UTG';
  const render = () => {
    const facing = tab === 'vs';
    body.replaceChildren(
      h('div.tabs.wrap', [...Object.keys(POSITIONS), 'vs'].map((k) => h(`button.btn${k === tab ? '.on' : ''}`, { onclick: () => { tab = k; render(); } }, k === 'vs' ? 'Face à une relance' : k))),
      h('div.panel.gridpanel', facing
        ? [h('h2', 'Quelqu’un a déjà relancé'), h('h3', `Hors grosse blinde : sur-relance ${share(THREE_BET)}, suit ${share(CALL)}`), handGrid((x) => facingRaise(x, false)),
          h('h3', `En grosse blinde : suit ${share(BB_CALL)}`), handGrid((x) => facingRaise(x, true))]
        : [h('h2', POSITIONS[tab].name), h('p', `Personne n’a misé : relance ces mains (environ ${share(OPEN[tab])}).`), handGrid(openDecide(tab))]),
      gridLegend([['raise', 'Relancer'], ...(facing ? [['call', 'Suivre']] : []), ['fold', 'Passer']]),
      h('p.rules', 'En haut à droite de la diagonale : cartes de même couleur (s). En bas à gauche : couleurs différentes (o). T = 10.'),
      h('p.warn', 'Repère simplifié pour débuter en cash game à 6. Ce n’est pas la solution exacte d’un logiciel de calcul : les bons joueurs ajustent selon les adversaires.'));
  };
  render();
  root.append(header('Mains de départ', '#/poker'), body);
  return keys((k) => {
    const index = Number(k) - 1;
    const button = body.querySelectorAll('.tabs button')[index];
    return button ? () => button.click() : null;
  });
}

const GLOSSARY = [
  ['Blindes', 'Mises obligatoires avant de voir ses cartes : la petite (SB) puis la grosse (BB).'],
  ['Bouton (BTN)', 'Le « donneur ». Il parle en dernier après le flop : la meilleure position.'],
  ['UTG, HJ, CO', 'Les places avant le bouton : UTG parle en premier avant le flop, puis HJ, puis CO.'],
  ['Flop, tournant, rivière', 'Les 3 premières cartes communes, puis la 4e, puis la 5e.'],
  ['Parole (check)', 'Passer son tour sans miser, possible si personne n’a misé.'],
  ['Passer (fold)', 'Jeter ses cartes.'],
  ['Tapis (all-in)', 'Miser tous ses jetons.'],
  ['Outs', 'Cartes restantes qui améliorent ta main.'],
  ['Cote du pot', 'Rapport entre ce que tu dois payer et ce que tu peux gagner.'],
  ['Équité', 'Ta part de victoires si la main allait au bout.'],
  ['Recave', 'Racheter des jetons quand on n’en a plus.'],
];

export function pokerRules(root) {
  root.append(header('Règles et lexique', '#/poker'),
    h('div.panel', h('h2', 'Une main de Texas Hold’em'),
      h('ol',
        h('li', 'Les deux joueurs à gauche du bouton paient les blindes.'),
        h('li', 'Chacun reçoit 2 cartes cachées. Premier tour de mises.'),
        h('li', 'Flop : 3 cartes communes. Mises.'),
        h('li', 'Tournant : 1 carte. Mises. Rivière : 1 carte. Dernières mises.'),
        h('li', 'S’il reste plusieurs joueurs, chacun forme sa meilleure main de 5 cartes avec ses 2 cartes et les 5 communes.')),
      h('p', 'À chaque tour, tu peux passer, faire parole ou suivre, ou bien miser et relancer. En « No-Limit », tu peux miser tous tes jetons à tout moment.'),
      h('a.btn.wide', { href: '#/poker/hands' }, 'Voir le classement des mains')),
    h('div.panel', h('h2', 'Lexique'), h('dl', GLOSSARY.map(([t, d]) => [h('dt', t), h('dd', d)]))),
    h('div.panel', h('h2', 'Avant de jouer pour de vrai'),
      h('p', 'Le poker se joue contre d’autres joueurs et la salle prélève une commission. La chance pèse lourd sur le court terme et beaucoup de joueurs perdent de l’argent. Ici, les jetons sont fictifs.'),
      h('p.rules', 'Jeux d’argent interdits aux mineurs. Joueurs Info Service : 09 74 75 13 13.')));
}

