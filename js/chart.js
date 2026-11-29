import { ROWS, UPS, strategyCode, rowLabel } from './engine.js';
import { h, CODES, upText } from './ui.js';

export const SECTION_TITLES = { hard: 'Mains dures', soft: 'Mains souples (avec un As)', pair: 'Paires' };

/** `cell(cat, ligne, croupier)` permet de remplacer le contenu des cases (remplissage, statistiques). */
export function chartTable(cat, rules, { rows = ROWS[cat], highlight, cell } = {}) {
  return h('table.chart',
    h('caption', '↓ ta main · carte visible du croupier →'),
    h('thead', h('tr', h('th', { 'aria-label': 'ta main' }), UPS.map((u) => h('th', upText(u))))),
    h('tbody', rows.map((row) => h('tr', h('th', rowLabel(cat, row)),
      UPS.map((u) => {
        if (cell) return cell(cat, row, u);
        const c = CODES[strategyCode(cat, row, u, rules)];
        const hl = highlight && String(highlight.key) === String(row) && highlight.up === u;
        return h(`td.${c.cls}${hl ? '.hl' : ''}`, c.text);
      })))));
}

export function legend(rules) {
  const surrender = rules.surrender && rules.hole === 'US';
  const codes = ['H', 'S', 'D', 'Ds', 'P', ...(surrender ? ['Rh', ...(rules.dealer === 'H17' ? ['Rs', 'Rp'] : [])] : [])];
  return h('ul.legend', codes.map((k) => h('li', h(`span.sw.${CODES[k].cls}`, CODES[k].text), CODES[k].label)));
}

export const rulesText = (r) => [
  `${r.decks} jeux`,
  r.dealer === 'S17' ? 'croupier reste sur 17 souple' : 'croupier tire sur 17 souple',
  r.das ? 'double après séparation' : 'pas de double après séparation',
  r.hole === 'US' ? 'avec carte cachée' : 'sans carte cachée (casino européen)',
  r.surrender && r.hole === 'US' ? 'abandon autorisé' : 'sans abandon',
].join(' · ');
