import { state } from './store.js';
import { start as startSync } from './sync.js';
import { applyTheme } from './themes.js';
import { watchUpdates } from './update.js';
import { home, blackjackHome } from './screens/home.js';
import { strategyHome, strategyLevel, practice, chartScreen, fillScreen } from './screens/strategy.js';
import { countingHome, countingLevel, speedScreen, countdownScreen } from './screens/counting.js';
import { tableScreen } from './screens/table.js';
import { rulesScreen } from './screens/rules.js';
import { pokerHome, pokerLevel, pokerHands, pokerChart, pokerRules } from './screens/poker.js';
import { pokerTableScreen } from './screens/poker-table.js';
import { statsScreen, settingsScreen } from './screens/profile.js';

// Un écran = une fonction (conteneur, paramètre) qui peut renvoyer sa fonction de nettoyage.
const routes = {
  '': home,
  blackjack: blackjackHome,
  poker: (root, id) => {
    const pages = { table: pokerTableScreen, hands: pokerHands, chart: pokerChart, rules: pokerRules };
    if (!id) return pokerHome(root);
    return Object.hasOwn(pages, id) ? pages[id](root) : pokerLevel(root, id);
  },
  strategy: (root, id) => (id ? strategyLevel(root, id) : strategyHome(root)),
  chart: chartScreen,
  fill: fillScreen,
  practice: (root) => practice(root, false),
  mistakes: (root) => practice(root, true),
  counting: (root, id) => (id ? countingLevel(root, id) : countingHome(root)),
  speed: speedScreen,
  countdown: countdownScreen,
  table: tableScreen,
  rules: rulesScreen,
  stats: statsScreen,
  settings: settingsScreen,
};

const app = document.getElementById('app');
let cleanup;

function route() {
  const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/');
  cleanup?.();
  applyTheme(state.theme); // aussi après un import ou une remise à zéro
  // Un conteneur neuf par écran : les minuteries d'un ancien écran ne peuvent plus l'altérer.
  const root = document.createElement('div');
  app.replaceChildren(root);
  const result = (Object.hasOwn(routes, name) ? routes[name] : home)(root, id);
  cleanup = typeof result === 'function' ? result : undefined;
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route();
// Quand la progression d'un autre appareil arrive, on rafraîchit les écrans de consultation.
window.addEventListener('bjt-synced', () => {
  applyTheme(state.theme);
  if (/^#?\/?(stats|strategy|counting|blackjack|poker)?$/.test(location.hash)) route();
});
startSync();
watchUpdates();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* hors ligne indisponible, le jeu marche quand même */ });
}
