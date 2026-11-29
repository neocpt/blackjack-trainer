// Décor de la table. Dessins originaux faits pour ce projet (aucune image reprise d'un autre jeu).
import { h } from './ui.js';

const CHIP_COLORS = ['#7c3aed', '#2563eb', '#16a34a', '#ea580c', '#1f2937', '#dc2626', '#0891b2', '#ca8a04'];

/** Râtelier du croupier : des colonnes de jetons vus par la tranche. */
function tray() {
  let out = '<rect x="78" y="62" width="144" height="26" rx="5" fill="#10151f" stroke="#c9a45a" stroke-width="2"/>';
  for (let i = 0; i < 10; i++) {
    const x = 83 + i * 13.5;
    out += `<rect x="${x}" y="66" width="11" height="18" rx="3" fill="${CHIP_COLORS[i % CHIP_COLORS.length]}"/>`;
    for (let y = 69; y < 83; y += 3.5) out += `<path d="M${x} ${y}h11" stroke="#fff" stroke-opacity=".55" stroke-width="1" stroke-dasharray="2.5 2"/>`;
  }
  return out;
}

const DEALER = `<svg viewBox="0 0 300 92" aria-hidden="true">
  <path d="M104 62 C104 26 116 10 134 5 L150 14 L166 5 C184 10 196 26 196 62 Z" fill="#eef1f7"/>
  <path d="M118 62 C116 36 122 17 135 9 L150 40 L165 9 C178 17 184 36 182 62 Z" fill="#171a22"/>
  <path d="M138 0h24v9l-12 8-12-8z" fill="#e0ac86"/>
  <path d="M135 7l15 10-9 7zM165 7l-15 10 9 7z" fill="#fff"/>
  <path d="M150 17l-11-6v13zM150 17l11-6v13z" fill="#b3122e"/><circle cx="150" cy="17" r="3" fill="#8d0d22"/>
  <circle cx="150" cy="44" r="1.8" fill="#c9a45a"/><circle cx="150" cy="54" r="1.8" fill="#c9a45a"/>
  <path d="M113 20 C94 30 82 46 79 62 L93 66 C99 51 108 42 121 36 Z" fill="#eef1f7"/>
  <path d="M187 20 C206 30 218 46 221 62 L207 66 C201 51 192 42 179 36 Z" fill="#eef1f7"/>
  TRAY
  <ellipse cx="84" cy="68" rx="10" ry="6.5" fill="#e0ac86"/><ellipse cx="216" cy="68" rx="10" ry="6.5" fill="#e0ac86"/>
</svg>`.replace('TRAY', tray());

const SHOE = `<svg viewBox="0 0 70 56" aria-hidden="true">
  <path d="M8 18 L52 4 L68 28 L24 46 Z" fill="#2b3345" stroke="#c9a45a" stroke-width="1.5"/>
  <path d="M24 46 L68 28 L68 36 L24 54 Z" fill="#171d29"/><path d="M8 18 L24 46 L24 54 L8 26 Z" fill="#222a3a"/>
  <path d="M10 22 L34 14 L46 34 L24 43 Z" fill="#a82a3b" stroke="#fff" stroke-width="1.5"/>
  <path d="M22 16 L48 8 L62 28 L38 37 Z" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".4"/>
</svg>`;

const DISCARD = `<svg viewBox="0 0 54 46" aria-hidden="true">
  <path d="M6 14 L34 4 L50 24 L22 36 Z" fill="#a82a3b" stroke="#fff" stroke-width="1.5"/>
  <path d="M22 36 L50 24 L50 30 L22 42 Z" fill="#e8e4da"/><path d="M6 14 L22 36 L22 42 L6 20 Z" fill="#cfc9bc"/>
  <path d="M4 18v6l18 22 30-13v-6" fill="none" stroke="#c9a45a" stroke-width="1.5"/>
</svg>`;

export const dealerFigure = () => h('div.croupier', { html: DEALER });
export const shoeEl = (count) => h('div.shoe', h('div', { html: SHOE }), h('span.shoe-info', `Sabot : ${count} cartes`));
export const discardEl = () => h('div.discard', { html: DISCARD });

/** Décompose une mise en jetons et dessine la pile (cinq jetons visibles au plus). */
export function chipStack(amount, values) {
  const discs = [];
  let rest = amount;
  for (const v of [...values].sort((a, b) => b - a)) {
    while (rest >= v && discs.length < 40) { discs.push(v); rest -= v; }
  }
  const shown = discs.slice(0, 5).reverse();
  return h('span.stack-chips',
    shown.map((v, i) => h('span.disc', { 'data-v': v, style: `--i:${i}` })),
    h('span.amount', { style: `--i:${shown.length}` }, String(amount)));
}

/** La carte arrive depuis le sabot : on mesure le trajet réel. */
export function flyFromShoe(root) {
  const card = root.querySelector('.card.deal-in');
  const shoe = root.querySelector('.shoe');
  if (!card || !shoe) return;
  const from = shoe.getBoundingClientRect(), to = card.getBoundingClientRect();
  card.style.setProperty('--dx', `${from.left + from.width / 2 - to.left - to.width / 2}px`);
  card.style.setProperty('--dy', `${from.top + from.height / 2 - to.top - to.height / 2}px`);
}

/** Pluie de confettis et de jetons après un gain. */
export function celebrate(host, big = false) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ffd35a', '#fff1b8', '#5bd1ff', '#ff6b8a', '#7ee0a1'];
  const layer = h('div.party', { 'aria-hidden': 'true' }, Array.from({ length: big ? 46 : 22 }, (_, i) =>
    h(i % 3 ? 'i' : 'i.coin', { style: `--x:${Math.round(Math.random() * 100)};--d:${(Math.random() * 0.35).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[i % colors.length]}` })));
  host.append(layer);
  setTimeout(() => layer.remove(), 2200);
}
