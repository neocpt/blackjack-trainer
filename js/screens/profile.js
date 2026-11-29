import { ROWS, cellId } from '../engine.js';
import { state, save, exportCode, importCode, reset, rank, currentStreak } from '../store.js';
import { h, header } from '../ui.js';
import { chartTable, rulesText, SECTION_TITLES } from '../chart.js';
import { VERSION, REPO } from '../version.js';

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');

export function statsScreen(root) {
  const t = state.table;
  const stat = (label, v) => h('div', h('small', label), h('b', v));
  const heat = (cat) => chartTable(cat, state.rules, { cell: (c, row, up) => {
    const s = state.cells[cellId(c, row, up)];
    const [cls, mark] = !s ? ['none', '·'] : s.w === 0 ? ['ok', '✓'] : s.w <= 2 ? ['mid', '!'] : ['ko2', '✗'];
    return h(`td.heat-${cls}`, mark);
  } });
  root.append(header('Mes progrès'),
    h('div.panel.grid',
      stat('Rang', rank().name), stat('XP', String(state.xp)), stat('Réponses', String(state.answers)),
      stat('Précision', pct(state.correct, state.answers)), stat('Série de jours', String(currentStreak())),
      stat('Mains à la table', String(t.hands)), stat('Décisions à la table', pct(t.good, t.decisions)), stat('Comptes justes', pct(t.countGood, t.countAsked))),
    h('p.rules', '✓ maîtrisée · ! à revoir · ✗ souvent ratée · point : jamais vue.'),
    ...Object.keys(ROWS).map((cat) => h('section.panel', h('h2', SECTION_TITLES[cat]), heat(cat))),
    h('a.btn.primary.wide', { href: '#/mistakes' }, 'Travailler mes erreurs'));
}

export function settingsScreen(root) {
  const rules = state.rules;
  const status = h('p.rules', { 'aria-live': 'polite' });
  const field = (label, key, options, parse = (v) => v) => h('label.field', label,
    h('select', { onchange: (e) => { rules[key] = parse(e.target.value); save(); status.textContent = `✓ Enregistré : ${rulesText(rules)}`; } },
      options.map(([v, t]) => h('option', { value: String(v), selected: String(rules[key]) === String(v) }, t))));
  const code = h('textarea', { rows: 3, placeholder: 'Colle ici un code de sauvegarde', 'aria-label': 'Code de sauvegarde' });
  const saveMsg = h('p.rules', { 'aria-live': 'polite' });
  const issue = `${REPO}/issues/new?title=${encodeURIComponent('Avis : ')}&body=${encodeURIComponent(`\n\n---\nVersion ${VERSION}`)}`;

  root.append(header('Réglages et aide'),
    h('section.panel', h('h2', 'Règles de la table'),
      h('p.rules', 'Choisis celles de ton casino : le tableau et les exercices s’adaptent.'),
      field('Le croupier a-t-il une carte cachée ?', 'hole', [['US', 'Oui (règle américaine)'], ['ENHC', 'Non (fréquent en France et en Europe)']]),
      field('Sur un 17 souple (As + 6), le croupier…', 'dealer', [['S17', 'reste (S17)'], ['H17', 'tire (H17)']]),
      field('Doubler après séparation', 'das', [[true, 'Autorisé'], [false, 'Interdit']], (v) => v === 'true'),
      field('Abandon (avec carte cachée seulement)', 'surrender', [[false, 'Interdit'], [true, 'Autorisé']], (v) => v === 'true'),
      field('Nombre de paquets dans le sabot', 'decks', [[4, '4'], [6, '6'], [8, '8']], Number),
      status),
    h('section.panel', h('h2', 'Comment jouer'),
      h('ul',
        h('li', h('a', { href: '#/rules' }, 'Les règles illustrées et le lexique')),
        h('li', 'But : battre le croupier sans dépasser 21. Les figures valent 10, l’As 1 ou 11.'),
        h('li', h('b', 'Tirer'), ' : une carte de plus. ', h('b', 'Rester'), ' : ne plus en prendre.'),
        h('li', h('b', 'Doubler'), ' : doubler la mise et recevoir une seule carte.'),
        h('li', h('b', 'Séparer'), ' : transformer une paire en deux mains.'),
        h('li', 'Le croupier tire jusqu’à 17 au moins.'),
        h('li', 'Ordre conseillé : le tableau d’abord, le comptage ensuite.'),
        h('li', 'Au clavier : T tirer, R rester, D doubler, S séparer, A abandonner ; O / N pour l’assurance ; 1 à 5 pour les réponses chiffrées. À la table : Espace distribue, ↑ ↓ changent la mise, C teste le compte.'),
        h('li', 'À la table, une donne interrompue par un rechargement de la page est perdue.'),
        h('li', 'Sur téléphone : menu du navigateur → « Ajouter à l’écran d’accueil » pour l’installer. Il marche ensuite hors ligne.'))),
    h('section.panel', h('h2', 'Progression'),
      h('label.check', h('input', { type: 'checkbox', checked: state.unlockAll, onchange: (e) => { state.unlockAll = e.target.checked; save(); } }), ' Débloquer tous les niveaux'),
      h('p.rules', 'Pour passer du téléphone au PC : exporte le code sur un appareil, importe-le sur l’autre.'),
      code,
      h('div.row',
        h('button.btn', { onclick: async () => {
          code.value = exportCode();
          code.select();
          try { await navigator.clipboard.writeText(code.value); saveMsg.textContent = '✓ Code copié.'; }
          catch { saveMsg.textContent = 'Copie le code ci-dessus.'; }
        } }, 'Exporter'),
        h('button.btn', { onclick: () => {
          try { importCode(code.value); saveMsg.textContent = '✓ Progression importée.'; }
          catch { saveMsg.textContent = '✗ Code invalide.'; }
        } }, 'Importer'),
        h('button.btn.danger', { onclick: () => {
          if (confirm('Effacer toute ta progression ?')) { reset(); location.hash = '#/'; }
        } }, 'Tout effacer')),
      saveMsg),
    h('section.panel', h('h2', 'Ton avis'),
      h('p', 'Un bug, une idée ? Envoie-le pour la prochaine version (compte GitHub nécessaire).'),
      h('a.btn.primary', { href: issue, target: '_blank', rel: 'noopener' }, '💬 Donner mon avis')),
    h('p.foot', `v${VERSION}. Le blackjack reste un jeu d’argent : compter donne au mieux un faible avantage et ne garantit aucun gain. Joueurs Info Service : 09 74 75 13 13.`));
}
