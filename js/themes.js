// Thèmes visuels. Les couleurs sont dans css/style.css ([data-theme="…"]).
// Ajouter un thème = une entrée ici + un bloc de variables dans le CSS.
export const THEMES = [
  { id: 'salon', name: 'Salon', desc: 'Bleu profond et or', bar: '#0a1020', swatch: ['#0a1020', '#14649b', '#f6c453'] },
  { id: 'nuit', name: 'Nuit', desc: 'Sombre bleu-gris', bar: '#0f1117', swatch: ['#0f1117', '#262b3a', '#8ea6ff'] },
  { id: 'casino', name: 'Casino', desc: 'Noir, or et bordeaux', bar: '#0c0b0d', swatch: ['#0c0b0d', '#561a2b', '#e3bd6a'] },
  { id: 'clair', name: 'Clair', desc: 'Fond blanc', bar: '#f3f4f8', swatch: ['#f3f4f8', '#dfe4f6', '#3552cc'] },
  { id: 'tapis', name: 'Tapis vert', desc: 'L’ancien style', bar: '#0c1f17', swatch: ['#0c1f17', '#0f5b3c', '#f2c14e'] },
];

export const FELTS = [
  { id: 'bleu', name: 'Bleu', swatch: '#12507a' },
  { id: 'vert', name: 'Vert', swatch: '#125a3b' },
  { id: 'rouge', name: 'Rouge', swatch: '#6e1729' },
  { id: 'noir', name: 'Noir', swatch: '#252a33' },
];

export function applyTheme(id) {
  const theme = THEMES.find((t) => t.id === id) || THEMES[0];
  document.documentElement.dataset.theme = theme.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bar);
}
