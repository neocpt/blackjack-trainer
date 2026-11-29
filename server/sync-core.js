// Logique du serveur de synchronisation, indépendante de l'hébergeur.
// `store` : { get(clé), put(clé, valeur), delete(clé) } (asynchrone).
// Un code n'a que 10 000 possibilités : les essais ratés sont donc fortement limités.

export const LIMITS = {
  maxBytes: 60_000,
  failsPerIp: 5, failWindow: 15 * 60_000,
  failsTotal: 60, totalWindow: 60 * 60_000,
  createsPerIp: 3, createWindow: 24 * 60 * 60_000,
};

const reply = (status, body = {}) => ({ status, body });
const isCode = (c) => typeof c === 'string' && /^\d{4}$/.test(c);
const isData = (d) => !!d && typeof d === 'object' && typeof d.xp === 'number' && typeof d.stars === 'object'
  && JSON.stringify(d).length <= LIMITS.maxBytes;

async function recent(store, key, window, now) {
  return ((await store.get(key)) || []).filter((t) => now - t < window);
}

async function blocked(store, ip, now) {
  return (await recent(store, `fail:${ip}`, LIMITS.failWindow, now)).length >= LIMITS.failsPerIp
    || (await recent(store, 'fail:*', LIMITS.totalWindow, now)).length >= LIMITS.failsTotal;
}

async function addFail(store, ip, now) {
  for (const [key, window] of [[`fail:${ip}`, LIMITS.failWindow], ['fail:*', LIMITS.totalWindow]]) {
    await store.put(key, [...(await recent(store, key, window, now)), now]);
  }
}

const randomCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10_000).padStart(4, '0');

/** action : 'new' | 'join' | 'save' */
export async function handle(action, input, { store, ip, now = Date.now(), makeCode = randomCode }) {
  if (action === 'new') {
    if (!isData(input?.data)) return reply(400, { error: 'invalid' });
    const creations = await recent(store, `new:${ip}`, LIMITS.createWindow, now);
    if (creations.length >= LIMITS.createsPerIp) return reply(429, { error: 'too_many' });
    for (let i = 0; i < 200; i++) {
      const code = makeCode();
      if (await store.get(`player:${code}`)) continue;
      const token = crypto.randomUUID();
      await store.put(`player:${code}`, { data: input.data, rev: 1, tokens: [token] });
      await store.put(`new:${ip}`, [...creations, now]);
      return reply(200, { code, rev: 1, token });
    }
    return reply(503, { error: 'full' });
  }
  if (action !== 'join' && action !== 'save') return reply(404, { error: 'unknown' });
  if (!isCode(input?.code)) return reply(400, { error: 'invalid' });

  // La limite est testée avant la lecture : même le bon code ne passe plus une fois bloqué.
  // Un appareil déjà associé sauvegarde avec son jeton de révision, sans être concerné par les essais des autres.
  const trusted = action === 'save' && typeof input.token === 'string';
  const player = await store.get(`player:${input.code}`);
  const known = trusted && player?.tokens?.includes(input.token);
  if (!known && (await blocked(store, ip, now))) return reply(429, { error: 'too_many' });

  if (action === 'join') {
    if (!player) {
      await addFail(store, ip, now);
      return reply(404, { error: 'no_code' });
    }
    const token = crypto.randomUUID();
    await store.put(`player:${input.code}`, { ...player, tokens: [...(player.tokens || []), token].slice(-10) });
    return reply(200, { data: player.data, rev: player.rev, token });
  }

  // save : réservé aux appareils porteurs d'un jeton.
  if (!known) {
    await addFail(store, ip, now);
    return reply(403, { error: 'forbidden' });
  }
  if (!isData(input.data)) return reply(400, { error: 'invalid' });
  if (input.baseRev !== player.rev) return reply(409, { data: player.data, rev: player.rev });
  await store.put(`player:${input.code}`, { ...player, data: input.data, rev: player.rev + 1 });
  return reply(200, { rev: player.rev + 1 });
}

export const ALLOWED_ORIGIN = /^(https:\/\/neocpt\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
