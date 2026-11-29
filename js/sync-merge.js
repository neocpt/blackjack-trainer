// Fusion de deux progressions (pure, testable) : on ne perd jamais un acquis.
// Les compteurs prennent le maximum ; les préférences viennent de la sauvegarde la plus récente.
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const maxMap = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? v, v);
  return out;
};
const dayValue = (s) => (s ? new Date(...s.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))).getTime() : 0);

export function merge(a, b) {
  const [old, recent] = (a.updatedAt || 0) <= (b.updatedAt || 0) ? [a, b] : [b, a];
  const out = { ...old, ...recent };
  for (const k of ['xp', 'answers', 'correct', 'updatedAt']) out[k] = Math.max(a[k] || 0, b[k] || 0);
  out.stars = maxMap(a.stars, b.stars);
  out.best = maxMap(a.best, b.best);

  out.cells = { ...(old.cells || {}) };
  for (const [k, v] of Object.entries(recent.cells || {})) {
    // La case la plus travaillée l'emporte ; à égalité, la plus récente.
    if (!out.cells[k] || v.n >= out.cells[k].n) out.cells[k] = v;
  }

  out.rewards = { ...(old.rewards || {}) };
  for (const [k, day] of Object.entries(recent.rewards || {})) {
    if (!out.rewards[k] || dayValue(day) > dayValue(out.rewards[k])) out.rewards[k] = day;
  }

  const [sa, sb] = [a.streak || {}, b.streak || {}];
  const diff = dayValue(sa.last) - dayValue(sb.last);
  out.streak = diff > 0 ? sa : diff < 0 ? sb : { last: sa.last || '', days: Math.max(sa.days || 0, sb.days || 0) };

  if (isObject(a.poker) && isObject(b.poker)) {
    out.poker = { ...old.poker, ...recent.poker };
    for (const k of ['hands', 'decisions', 'good']) out.poker[k] = Math.max(a.poker[k] || 0, b.poker[k] || 0);
  }

  if (isObject(a.table) && isObject(b.table)) {
    out.table = { ...old.table, ...recent.table };
    for (const k of ['hands', 'decisions', 'good', 'countAsked', 'countGood']) out.table[k] = Math.max(a.table[k] || 0, b.table[k] || 0);
  }
  return out;
}
