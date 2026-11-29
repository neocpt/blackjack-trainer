/** Crée un élément : h('button.btn.primary', {onclick}, 'Texte', enfant…) */
export function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (attrs !== null && attrs !== undefined && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className += ` ${v}`;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

// Index internationaux (J, Q, K) : « R » et « D » désignent déjà Rester et Doubler dans le tableau.
export const rankText = (r) => (r === 'T' ? '10' : r);
export const upText = (u) => (u === 'A' ? 'As' : rankText(u));
export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
export const fr = (n) => String(n).replace('.', ',');

export function cardEl(card, { small = false, hidden = false } = {}) {
  if (hidden) return h(`div.card.back${small ? '.small' : ''}`, { role: 'img', 'aria-label': 'carte cachée' });
  const red = card.s === '♥' || card.s === '♦';
  const r = rankText(card.r);
  const suit = { '♠': 'ss', '♥': 'sh', '♦': 'sd', '♣': 'sc' }[card.s] || 'ss';
  return h(`div.card.${suit}${red ? '.red' : ''}${small ? '.small' : ''}`, { role: 'img', 'aria-label': `${r} ${card.s}` },
    h('span.corner', r, h('i', card.s)), h('span.pip', card.s));
}

export const cardsEl = (cards, opts) => h('div.cards', cards.map((c) => cardEl(c, opts)));

export const ACTIONS = {
  H: { label: 'Tirer', key: 't' },
  S: { label: 'Rester', key: 'r' },
  D: { label: 'Doubler', key: 'd' },
  P: { label: 'Séparer', key: 's' },
  R: { label: 'Abandonner', key: 'a' },
};
export const CODES = {
  H: { text: 'T', cls: 'cH', label: 'Tirer' },
  S: { text: 'R', cls: 'cS', label: 'Rester' },
  D: { text: 'D', cls: 'cD', label: 'Doubler, sinon tirer' },
  Ds: { text: 'Dr', cls: 'cDs', label: 'Doubler, sinon rester' },
  P: { text: 'S', cls: 'cP', label: 'Séparer' },
  Rh: { text: 'A/T', cls: 'cR', label: 'Abandonner, sinon tirer' },
  Rs: { text: 'A/R', cls: 'cR', label: 'Abandonner, sinon rester' },
  Rp: { text: 'A/S', cls: 'cR', label: 'Abandonner, sinon séparer' },
};

export const stars = (n) => h('span.stars', { role: 'img', 'aria-label': `${n} étoiles sur 3` }, '★'.repeat(n), h('span.off', '★'.repeat(3 - n)));

export function header(title, back = '#/') {
  return h('header.top', h('a.back', { href: back, 'aria-label': 'Retour' }, '‹'), h('h1', title));
}

/** Raccourcis clavier. `map(touche)` renvoie une action ou rien. Renvoie la fonction qui les retire. */
export function keys(map) {
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /TEXTAREA|SELECT/.test(e.target.tagName)) return;
    // Entrée et Espace gardent leur effet natif, sauf sur les boutons − et + (sinon ils répètent le dernier +).
    if ((e.key === 'Enter' || e.key === ' ') && /BUTTON|^A$|INPUT|SUMMARY/.test(e.target.tagName)
      && !e.target.classList.contains('step')) return;
    // Rangée de chiffres : on lit la touche physique pour que 1 à 5 marchent sans Maj en AZERTY.
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    const fn = map(digit ? digit[1] : e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (fn) { e.preventDefault(); fn(); }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}

/** Sélecteur de nombre pour le tactile : − / valeur / + */
export function stepper(initial = 0, { step = 1, min = -60, max = 60, format = signed, onChange } = {}) {
  let v = initial;
  const out = h('output', format(v));
  const set = (n) => { v = Math.min(max, Math.max(min, n)); out.textContent = format(v); onChange?.(v); };
  const el = h('div.stepper',
    h('button.btn.step', { onclick: () => set(v - step), 'aria-label': 'moins' }, '−'), out,
    h('button.btn.step', { onclick: () => set(v + step), 'aria-label': 'plus' }, '+'));
  return { el, get value() { return v; }, add: (n) => set(v + n * step) };
}
