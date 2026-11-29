// Synchronisation entre appareils avec un code à 4 chiffres, saisi une seule fois.
// Le lien (code + jeton propre à l'appareil) est gardé à part de la progression.
import { SYNC_URL } from './config.js';
import { state, applyRemote, onSave } from './store.js';

const LINK_KEY = 'bjt-sync-v1';
const local = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// En local seulement, on peut pointer vers le serveur de test.
export const url = (local && localStorage.getItem('bjt-sync-url')) || SYNC_URL;

const read = () => {
  try { return JSON.parse(localStorage.getItem(LINK_KEY)); }
  catch { return null; }
};
let link = read();
let timer, running = null, again = false;
let status = '';
const listeners = new Set();

export const enabled = () => !!url;
export const info = () => ({ code: link?.code || '', status });
export const watch = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const setStatus = (text) => { status = text; for (const fn of listeners) fn(); };

function setLink(next) {
  link = next;
  if (next) localStorage.setItem(LINK_KEY, JSON.stringify(next));
  else localStorage.removeItem(LINK_KEY);
}

async function call(action, body) {
  const res = await fetch(`${url}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

export const MESSAGES = {
  404: 'Aucun joueur avec ce code. Vérifie les 4 chiffres.',
  429: 'Trop d’essais. Réessaie dans un quart d’heure.',
  403: 'Cet appareil n’est plus reconnu : dissocie-le puis saisis de nouveau ton code.',
  503: 'Plus de code disponible.',
};
const failure = (code) => new Error(MESSAGES[code] || 'Le serveur ne répond pas correctement. Réessaie plus tard.');

export async function create() {
  const res = await call('new', { data: state });
  if (res.status !== 200) throw failure(res.status);
  setLink({ code: res.body.code, token: res.body.token, rev: res.body.rev });
  setStatus('✓ Synchronisé');
  return res.body.code;
}

export async function join(code) {
  const res = await call('join', { code });
  if (res.status !== 200) throw failure(res.status);
  setLink({ code, token: res.body.token, rev: res.body.rev });
  applyRemote(res.body.data); // fusionne avec ce qui existait déjà sur cet appareil
  await push();
}

export function unlink() {
  clearTimeout(timer);
  setLink(null);
  setStatus('');
}

async function sendOnce() {
  // Au plus 3 tentatives : en cas de conflit, on fusionne avec la version du serveur puis on renvoie.
  for (let attempt = 0; attempt < 3 && link; attempt++) {
    const sent = link;
    const res = await call('save', { code: sent.code, token: sent.token, baseRev: sent.rev, data: state });
    if (link !== sent) return; // dissocié entre-temps
    if (res.status === 200) {
      setLink({ ...sent, rev: res.body.rev });
      setStatus('✓ Synchronisé');
      return;
    }
    if (res.status !== 409) throw failure(res.status);
    setLink({ ...sent, rev: res.body.rev });
    applyRemote(res.body.data);
  }
  throw failure(0);
}

/** Envoie la progression (et récupère celle des autres appareils). Un seul envoi à la fois. */
export function push() {
  if (!url || !link) return Promise.resolve();
  clearTimeout(timer);
  if (running) { again = true; return running; }
  running = sendOnce()
    .catch((e) => setStatus(navigator.onLine === false ? 'Hors ligne : envoi plus tard.' : `⚠️ ${e.message}`))
    .finally(() => {
      running = null;
      if (again) { again = false; push(); }
    });
  return running;
}

export function start() {
  if (!url) return;
  onSave(() => {
    if (!link) return;
    clearTimeout(timer);
    timer = setTimeout(push, 2500);
  });
  window.addEventListener('online', push);
  document.addEventListener('visibilitychange', () => push());
  push();
}
