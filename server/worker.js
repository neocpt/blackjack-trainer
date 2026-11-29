// Hébergement Cloudflare Workers (offre gratuite). Un seul objet durable conserve tous les joueurs,
// ce qui évite deux écritures simultanées et rend les limites d'essais fiables.
import { handle, ALLOWED_ORIGIN, LIMITS } from './sync-core.js';

async function fingerprint(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export class Players {
  constructor(ctx) { this.storage = ctx.storage; }

  async fetch(request) {
    const store = {
      get: (k) => this.storage.get(k),
      put: (k, v) => this.storage.put(k, v),
    };
    const action = new URL(request.url).pathname.slice(1);
    const text = await request.text();
    let input;
    try { input = text.length <= LIMITS.maxBytes + 1000 ? JSON.parse(text) : null; }
    catch { input = null; }
    // Seule une empreinte de l'adresse est conservée : elle suffit pour limiter les essais.
    const ip = await fingerprint(request.headers.get('CF-Connecting-IP') || 'inconnue');
    const { status, body } = await handle(action, input, { store, ip });
    return Response.json(body, { status });
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGIN.test(origin)) return new Response('Interdit', { status: 403 });
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('Méthode refusée', { status: 405, headers: cors });
    const stub = env.PLAYERS.get(env.PLAYERS.idFromName('tous'));
    const response = await stub.fetch(request);
    const out = new Response(response.body, response);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
