// Détecte qu'une version plus récente est en ligne alors que l'ancienne tourne encore
// (onglet ou application installée restés ouverts) et la charge.
import { VERSION } from './version.js';

const SEEN = 'bjt-auto-reload';
const EVERY = 60_000;
let lastCheck = 0;

const parts = (v) => v.split('.').map(Number);
export function isNewer(candidate, current) {
  const [a, b] = [parts(candidate), parts(current)];
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}
export const readVersion = (source) => /VERSION = '(\d+\.\d+\.\d+)'/.exec(source)?.[1] || null;

async function latest() {
  const res = await fetch('js/version.js', { cache: 'no-store' });
  return res.ok ? readVersion(await res.text()) : null;
}

function banner(version) {
  if (document.querySelector('.update')) return;
  const button = document.createElement('button');
  button.className = 'btn primary update';
  button.textContent = `Nouvelle version ${version} : toucher pour mettre à jour`;
  button.addEventListener('click', () => location.reload());
  document.body.append(button);
}

async function check() {
  if (Date.now() - lastCheck < EVERY) return;
  lastCheck = Date.now();
  let version;
  try { version = await latest(); }
  catch { return; } // hors ligne : on réessaiera
  if (!version || !isNewer(version, VERSION)) return;
  // Sur l'accueil, rien n'est en cours : on recharge, une seule fois par version.
  const home = /^#?\/?$/.test(location.hash);
  if (home && sessionStorage.getItem(SEEN) !== version) {
    sessionStorage.setItem(SEEN, version);
    location.reload();
  } else banner(version);
}

export function watchUpdates() {
  window.addEventListener('hashchange', check);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  check();
}
