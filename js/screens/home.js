import { STRATEGY_LEVELS, COUNT_LEVELS } from '../levels.js';
import { state, rank, currentStreak, isUnlocked } from '../store.js';
import { h, stars } from '../ui.js';
import { VERSION } from '../version.js';

export function levelList(levels, base) {
  const current = levels.find((l) => !state.stars[l.id]);
  return h('ol.levels', levels.map((l, i) => {
    const open = isUnlocked(l.id);
    const inner = [h('span.num', open ? String(i + 1) : '🔒'),
      h('span.txt', h('b', l.title), h('small', l.desc)),
      stars(state.stars[l.id] || 0)];
    return h('li', open ? h(`a.level${l === current ? '.current' : ''}`, { href: base + l.id }, inner) : h('div.level.locked', inner));
  }));
}

const track = (levels) => `${levels.filter((l) => state.stars[l.id]).length} / ${levels.length} niveaux`;
const item = (href, icon, title, sub) => h('a.item', { href }, h('span.ico', icon), h('span', h('b', title), h('small', sub)));

export function home(root) {
  const r = rank();
  const newcomer = !state.answers;
  // On reprend la voie travaillée en dernier.
  const tracks = state.lastLevel.startsWith('c') ? [COUNT_LEVELS, STRATEGY_LEVELS] : [STRATEGY_LEVELS, COUNT_LEVELS];
  const resume = tracks.flat().find((l) => !state.stars[l.id]);
  const resumeHref = resume ? `#/${resume.id[0] === 's' ? 'strategy' : 'counting'}/${resume.id}` : '#/table';
  const days = currentStreak();
  root.append(
    h('div.hero', h('div.logo', { 'aria-hidden': 'true' }, '♠'), h('h1', 'Blackjack Trainer'),
      h('p', 'Apprends le tableau, puis apprends à compter.')),
    h('div.panel.profile',
      h('div.row.between', h('b', `Rang ${r.level} · ${r.name}`), h('span', `${state.xp} XP`)),
      h('div.bar', h('i', { style: `width:${r.progress * 100}%` })),
      h('small', r.next ? `Prochain rang à ${r.next} XP` : 'Rang maximal !', days ? ` · 🔥 ${days} jour${days > 1 ? 's' : ''} d’affilée` : '')),
    newcomer ? h('a.btn.wide.discover', { href: '#/rules' }, '📖 Jamais joué ? Les règles en 2 minutes') : null,
    h('a.btn.primary.wide.resume', { href: resumeHref }, newcomer ? '▶ Commencer' : '▶ Continuer', resume ? h('small', resume.title) : null),
    h('nav.menu',
      item('#/strategy', '📋', 'Le tableau', `Stratégie de base · ${track(STRATEGY_LEVELS)}`),
      item('#/counting', '🧮', 'Le comptage', `Méthode Hi-Lo · ${track(COUNT_LEVELS)}`),
      item('#/table', '🃏', 'La table', 'Jusqu’à 5 mains, pari 2+1, coach'),
      item('#/rules', '📖', 'Règles et lexique', 'Comprendre le jeu et les mots'),
      item('#/stats', '📈', 'Mes progrès', 'Précision et points faibles'),
      item('#/settings', '⚙️', 'Réglages et aide', 'Thème, règles, sauvegarde, avis')),
    h('p.foot', `v${VERSION} · Jeu d’entraînement, sans argent réel.`));
}
