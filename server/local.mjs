// Serveur de synchronisation local pour les tests (mémoire vive, rien n'est conservé).
import { createServer } from 'node:http';
import { handle, ALLOWED_ORIGIN, LIMITS } from './sync-core.js';

const data = new Map();
const store = { get: async (k) => structuredClone(data.get(k)), put: async (k, v) => { data.set(k, structuredClone(v)); } };

createServer((req, res) => {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGIN.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method !== 'POST') return res.end('sync local');
  let text = '';
  req.on('data', (chunk) => { text += chunk; if (text.length > LIMITS.maxBytes + 1000) req.destroy(); });
  req.on('end', async () => {
    let input = null;
    try { input = JSON.parse(text); } catch { /* corps invalide : le cœur répond 400 */ }
    const { status, body } = await handle(req.url.slice(1), input, { store, ip: req.socket.remoteAddress });
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
}).listen(8820, '127.0.0.1', () => console.log('Synchro locale sur http://127.0.0.1:8820'));
