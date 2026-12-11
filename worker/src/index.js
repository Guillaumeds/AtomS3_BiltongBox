// Biltong Box Worker: ingest from the AtomS3, drying sessions + diary, media in R2, JSON API for the site.
// Static files (site, install page, firmware) are served from ../public by Workers Assets.

import { controlStep } from './control.js';
import { parseBacklog, liveAge } from './backlog.js';
import {
  planAt, planLine, cleanParams, sessionEnd, absHum, dewPoint, vpd, airflow, waterRate, waterRemoved, spread, inBand,
} from './model.js';

const now = () => Math.floor(Date.now() / 1000);

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const text = (s, status = 200) => new Response(s, { status, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
const bad = (msg, status = 400) => json({ error: msg }, status);

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const authorized = (req, secret) => !!secret && timingSafeEqual(req.headers.get('authorization') || '', `Bearer ${secret}`);

const num = (x, lo, hi) => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null);
const str = (x, max = 20000) => (typeof x === 'string' ? x.slice(0, max) : null);

// ---------- sessions ----------
const SESSION_FIELDS = ['name', 'start_ts', 'days', 'tz', 'day_from', 'night_from', 'day_t_lo', 'day_t_hi', 'day_h',
  'night_t_lo', 'night_t_hi', 'night_h', 'h_band', 'meat', 'cut', 'weight_start_g', 'weight_end_g', 'recipe', 'notes',
  'rating', 'status', 'mode', 't_cap', 'heat_max', 'fan1_min', 'fan2_min', 'params'];

function toSession(row) {
  if (!row) return null;
  return {
    ...row,
    day: { t_lo: row.day_t_lo, t_hi: row.day_t_hi, h: row.day_h },
    night: { t_lo: row.night_t_lo, t_hi: row.night_t_hi, h: row.night_h },
    end_ts: row.start_ts + Math.round(row.days * 86400),
  };
}

function cleanSession(b, partial) {
  const o = {};
  const n = (k, lo, hi) => { if (b[k] !== undefined) { const v = num(Number(b[k]), lo, hi); if (v == null) throw new Error(`${k} out of range`); o[k] = v; } };
  const s = (k, max) => { if (b[k] !== undefined) o[k] = b[k] == null ? null : str(String(b[k]), max); };
  s('name', 120); s('tz', 60); s('meat', 80); s('cut', 80); s('recipe', 20000); s('notes', 20000);
  for (const k of ['day_from', 'night_from']) if (b[k] !== undefined) {
    if (!/^\d{1,2}:\d{2}$/.test(b[k])) throw new Error(`${k} must be HH:MM`);
    o[k] = b[k];
  }
  n('start_ts', 1.6e9, 4e9); n('days', 0.04, 60); n('h_band', 0.5, 15);
  for (const k of ['day_t_lo', 'day_t_hi', 'night_t_lo', 'night_t_hi']) n(k, 0, 60);
  for (const k of ['day_h', 'night_h']) n(k, 5, 95);
  n('weight_start_g', 0, 1e6); n('weight_end_g', 0, 1e6); n('rating', 0, 5);
  n('t_cap', 5, 45); n('heat_max', 10, 100); n('fan1_min', 12, 100); n('fan2_min', 25, 100);
  if (b.params !== undefined) o.params = b.params == null ? null : JSON.stringify(cleanParams(typeof b.params === 'string' ? JSON.parse(b.params) : b.params));
  if (b.mode !== undefined) {
    if (!['band', 'rh'].includes(b.mode)) throw new Error('bad mode');
    o.mode = b.mode;
  }
  if (o.mode === 'rh' && !partial) {
    // temperature bands are not used: keep the NOT NULL columns filled with the limits
    o.t_cap ??= 30; o.heat_max ??= 90; o.fan1_min ??= 20; o.fan2_min ??= 30;
    o.day_t_lo = o.night_t_lo = 0; o.day_t_hi = o.night_t_hi = o.t_cap;
  }
  if (b.status !== undefined) {
    if (!['planned', 'active', 'done', 'cancelled'].includes(b.status)) throw new Error('bad status');
    o.status = b.status;
  }
  if (o.tz) { try { new Intl.DateTimeFormat('en', { timeZone: o.tz }); } catch { throw new Error('unknown time zone'); } }
  if (!partial) {
    for (const k of ['name', 'start_ts', 'days', 'day_t_lo', 'day_t_hi', 'day_h', 'night_t_lo', 'night_t_hi', 'night_h'])
      if (o[k] == null) throw new Error(`${k} is required`);
  }
  if (o.day_t_lo != null && o.day_t_hi != null && o.day_t_lo >= o.day_t_hi) throw new Error('day: min must be below max');
  if (o.night_t_lo != null && o.night_t_hi != null && o.night_t_lo >= o.night_t_hi) throw new Error('night: min must be below max');
  return o;
}

// The session that drives the box now (started, not more than an hour past its end, not cancelled).
async function currentSession(db, t) {
  const row = await db.prepare(
    `SELECT * FROM sessions WHERE status IN ('planned','active','done') AND start_ts <= ?1
       AND start_ts + CAST(days * 86400 AS INTEGER) + 3600 > ?1 ORDER BY start_ts DESC LIMIT 1`,
  ).bind(t).first();
  return toSession(row);
}
async function nextSession(db, t) {
  return toSession(await db.prepare(
    "SELECT * FROM sessions WHERE status = 'planned' AND start_ts > ? ORDER BY start_ts LIMIT 1").bind(t).first());
}

// planned → active → done as time passes.
async function advanceStatuses(db, t) {
  await db.batch([
    db.prepare("UPDATE sessions SET status='active' WHERE status='planned' AND start_ts <= ?1 AND start_ts + CAST(days*86400 AS INTEGER) > ?1").bind(t),
    db.prepare("UPDATE sessions SET status='done', ended_ts=start_ts + CAST(days*86400 AS INTEGER) WHERE status IN ('planned','active') AND start_ts + CAST(days*86400 AS INTEGER) <= ?1").bind(t),
  ]);
}

// ---------- readings ----------
// weak-Wi-Fi diagnostics from the box (migration 0006): stored and exported, left out of the chart averages
const NET_KEYS = ['rst', 'heap', 'heap_min', 'heap_blk', 'net_ok', 'net_fail', 'post_ms', 'wdrop', 'qn', 'qlost', 'fstall'];
const READING_KEYS = ['t_front', 'h_front', 't_mid', 'h_mid', 't_back', 'h_back', 't_out', 'h_out', 't_avg', 'h_avg',
  'fan1', 'fan2', 'rpm1', 'rpm2', 'heater', 'humid', 'drying', 'manual', 't_min', 't_max', 'h_min', 'h_max', 'rssi', 'uptime_s',
  'rh_mode', 'h_target', 'duty', 'relays', 'f2_set', 'f1_trial', 'ctrl', 'h_ctl', 'cloud', 't_set', ...NET_KEYS];
const RANGES = { t: [-40, 90], h: [0, 100], fan: [0, 100], rpm: [0, 20000], flag: [0, 1], rssi: [-120, 0], uptime_s: [0, 1e10],
  duty: [0, 100], relays: [0, 1e9], f2_set: [0, 100], ctrl: [0, 9], rst: [0, 30], heap: [0, 1e8], heap_min: [0, 1e8],
  heap_blk: [0, 1e8], net_ok: [0, 1e9], net_fail: [0, 1e9], post_ms: [0, 1e7], wdrop: [0, 1e9], qn: [0, 1e5],
  qlost: [0, 1e9], fstall: [0, 1e9] };
const rangeOf = (k) => (RANGES[k] ? RANGES[k] : k.startsWith('t_') ? RANGES.t : k.startsWith('h_') ? RANGES.h : k.startsWith('fan') ? RANGES.fan
  : k.startsWith('rpm') ? RANGES.rpm : RANGES[k] || RANGES.flag);

function derive(r) {
  if (!r) return null;
  return {
    ah_in: absHum(r.t_avg, r.h_avg), ah_out: absHum(r.t_out, r.h_out),
    dew_in: dewPoint(r.t_avg, r.h_avg), dew_out: dewPoint(r.t_out, r.h_out),
    vpd_in: vpd(r.t_avg, r.h_avg), airflow_m3h: airflow(r), water_gph: waterRate(r),
    spread_t: spread(r, 't'), spread_h: spread(r, 'h'),
    air_changes_h: airflow(r) / BOX_VOLUME_M3,
  };
}
const BOX_VOLUME_M3 = 0.72 * 0.66 * 0.34; // inside of the cabinet (approx.)

async function readings(db, from, to, maxPoints = 1500) {
  const span = Math.max(60, to - from);
  const bucket = Math.max(60, Math.ceil(span / maxPoints / 60) * 60);
  const cols = READING_KEYS.filter((k) => !['rssi', 'uptime_s', ...NET_KEYS].includes(k));
  const sel = cols.map((k) => `AVG(${k}) AS ${k}`).join(', ');
  const { results } = await db.prepare(
    `SELECT (ts / ?3) * ?3 AS ts, ${sel}, MAX(session_id) AS session_id FROM readings
       WHERE ts >= ?1 AND ts < ?2 GROUP BY ts / ?3 ORDER BY ts`,
  ).bind(from, to, bucket).all();
  return { bucket, rows: results };
}

async function sessionStats(db, s) {
  const end = Math.min(now(), s.end_ts);
  const { results: rows } = await db.prepare(
    `SELECT ts, ${READING_KEYS.join(',')} FROM readings WHERE ts >= ? AND ts < ? ORDER BY ts`).bind(s.start_ts, end).all();
  if (!rows.length) return { samples: 0 };
  const avg = (k) => { const v = rows.map((r) => r[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const heaterOn = rows.filter((r) => r.heater).length;
  const spreads = rows.map((r) => spread(r, 't')).filter((x) => x != null);
  return {
    samples: rows.length,
    hours: (rows[rows.length - 1].ts - rows[0].ts) / 3600,
    water_g: waterRemoved(rows),
    t_in_band: inBand(rows, 't_avg', 't_min', 't_max'),
    h_in_band: inBand(rows, 'h_avg', 'h_min', 'h_max'),
    heater_duty: heaterOn / rows.length,
    t_avg: avg('t_avg'), h_avg: avg('h_avg'), t_out: avg('t_out'), h_out: avg('h_out'),
    spread_t_avg: spreads.length ? spreads.reduce((a, b) => a + b, 0) / spreads.length : null,
    spread_t_max: spreads.length ? Math.max(...spreads) : null,
    yield: s.weight_start_g && s.weight_end_g ? s.weight_end_g / s.weight_start_g : null,
  };
}

// ---------- handlers ----------
async function ingest(req, env) {
  if (!authorized(req, env.INGEST_TOKEN)) return text('unauthorized', 401);
  let b;
  try { b = await req.json(); } catch { return text('bad json', 400); }
  const t = now();
  await advanceStatuses(env.DB, t);
  const s = await currentSession(env.DB, t);
  const plan = planAt(s, t);
  const clean = (v, k) => { const [lo, hi] = rangeOf(k); return num(typeof v === 'boolean' ? Number(v) : v, lo, hi); };
  const stmts = [];
  const isLive = b.bk !== 1;   // bk=1: a post that only carries backlog (no live reading, no controller step)
  const row = { ts: t - liveAge(b), session_id: plan?.drying ? s.id : null, fw: str(b.fw, 40) };
  if (isLive) {
    // the live reading is dated when it was taken (age: how long it waited on the box)
    for (const k of READING_KEYS) row[k] = clean(b[k], k);
    const keys = Object.keys(row);
    stmts.push(
      env.DB.prepare(`INSERT OR REPLACE INTO readings (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).bind(...keys.map((k) => row[k])),
      env.DB.prepare('INSERT OR REPLACE INTO live (id, ts, body) VALUES (1, ?, ?)').bind(t, JSON.stringify(b).slice(0, 20000)),
    );
  }
  // Backlog: readings the box couldn't send at the time, dated by their age. Stored only where no reading is within
  // 20 s (a retry whose first try got through, or the live one above), so a resend never doubles a minute.
  for (const q of parseBacklog(b, t)) {
    const r = { ts: q.ts, session_id: s && planAt(s, q.ts)?.drying ? s.id : null, fw: str(b.fw, 40) };
    for (const k of READING_KEYS) if (k in q.v) r[k] = clean(q.v[k], k);
    const keys = Object.keys(r);
    stmts.push(env.DB.prepare(`INSERT INTO readings (${keys.join(',')}) SELECT ${keys.map(() => '?').join(',')}
       WHERE NOT EXISTS (SELECT 1 FROM readings WHERE ts BETWEEN ? AND ?)`).bind(...keys.map((k) => r[k]), q.ts - 20, q.ts + 20));
  }
  if (!isLive) {
    if (stmts.length) await env.DB.batch(stmts);
    return text('ok');
  }
  // Cloud controller (session params algo >= 1): its command rides on the plan line. Any error: the box stays local.
  if (plan?.mode === 'rh' && plan.drying && plan.params?.algo >= 1 && !b.manual) {
    try {
      const prev = await env.DB.prepare('SELECT state FROM ctl_state WHERE id = 1').first();
      // id 2: the brain, the learner's long-term memory across sessions (never reset by a new session)
      const mem = await env.DB.prepare('SELECT state FROM ctl_state WHERE id = 2').first();
      const res = controlStep(prev ? JSON.parse(prev.state) : null, row, plan, mem ? JSON.parse(mem.state) : null);
      if (res) {
        plan.cmd = res.cmd;
        stmts.push(env.DB.prepare('INSERT OR REPLACE INTO ctl_state (id, ts, state) VALUES (1, ?, ?)').bind(t, JSON.stringify(res.state)));
        if (res.brain) stmts.push(env.DB.prepare('INSERT OR REPLACE INTO ctl_state (id, ts, state) VALUES (2, ?, ?)').bind(t, JSON.stringify(res.brain)));
      }
    } catch (e) { console.log('control', e?.message); }
  }
  await env.DB.batch(stmts);
  // The firmware follows the plan unless it's in manual mode.
  return text(planLine(plan));
}

async function live(env) {
  const t = now();
  const [r, l, s, n, c] = await Promise.all([
    env.DB.prepare('SELECT * FROM readings ORDER BY ts DESC LIMIT 1').first(),
    env.DB.prepare('SELECT ts, body FROM live WHERE id = 1').first(),
    currentSession(env.DB, t),
    nextSession(env.DB, t),
    env.DB.prepare('SELECT ts, state FROM ctl_state WHERE id = 1').first().catch(() => null),
  ]);
  let raw = null, control = null;
  try { control = c ? { ts: c.ts, ...JSON.parse(c.state) } : null; } catch { /* ignore */ }
  try { raw = l ? JSON.parse(l.body) : null; } catch { /* ignore */ }
  return json({
    now: t, reading: r, age_s: r ? t - r.ts : null, derived: derive(r), raw,
    session: s, plan: planAt(s, t), next: n, control,
  });
}

async function sessionDetail(env, id) {
  const s = toSession(await env.DB.prepare('SELECT * FROM sessions WHERE id = ?').bind(id).first());
  if (!s) return bad('not found', 404);
  const { results: entries } = await env.DB.prepare('SELECT * FROM entries WHERE session_id = ? ORDER BY ts').bind(id).all();
  const { results: media } = entries.length ? await env.DB.prepare(
    `SELECT * FROM media WHERE entry_id IN (SELECT id FROM entries WHERE session_id = ?) ORDER BY id`).bind(id).all() : { results: [] };
  for (const e of entries) e.media = media.filter((m) => m.entry_id === e.id);
  return json({ session: s, entries, stats: await sessionStats(env.DB, s) });
}

async function exportCsv(env, url) {
  const from = Number(url.searchParams.get('from')) || 0, to = Number(url.searchParams.get('to')) || now() + 60;
  const sid = url.searchParams.get('session');
  const q = sid
    ? env.DB.prepare(`SELECT * FROM readings WHERE session_id = ? ORDER BY ts`).bind(Number(sid))
    : env.DB.prepare(`SELECT * FROM readings WHERE ts >= ? AND ts < ? ORDER BY ts LIMIT 200000`).bind(from, to);
  const { results } = await q.all();
  const cols = ['ts', 'iso', 'session_id', ...READING_KEYS, 'fw'];
  const lines = [cols.join(',')];
  for (const r of results) {
    r.iso = new Date(r.ts * 1000).toISOString();
    lines.push(cols.map((c) => (r[c] == null ? '' : String(r[c]).replace(/[,\n"]/g, ' '))).join(','));
  }
  return new Response(lines.join('\n'), {
    headers: { 'content-type': 'text/csv', 'content-disposition': `attachment; filename="biltong-${sid ? 'session-' + sid : 'readings'}.csv"` },
  });
}

async function serveMedia(req, env, key) {
  const obj = await env.MEDIA.get(key, { range: req.headers, onlyIf: req.headers });
  if (!obj) return new Response('not found', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('etag', obj.httpEtag);
  h.set('cache-control', 'public, max-age=31536000, immutable');
  h.set('accept-ranges', 'bytes');
  if (!('body' in obj)) return new Response(null, { status: 304, headers: h });
  if (obj.range && req.headers.has('range')) {
    const { offset = 0, length = obj.size - offset } = obj.range;
    h.set('content-range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    h.set('content-length', String(length));
    return new Response(obj.body, { status: 206, headers: h });
  }
  return new Response(obj.body, { headers: h });
}

async function api(req, env, url) {
  const p = url.pathname, m = req.method;
  // Editing is open to anyone with the link (owner's choice): no admin token. The box still needs INGEST_TOKEN.
  const admin = () => true;
  const body = async () => { try { return await req.json(); } catch { throw new Error('bad json'); } };
  let mm;

  if (p === '/api/ingest' && m === 'POST') return ingest(req, env);
  if (p === '/api/live' && m === 'GET') return live(env);
  if (p === '/api/brain' && m === 'GET') {   // the controller's long-term memory (fan learner), read-only
    const b = await env.DB.prepare('SELECT ts, state FROM ctl_state WHERE id = 2').first();
    return json(b ? { ts: b.ts, ...JSON.parse(b.state) } : null);
  }
  if (p === '/api/readings' && m === 'GET') {
    const to = Number(url.searchParams.get('to')) || now() + 60;
    const from = Number(url.searchParams.get('from')) || to - 86400;
    return json(await readings(env.DB, from, to, Math.min(4000, Number(url.searchParams.get('points')) || 1500)));
  }
  if (p === '/api/export.csv' && m === 'GET') return exportCsv(env, url);
  if (p === '/api/auth' && m === 'GET') return admin() ? json({ ok: true }) : bad('unauthorized', 401);

  if (p === '/api/sessions' && m === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT s.*, (SELECT m.key FROM media m JOIN entries e ON e.id = m.entry_id
          WHERE e.session_id = s.id AND m.type LIKE 'image/%' ORDER BY (e.kind = 'result') DESC, m.id DESC LIMIT 1) AS cover
         FROM sessions s ORDER BY start_ts DESC LIMIT 200`).all();
    return json({ sessions: results.map(toSession) });
  }
  if ((mm = /^\/api\/sessions\/(\d+)$/.exec(p)) && m === 'GET') return sessionDetail(env, Number(mm[1]));

  // ---- everything below changes data: admin only ----
  if (!['GET', 'HEAD'].includes(m) && !admin()) return bad('unauthorized', 401);

  if (p === '/api/sessions' && m === 'POST') {
    const o = cleanSession(await body(), false);
    o.tz ??= 'UTC'; o.status = 'planned';
    const overlap = await env.DB.prepare(
      `SELECT id, name FROM sessions WHERE status IN ('planned','active') AND start_ts < ?2 AND start_ts + CAST(days*86400 AS INTEGER) > ?1`,
    ).bind(o.start_ts, o.start_ts + Math.round(o.days * 86400)).first();
    if (overlap) return bad(`overlaps session "${overlap.name}"`, 409);
    const keys = Object.keys(o);
    const r = await env.DB.prepare(`INSERT INTO sessions (${keys.join(',')}, created_ts) VALUES (${keys.map(() => '?').join(',')}, ?) RETURNING id`)
      .bind(...keys.map((k) => o[k]), now()).first();
    await advanceStatuses(env.DB, now());
    return json({ id: r.id }, 201);
  }
  if ((mm = /^\/api\/sessions\/(\d+)$/.exec(p)) && m === 'PATCH') {
    const o = cleanSession(await body(), true);
    if (o.status === 'done') o.ended_ts = now();
    const keys = Object.keys(o).filter((k) => SESSION_FIELDS.includes(k) || k === 'ended_ts');
    if (!keys.length) return bad('nothing to change');
    await env.DB.prepare(`UPDATE sessions SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...keys.map((k) => o[k]), Number(mm[1])).run();
    return json({ ok: true });
  }
  if ((mm = /^\/api\/sessions\/(\d+)$/.exec(p)) && m === 'DELETE') {
    const id = Number(mm[1]);
    const { results } = await env.DB.prepare('SELECT key FROM media WHERE entry_id IN (SELECT id FROM entries WHERE session_id = ?)').bind(id).all();
    for (const r of results) await env.MEDIA.delete(r.key);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM media WHERE entry_id IN (SELECT id FROM entries WHERE session_id = ?)').bind(id),
      env.DB.prepare('DELETE FROM entries WHERE session_id = ?').bind(id),
      env.DB.prepare('UPDATE readings SET session_id = NULL WHERE session_id = ?').bind(id),
      env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(id),
    ]);
    return json({ ok: true });
  }
  if ((mm = /^\/api\/sessions\/(\d+)\/entries$/.exec(p)) && m === 'POST') {
    const b = await body();
    const kind = ['prep', 'technique', 'check', 'weight', 'result', 'note', 'ai'].includes(b.kind) ? b.kind : 'note';
    const r = await env.DB.prepare('INSERT INTO entries (session_id, ts, kind, title, body, weight_g) VALUES (?,?,?,?,?,?) RETURNING id')
      .bind(Number(mm[1]), num(Number(b.ts), 1.6e9, 4e9) ?? now(), kind, str(b.title, 200), str(b.body), num(Number(b.weight_g), 0, 1e6)).first();
    return json({ id: r.id }, 201);
  }
  if ((mm = /^\/api\/entries\/(\d+)$/.exec(p)) && m === 'PATCH') {
    const b = await body();
    await env.DB.prepare('UPDATE entries SET title = COALESCE(?, title), body = COALESCE(?, body), kind = COALESCE(?, kind), weight_g = COALESCE(?, weight_g) WHERE id = ?')
      .bind(str(b.title, 200), str(b.body), ['prep', 'technique', 'check', 'weight', 'result', 'note', 'ai'].includes(b.kind) ? b.kind : null,
        num(Number(b.weight_g), 0, 1e6), Number(mm[1])).run();
    return json({ ok: true });
  }
  if ((mm = /^\/api\/entries\/(\d+)$/.exec(p)) && m === 'DELETE') {
    const id = Number(mm[1]);
    const { results } = await env.DB.prepare('SELECT key FROM media WHERE entry_id = ?').bind(id).all();
    for (const r of results) await env.MEDIA.delete(r.key);
    await env.DB.batch([env.DB.prepare('DELETE FROM media WHERE entry_id = ?').bind(id), env.DB.prepare('DELETE FROM entries WHERE id = ?').bind(id)]);
    return json({ ok: true });
  }
  // Upload: PUT raw bytes, ?name=photo.jpg, Content-Type from the browser. Workers accept up to 100 MB per request.
  if ((mm = /^\/api\/entries\/(\d+)\/media$/.exec(p)) && m === 'PUT') {
    const type = (req.headers.get('content-type') || '').split(';')[0];
    if (!/^(image|video)\//.test(type)) return bad('only photos and videos');
    const ext = (url.searchParams.get('name') || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
    const key = `e${mm[1]}/${now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const obj = await env.MEDIA.put(key, req.body, { httpMetadata: { contentType: type } });
    const r = await env.DB.prepare('INSERT INTO media (entry_id, key, type, bytes, created_ts) VALUES (?,?,?,?,?) RETURNING id')
      .bind(Number(mm[1]), key, type, obj.size, now()).first();
    return json({ id: r.id, key }, 201);
  }
  if ((mm = /^\/api\/media\/(\d+)$/.exec(p)) && m === 'DELETE') {
    const r = await env.DB.prepare('SELECT key FROM media WHERE id = ?').bind(Number(mm[1])).first();
    if (r) { await env.MEDIA.delete(r.key); await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(Number(mm[1])).run(); }
    return json({ ok: true });
  }
  return bad('not found', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      if (url.pathname.startsWith('/media/')) return await serveMedia(req, env, decodeURIComponent(url.pathname.slice(7)));
      return env.ASSETS.fetch(req);
    } catch (e) {
      return bad(e.message || 'error', /required|range|must|bad|unknown/.test(e.message) ? 400 : 500);
    }
  },
  async scheduled(_ev, env) {
    await advanceStatuses(env.DB, now());
    // Keep the live packet small: nothing else to tidy, readings are kept for the algorithm work.
  },
};

export { sessionEnd };
