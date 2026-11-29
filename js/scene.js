// Décor de la table. Dessins originaux faits pour ce projet (aucune image reprise d'un autre jeu).
import { h } from './ui.js';

const CHIP_COLORS = ['#6d28d9', '#1d4ed8', '#15803d', '#c2410c', '#1f2430', '#b91c1c'];

/** Râtelier du croupier : des rouleaux de jetons vus par la tranche, dans un bac cerclé de laiton. */
function tray() {
  let out = '<defs><linearGradient id="trayBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0d12"/><stop offset="1" stop-color="#242a36"/></linearGradient>'
    + '<linearGradient id="roll" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient></defs>'
    + '<rect x="2" y="3" width="256" height="38" rx="8" fill="url(#trayBox)" stroke="#b8914a" stroke-width="2"/>';
  for (let i = 0; i < 14; i++) {
    const x = 9 + i * 17.4;
    const color = CHIP_COLORS[Math.floor(i / 2) % CHIP_COLORS.length];
    out += `<rect x="${x}" y="9" width="15" height="26" rx="6" fill="${color}"/>`;
    for (let y = 12; y < 34; y += 3.2) out += `<path d="M${x} ${y}h15" stroke="#000" stroke-opacity=".35" stroke-width=".8"/><path d="M${x + 3} ${y + 1.4}h3m4 0h3" stroke="#fff" stroke-opacity=".75" stroke-width="1.3"/>`;
    out += `<rect x="${x}" y="9" width="15" height="26" rx="6" fill="url(#roll)"/>`;
  }
  return `<svg viewBox="0 0 260 44" aria-hidden="true">${out}</svg>`;
}
const TRAY = tray();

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

export const chipTray = () => h('div.tray-bank', { html: TRAY });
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
