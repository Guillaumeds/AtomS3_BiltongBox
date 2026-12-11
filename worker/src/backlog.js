// Readings the box couldn't send when they were taken (firmware/biltong_net.h keeps them in a ring and sends up to
// 20 with each post): { qk: [keys], q: [[values in qk order], ...] }, one key being 'age', the reading's age in
// seconds when sent. Returns { ts, v } rows dated now - age, oldest first; v holds the other keys' raw values.
export const MAX_AGE_S = 7 * 86400;

export function parseBacklog(b, now, maxRows = 100) {
  if (!Array.isArray(b?.qk) || !Array.isArray(b?.q)) return [];
  const keys = b.qk.map(String);
  const ai = keys.indexOf('age');
  if (ai < 0) return [];
  const rows = [];
  for (const item of b.q.slice(0, maxRows)) {
    if (!Array.isArray(item) || item.length !== keys.length) continue;
    const age = item[ai];
    if (typeof age !== 'number' || !Number.isFinite(age) || age < 0 || age > MAX_AGE_S) continue;
    const v = {};
    keys.forEach((k, i) => { if (i !== ai) v[k] = item[i]; });
    rows.push({ ts: now - Math.round(age), v });
  }
  return rows.sort((x, y) => x.ts - y.ts);
}

// Age of the live reading (sent with each post since the backlog firmware; 0 before), bounded.
export const liveAge = (b) => (typeof b?.age === 'number' && Number.isFinite(b.age) ? Math.min(600, Math.max(0, Math.round(b.age))) : 0);
