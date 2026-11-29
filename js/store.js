// Progression sauvegardée dans le navigateur. Toute nouvelle clé doit avoir une valeur par défaut ici.
import { DEFAULT_RULES } from './engine.js';
import { trackOf } from './levels.js';
import { merge as mergeProgress } from './sync-merge.js';

const KEY = 'bjt-save-v1';
const fresh = () => ({
  xp: 0,
  stars: {},          // id de niveau -> 1 à 3
  best: {},           // id de niveau -> meilleur % de réussite
  cells: {},          // case du tableau -> { n, w } (w = poids d'erreur)
  rules: { ...DEFAULT_RULES },
  unlockAll: false,
  felt: 'bleu',        // couleur du tapis des deux tables
  theme: 'salon',
  themeVersion: 2,
  streak: { last: '', days: 0 },
  table: { bankroll: 1000, hands: 0, decisions: 0, good: 0, countAsked: 0, countGood: 0, showCount: false, coach: true, counter: false, chip: 10, lastBets: null, speed: 700 },
  answers: 0,
  correct: 0,
  poker: { stack: 1000, hands: 0, decisions: 0, good: 0, net: 0, coach: true, speed: 850 },
  rewards: {},        // récompense -> jour du dernier gain
  lastLevel: '',
  updatedAt: 0,
});

function merge(base, saved) {
  for (const [k, v] of Object.entries(saved || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') merge(base[k], v);
    else base[k] = v;
  }
  return base;
}

/** 1.5.0 : les sauvegardes restées sur l'ancien thème par défaut passent une fois au thème « Salon ». */
function migrate(saved) {
  if (saved && !saved.themeVersion) return { ...saved, theme: !saved.theme || saved.theme === 'nuit' ? 'salon' : saved.theme, themeVersion: 2 };
  return saved;
}

function load() {
  try { return merge(fresh(), migrate(JSON.parse(localStorage.getItem(KEY)))); }
  catch { return fresh(); }
}

export const state = load();

const saveListeners = new Set();
export const onSave = (fn) => saveListeners.add(fn);

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { /* stockage indisponible (navigation privée) : on joue sans sauvegarde */ }
}

export function save() {
  state.updatedAt = Date.now();
  persist();
  for (const fn of saveListeners) fn();
}

/** Remplace le contenu sans changer les objets : les écrans ouverts gardent leurs références. */
function assignInto(target, source) {
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') assignInto(target[k], v);
    else target[k] = v;
  }
}

/** Fusionne une progression venue d'un autre appareil. */
export function applyRemote(data) {
  const before = JSON.stringify(state);
  assignInto(state, mergeProgress(state, merge(fresh(), migrate(data))));
  persist();
  if (JSON.stringify(state) !== before) window.dispatchEvent(new CustomEvent('bjt-synced'));
}

const dayString = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const yesterday = () => {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return dayString(y);
};

export function addAnswer(ok) {
  state.answers++;
  if (ok) { state.correct++; state.xp += 5; }
  const today = dayString();
  if (state.streak.last !== today) {
    state.streak.days = state.streak.last === yesterday() ? state.streak.days + 1 : 1;
    state.streak.last = today;
  }
  save();
}

export const currentStreak = () => ([dayString(), yesterday()].includes(state.streak.last) ? state.streak.days : 0);

/** Accorde un bonus d'XP au plus une fois par jour et par clé. */
export function rewardOnce(key, xp) {
  if (state.rewards[key] === dayString()) return false;
  state.rewards[key] = dayString();
  state.xp += xp;
  save();
  return true;
}

export function visit(id) {
  state.lastLevel = id;
  save();
}

export function recordCell(id, ok) {
  const c = (state.cells[id] ||= { n: 0, w: 0 });
  c.n++;
  c.w = ok ? Math.max(0, c.w - 1) : Math.min(6, c.w + 2);
  save();
}

export function finishLevel(id, ratio, stars) {
  const before = state.stars[id] || 0;
  state.best[id] = Math.max(state.best[id] || 0, Math.round(ratio * 100));
  if (stars > before) {
    state.stars[id] = stars;
    state.xp += (stars - before) * 50;
  }
  save();
}

export function isUnlocked(id) {
  if (state.unlockAll) return true;
  const track = trackOf(id);
  const i = track.findIndex((l) => l.id === id);
  return i <= 0 || !!state.stars[track[i - 1].id] || !!state.stars[id];
}

const RANKS = [[0, 'Touriste'], [200, 'Débutant'], [600, 'Apprenti'], [1500, 'Joueur averti'], [3000, 'Stratège'], [5000, 'Compteur'], [8000, 'Expert'], [12000, 'Légende du tapis']];
export function rank(xp = state.xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], level: i + 1, next: next ? next[0] : null,
    progress: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}

export function exportCode() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
export function importCode(code) {
  const data = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (typeof data.xp !== 'number' || typeof data.stars !== 'object') throw new Error('Code invalide');
  Object.assign(state, merge(fresh(), migrate(data)));
  save();
}
export function reset() {
  Object.assign(state, fresh());
  save();
}
