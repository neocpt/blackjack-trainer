import { ROWS, cellId } from '../engine.js';
import { state, save, exportCode, importCode, reset, rank, currentStreak } from '../store.js';
import { h, header } from '../ui.js';
import { chartTable, rulesText, SECTION_TITLES } from '../chart.js';
import { VERSION, REPO } from '../version.js';
import * as sync from '../sync.js';
import { THEMES, FELTS, applyTheme } from '../themes.js';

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
      stat('Poker : mains', String(state.poker.hands)), stat('Poker : décisions', pct(state.poker.good, state.poker.decisions)),
      stat('Mains à la table', String(t.hands)), stat('Décisions à la table', pct(t.good, t.decisions)), stat('Comptes justes', pct(t.countGood, t.countAsked))),
    h('p.rules', '✓ maîtrisée · ! à revoir · ✗ souvent ratée · point : jamais vue.'),
    ...Object.keys(ROWS).map((cat) => h('section.panel', h('h2', SECTION_TITLES[cat]), heat(cat))),
    h('a.btn.primary.wide', { href: '#/mistakes' }, 'Travailler mes erreurs'));
}

/** Carte « Synchronisation ». Renvoie [élément, nettoyage]. */
function syncPanel() {
  const box = h('section.panel');
  let message = '';
  let busy = false;
  const run = async (task) => {
    if (busy) return;
    busy = true;
    message = 'Connexion…';
    draw();
    try { await task(); message = ''; }
    catch (e) { message = e.name === 'Error' ? `✗ ${e.message}` : '✗ Serveur injoignable. Vérifie ta connexion.'; }
    busy = false;
    draw();
  };
  function draw() {
    const { code, status } = sync.info();
    const input = h('input.code', { inputmode: 'numeric', maxlength: 4, placeholder: '0000', autocomplete: 'off', 'aria-label': 'Code à 4 chiffres' });
    const connect = () => {
      const value = input.value.trim();
      if (!/^\d{4}$/.test(value)) { message = '✗ Le code contient 4 chiffres.'; draw(); return; }
      run(() => sync.join(value));
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') connect(); });
    const note = h('p.rules', { 'aria-live': 'polite' }, message || status);
    box.replaceChildren(h('h2', 'Synchronisation'), ...(code ? [
      h('p', 'Ton code joueur :'),
      h('p.mycode', code),
      h('p.rules', 'Saisis-le une seule fois sur ton autre appareil : la progression sera ensuite partagée automatiquement.'),
      note,
      h('div.row',
        h('button.btn', { onclick: () => sync.push() }, 'Synchroniser'),
        h('button.btn.danger', { onclick: () => { if (confirm('Dissocier cet appareil ? Note ton code pour pouvoir revenir.')) { sync.unlink(); draw(); } } }, 'Dissocier cet appareil')),
    ] : [
      h('p.rules', 'Garde la même progression sur ton téléphone et ton PC. Un code à 4 chiffres n’est pas un mot de passe : quelqu’un qui le devine peut voir et modifier ta progression.'),
      h('button.btn.primary.wide', { onclick: () => run(sync.create), disabled: busy }, 'Créer mon code'),
      h('p.rules', 'Tu as déjà un code ?'),
      h('div.joinline', input, h('button.btn', { onclick: connect, disabled: busy }, 'Associer')),
      note,
    ]));
  }
  draw();
  // On ne redessine pas pendant la saisie d'un code.
  const stop = sync.watch(() => { if (sync.info().code) draw(); });
  return [box, stop];
}

export function settingsScreen(root) {
  const rules = state.rules;
  const status = h('p.rules', { 'aria-live': 'polite' });
  const field = (label, key, options, parse = (v) => v) => h('label.field', label,
    h('select', { onchange: (e) => { rules[key] = parse(e.target.value); save(); status.textContent = `✓ Enregistré : ${rulesText(rules)}`; } },
      options.map(([v, t]) => h('option', { value: String(v), selected: String(rules[key]) === String(v) }, t))));
  const code = h('textarea', { rows: 3, placeholder: 'Colle ici un texte de sauvegarde', 'aria-label': 'Texte de sauvegarde' });
  const saveMsg = h('p.rules', { 'aria-live': 'polite' });
  const issue = `${REPO}/issues/new?title=${encodeURIComponent('Avis : ')}&body=${encodeURIComponent(`\n\n---\nVersion ${VERSION}`)}`;

  const themes = h('div.themes', THEMES.map((t) => {
    const button = h(`button.theme${state.theme === t.id ? '.on' : ''}`, { 'aria-pressed': String(state.theme === t.id), onclick: () => {
      state.theme = t.id;
      save();
      applyTheme(t.id);
      for (const b of themes.children) {
        b.classList.toggle('on', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      }
    } }, h('span.dots', t.swatch.map((color) => h('i', { style: `background:${color}` }))), h('b', t.name), h('small', t.desc));
    return button;
  }));

  const [syncBox, stopSync] = sync.enabled() ? syncPanel() : ['', undefined];
  const felts = h('div.felts', FELTS.map((f) => {
    const button = h(`button.felt-choice${state.felt === f.id ? '.on' : ''}`, { 'aria-pressed': String(state.felt === f.id), onclick: () => {
      state.felt = f.id;
      save();
      for (const b of felts.children) {
        b.classList.toggle('on', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      }
    } }, h('i', { style: `background:${f.swatch}` }), f.name);
    return button;
  }));

  root.append(header('Réglages et aide'),
    h('section.panel', h('h2', 'Apparence'), themes, h('h3', 'Couleur du tapis (blackjack et poker)'), felts),
    syncBox,
    h('section.panel', h('h2', 'Règles de la table'),
      h('p.rules', 'Par défaut : carte cachée, reste sur 17, 6 jeux. Adapte-les à ton casino : le tableau et les exercices suivent.'),
      field('Le croupier a-t-il une carte cachée ?', 'hole', [['US', 'Oui (règle américaine)'], ['ENHC', 'Non : il la tire après les joueurs']]),
      field('Sur un 17 souple (As + 6), le croupier…', 'dealer', [['S17', 'reste (S17)'], ['H17', 'tire (H17)']]),
      field('Doubler après séparation', 'das', [[true, 'Autorisé'], [false, 'Interdit']], (v) => v === 'true'),
      field('Abandon (avec carte cachée seulement)', 'surrender', [[false, 'Interdit'], [true, 'Autorisé']], (v) => v === 'true'),
      field('Nombre de paquets dans le sabot', 'decks', [[4, '4'], [6, '6'], [8, '8']], Number),
      status),
    h('section.panel', h('h2', 'Comment jouer'),
      h('ul',
        h('li', h('a', { href: '#/rules' }, 'Blackjack : les règles illustrées et le lexique')),
        h('li', h('a', { href: '#/poker/rules' }, 'Poker : les règles et le lexique')),
        h('li', 'Au clavier au poker : P passer, S suivre ou parole, R relancer, ↑ ↓ changer le montant, Espace main suivante.'),
        h('li', 'But : battre le croupier sans dépasser 21. Les figures valent 10, l’As 1 ou 11.'),
        h('li', h('b', 'Tirer'), ' : une carte de plus. ', h('b', 'Rester'), ' : ne plus en prendre.'),
        h('li', h('b', 'Doubler'), ' : doubler la mise et recevoir une seule carte.'),
        h('li', h('b', 'Séparer'), ' : transformer une paire en deux mains.'),
        h('li', 'Le croupier tire jusqu’à 17 au moins.'),
        h('li', 'Ordre conseillé : le tableau d’abord, le comptage ensuite.'),
        h('li', 'À la table : choisis un jeton puis touche les cases (jusqu’à 5 mains). Le petit rond au-dessus de chaque case est le pari annexe 2+1.'),
        h('li', 'Au clavier : T tirer, R rester, D doubler, S séparer, A abandonner ; O / N pour l’assurance ; 1 à 5 pour les réponses chiffrées. À la table : 1 à 5 misent sur une case, Suppr efface, Espace distribue, C teste le compte.'),
        h('li', 'À la table, une donne interrompue par un rechargement de la page est perdue.'),
        h('li', 'Sur téléphone : menu du navigateur → « Ajouter à l’écran d’accueil » pour l’installer. Il marche ensuite hors ligne.'))),
    h('section.panel', h('h2', 'Progression'),
      h('label.check', h('input', { type: 'checkbox', checked: state.unlockAll, onchange: (e) => { state.unlockAll = e.target.checked; save(); } }), ' Débloquer tous les niveaux'),
      h('p.rules', 'Sauvegarde manuelle, en secours : exporte le texte de sauvegarde sur un appareil et importe-le sur l’autre.'),
      code,
      h('div.row',
        h('button.btn', { onclick: async () => {
          code.value = exportCode();
          code.select();
          try { await navigator.clipboard.writeText(code.value); saveMsg.textContent = '✓ Sauvegarde copiée.'; }
          catch { saveMsg.textContent = 'Copie le texte ci-dessus.'; }
        } }, 'Exporter'),
        h('button.btn', { onclick: () => {
          try { importCode(code.value); saveMsg.textContent = '✓ Progression importée.'; }
          catch { saveMsg.textContent = '✗ Sauvegarde invalide.'; }
        } }, 'Importer'),
        h('button.btn.danger', { onclick: () => {
          if (confirm('Effacer toute la progression de cet appareil ? Il sera aussi dissocié de ton code.')) { sync.unlink(); reset(); location.hash = '#/'; }
        } }, 'Tout effacer')),
      saveMsg),
    h('section.panel', h('h2', 'Ton avis'),
      h('p', 'Un bug, une idée ? Envoie-le pour la prochaine version (compte GitHub nécessaire).'),
      h('a.btn.primary', { href: issue, target: '_blank', rel: 'noopener' }, '💬 Donner mon avis')),
    h('p.foot', `v${VERSION}. Le blackjack reste un jeu d’argent : compter donne au mieux un faible avantage et ne garantit aucun gain. Joueurs Info Service : 09 74 75 13 13.`));
  return stopSync;
}
