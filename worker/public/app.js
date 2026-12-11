// Biltong Box site: live chamber view, telemetry, drying sessions and diary.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (x, d = 1) => (x == null || Number.isNaN(x) ? '–' : Number(x).toFixed(d));
const COLORS = { front: '#ffb347', mid: '#3fe0b8', back: '#b07bff', out: '#8fa3ad', avg: '#ffffff', water: '#5aa9ff', hot: '#ff5a3c', air: '#b07bff' };
const NAMES = { front: 'Front · low', mid: 'Middle', back: 'Back · high', out: 'Ambient' };

// ---------- api (editing is open: no admin token) ----------
document.body.classList.add('admin');
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.json !== undefined) { headers['content-type'] = 'application/json'; opts.body = JSON.stringify(opts.json); }
  const r = await fetch(path, { ...opts, headers });
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw new Error(data?.error || r.statusText);
  return data;
}

// ---------- psychrometrics (same as the Worker) ----------
const svp = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
const absHum = (t, rh) => (t == null || rh == null ? null : (216.7 * (rh / 100) * svp(t)) / (273.15 + t));
const airflow = (r) => {
  const one = (m3h, n, rpmMax, rpm, pct) => Math.max(0, Math.min(1.3, rpm > 0 ? rpm / rpmMax : (pct || 0) / 100)) * m3h * n * 0.45;
  return one(10, 1, 6000, r.rpm1, r.fan1) + one(100, 3, 1800, r.rpm2, r.fan2);
};

// ---------- charts ----------
const tip = $('#tip');
function chart(host, cfg) {
  const wrap = document.createElement('div');
  if (cfg.legend !== false) wrap.innerHTML = `<div class="legend">${cfg.series.map((s) => `<span><b style="background:${s.c}"></b>${esc(s.label)}</span>`).join('')}${cfg.band ? `<span><b style="background:${cfg.band.c};height:8px;opacity:.5"></b>${esc(cfg.band.label)}</span>` : ''}</div>`;
  const box = document.createElement('div'); box.className = 'chart'; box.style.height = (cfg.h || 190) + 'px';
  box.innerHTML = `<canvas></canvas><div class="ttl">${esc(cfg.title)}</div>`;
  wrap.appendChild(box); host.appendChild(wrap);
  const cv = $('canvas', box), ctx = cv.getContext('2d');
  const rows = cfg.rows;
  const pad = { l: 44, r: 12, t: 18, b: 22 };
  let W = 0, H = 0, x0, x1, y0, y1, hover = null;
  const vals = [];
  for (const r of rows) for (const s of cfg.series) { const v = s.f ? s.f(r) : r[s.k]; if (v != null) vals.push(v); }
  if (cfg.band) for (const r of rows) for (const k of [cfg.band.lo, cfg.band.hi]) if (r[k] != null && r.drying > 0.5) vals.push(r[k]);
  y0 = vals.length ? Math.min(...vals) : 0; y1 = vals.length ? Math.max(...vals) : 1;
  if (cfg.min != null) y0 = Math.min(y0, cfg.min); if (cfg.max != null) y1 = Math.max(y1, cfg.max);
  const padY = (y1 - y0) * 0.1 || 1; y0 -= padY; y1 += padY;
  x0 = cfg.from ?? rows[0]?.ts; x1 = cfg.to ?? rows[rows.length - 1]?.ts;
  const X = (t) => pad.l + ((t - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - y0) / (y1 - y0 || 1)) * (H - pad.t - pad.b);
  const gap = (cfg.bucket || 60) * 3;
  function draw() {
    const dpr = devicePixelRatio || 1, rc = box.getBoundingClientRect(); W = rc.width; H = rc.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = '#4d6669'; ctx.strokeStyle = 'rgba(120,255,230,.07)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const v = y0 + ((y1 - y0) * i) / 4, y = Y(v); ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke(); ctx.fillText(v.toFixed(cfg.dec ?? 0), 4, y + 3); }
    // time axis: local midnights / hours
    const span = x1 - x0, stepH = span > 5 * 86400 ? 24 : span > 2 * 86400 ? 12 : span > 86400 / 2 ? 3 : 1;
    const d = new Date(x0 * 1000); d.setMinutes(0, 0, 0);
    for (let t = d.getTime() / 1000; t <= x1; t += 3600) {
      const dd = new Date(t * 1000); if (dd.getHours() % stepH) continue; if (t < x0) continue;
      const x = X(t); ctx.strokeStyle = dd.getHours() === 0 ? 'rgba(120,255,230,.16)' : 'rgba(120,255,230,.05)';
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke();
      ctx.fillText(dd.getHours() === 0 ? dd.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : `${String(dd.getHours()).padStart(2, '0')}h`, x + 3, H - 6);
    }
    // shaded spans (heater on, night)
    for (const sp of cfg.spans || []) {
      ctx.fillStyle = sp.c;
      for (let i = 0; i < rows.length; i++) if (sp.f(rows[i])) { const a = X(rows[i].ts), b = X((rows[i + 1]?.ts ?? rows[i].ts + (cfg.bucket || 60))); ctx.fillRect(a, sp.top ? pad.t : H - pad.b - 5, Math.max(1, b - a), sp.top ? H - pad.t - pad.b : 5); }
    }
    // target band
    if (cfg.band) {
      ctx.fillStyle = cfg.band.c; ctx.globalAlpha = 0.13;
      for (let i = 0; i < rows.length - 1; i++) {
        const r = rows[i]; if (r.drying < 0.5 || r[cfg.band.lo] == null) continue;
        const a = X(r.ts), b = X(rows[i + 1].ts); ctx.fillRect(a, Y(r[cfg.band.hi]), b - a + 0.5, Y(r[cfg.band.lo]) - Y(r[cfg.band.hi]));
      }
      ctx.globalAlpha = 1;
    }
    for (const s of cfg.series) {
      ctx.strokeStyle = s.c; ctx.lineWidth = s.w || 1.6; ctx.setLineDash(s.dash || []); ctx.beginPath();
      let pen = false, prev = null;
      for (const r of rows) {
        const v = s.f ? s.f(r) : r[s.k];
        if (v == null || (prev != null && r.ts - prev > gap)) { pen = false; }
        if (v == null) { prev = r.ts; continue; }
        const x = X(r.ts), y = Y(v); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; prev = r.ts;
      }
      if (s.glow) { ctx.shadowColor = s.c; ctx.shadowBlur = 8; }
      ctx.stroke(); ctx.shadowBlur = 0; ctx.setLineDash([]);
      if (s.fill) { ctx.lineTo(X(rows[rows.length - 1].ts), H - pad.b); ctx.lineTo(X(rows[0].ts), H - pad.b); ctx.closePath(); const g = ctx.createLinearGradient(0, pad.t, 0, H); g.addColorStop(0, s.c + '55'); g.addColorStop(1, s.c + '00'); ctx.fillStyle = g; ctx.fill(); }
    }
    if (hover != null) {
      const r = rows[hover], x = X(r.ts);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke();
      for (const s of cfg.series) { const v = s.f ? s.f(r) : r[s.k]; if (v == null) continue; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(x, Y(v), 3.5, 0, 7); ctx.fill(); }
    }
  }
  box.addEventListener('pointermove', (e) => {
    if (!rows.length) return;
    const rc = box.getBoundingClientRect(), t = x0 + ((e.clientX - rc.left - pad.l) / (W - pad.l - pad.r)) * (x1 - x0);
    let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; rows[m].ts < t ? (lo = m) : (hi = m); }
    hover = Math.abs(rows[lo].ts - t) < Math.abs(rows[hi].ts - t) ? lo : hi; draw();
    const r = rows[hover];
    tip.innerHTML = `<div class="t">${new Date(r.ts * 1000).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</div>` +
      cfg.series.map((s) => { const v = s.f ? s.f(r) : r[s.k]; return `<div><span style="color:${s.c}">■</span> ${esc(s.label)}: <b>${f1(v, cfg.dec ?? 1)}</b> ${cfg.unit || ''}</div>`; }).join('') +
      (cfg.band && r.drying > 0.5 && r[cfg.band.lo] != null ? `<div class="muted">target ${f1(r[cfg.band.lo], 0)}–${f1(r[cfg.band.hi], 0)} ${cfg.unit || ''}</div>` : '') +
      (r.heater > 0.05 ? `<div style="color:var(--hot)">heater ${Math.round(r.heater * 100)} %</div>` : '');
    tip.style.display = 'block';
    const tx = Math.min(innerWidth - 200, e.clientX + 16); tip.style.left = tx + 'px'; tip.style.top = e.clientY + 16 + 'px';
  });
  box.addEventListener('pointerleave', () => { hover = null; tip.style.display = 'none'; draw(); });
  new ResizeObserver(draw).observe(box);
  draw();
}

function telemetry(host, rows, from, to, bucket) {
  host.innerHTML = '';
  if (!rows.length) { host.innerHTML = '<div class="empty"><b>No readings in this window</b>The box posts one reading a minute once it is online.</div>'; return; }
  const base = { rows, from, to, bucket };
  const heatSpan = { c: 'rgba(255,90,60,.55)', f: (r) => r.heater > 0.5 };
  chart(host, { ...base, title: 'Temperature °C', unit: '°C', dec: 1, spans: [heatSpan],
    band: { lo: 't_min', hi: 't_max', c: '#ffb347', label: 'Target band' },
    series: [{ k: 't_front', c: COLORS.front, label: 'Front · low' }, { k: 't_mid', c: COLORS.mid, label: 'Middle' }, { k: 't_back', c: COLORS.back, label: 'Back · high' },
      { k: 't_out', c: COLORS.out, label: 'Ambient', dash: [4, 4] }, { k: 't_avg', c: '#fff', label: 'Average', w: 2.2, glow: true }] });
  chart(host, { ...base, title: 'Humidity %RH', unit: '%', dec: 0,
    band: { lo: 'h_min', hi: 'h_max', c: '#5aa9ff', label: 'Target band' },
    series: [{ k: 'h_front', c: COLORS.front, label: 'Front · low' }, { k: 'h_mid', c: COLORS.mid, label: 'Middle' }, { k: 'h_back', c: COLORS.back, label: 'Back · high' },
      { k: 'h_out', c: COLORS.out, label: 'Ambient', dash: [4, 4] }, { k: 'h_avg', c: '#fff', label: 'Average', w: 2.2, glow: true }] });
  chart(host, { ...base, title: 'Fans % · heater', unit: '%', dec: 0, min: 0, max: 100, h: 150, spans: [{ ...heatSpan, top: true, c: 'rgba(255,90,60,.12)' }],
    series: [{ k: 'fan2', c: '#3fe0b8', label: 'Fan 2 · 3×120 mm top', fill: true }, { k: 'fan1', c: '#b07bff', label: 'Fan 1 · 40 mm back' }] });
  chart(host, { ...base, title: 'Absolute humidity g/m³ · moisture out g/h', unit: '', dec: 1, h: 160,
    series: [{ f: (r) => absHum(r.t_avg, r.h_avg), c: '#5aa9ff', label: 'Inside g/m³', w: 2 }, { f: (r) => absHum(r.t_out, r.h_out), c: COLORS.out, label: 'Outside g/m³', dash: [4, 4] },
      { f: (r) => { const a = absHum(r.t_avg, r.h_avg), b = absHum(r.t_out, r.h_out); return a == null || b == null ? null : Math.max(0, a - b) * airflow(r); }, c: '#ffb347', label: 'Moisture out g/h', fill: true }] });
}

// ---------- 3D ----------
let box3d = null;
const tags = { front: $('#tag-front'), mid: $('#tag-mid'), back: $('#tag-back'), out: $('#tag-out') };
async function init3d() {
  try {
    const { createBox } = await import('./box3d.js');
    box3d = createBox($('#c3d'), { labels: tags, onModel: showModel });
    $('#stage').classList.add('ready');
    if (lastLive) applyLive(lastLive);
  } catch (e) { console.error(e); $('.boot').textContent = '3D VIEW UNAVAILABLE ON THIS DEVICE'; }
}
const toggles = { holo: false, doors: false, lid: false, flow: true, fast: false };
let viewMode = 'rh', modelInfo = null;
$('#chips').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !box3d) return;
  if (b.dataset.view) { box3d.focus(b.dataset.view); return; }
  if (b.dataset.mode) {
    viewMode = b.dataset.mode; $$('[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
    box3d.setMode(viewMode); if (lastLive) applyLive(lastLive); return;
  }
  if (b.dataset.tog) {
    const k = b.dataset.tog; toggles[k] = !toggles[k]; b.classList.toggle('on', toggles[k]);
    if (k === 'fast') { b.textContent = toggles.fast ? '5× speed' : '1× real time'; box3d.setSpeed(toggles.fast ? 5 : 1); return; }
    ({ holo: (v) => box3d.setHolo(v), doors: (v) => box3d.setDoors(v), lid: (v) => box3d.setLid(v), flow: (v) => box3d.setFlow(v) })[k](toggles[k]);
  }
});
function showModel(m) {
  modelInfo = m;
  const unit = m.mode === 't' ? '°C' : '%';
  $('#legend3d').style.display = m.mode === 'off' ? 'none' : '';
  if (m.mode === 'off') return;
  $('#lg-title').textContent = m.mode === 't' ? 'Air temperature · modelled field' : 'Relative humidity · modelled field';
  $('#lg-bar').style.background = `linear-gradient(90deg, ${m.ramp.map((c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`).join(',')})`;
  const [lo, hi] = m.range;
  $('#lg-lo').textContent = `${f1(lo, 1)}${unit}`; $('#lg-mid').textContent = `${f1((lo + hi) / 2, 1)}`; $('#lg-hi').textContent = `${f1(hi, 1)}${unit}`;
  $('#lg-fit').innerHTML = m.ok && m.fit
    ? `Matches the 3 inside sensors exactly · physics-only fit off by <b>${f1(m.fit.rms, 2)} ${m.mode === 't' ? '°C' : 'g/m³'}</b> · mixing K <b>${m.fit.K.toExponential(1)}</b> m²/s · source: ${m.mode === 't' ? m.fit.source : 'meat zone'}`
    : 'Needs 2+ inside sensors and the ambient sensor';
  $('#lg-flow').innerHTML = m.q_m3h > 0.05
    ? `Q <b>${f1(m.q_m3h, 0)} m³/h</b> · vents <b>${f1(m.v_hole, 2)} m/s</b> · chamber <b>${f1(m.v_chamber * 100, 1)} cm/s</b><br>transit <b>${f1(m.transit_s, 0)} s</b> · air renewed every <b>${f1(m.renewal_s, 0)} s</b>`
    : 'Fans stopped: no forced flow';
}

// ---------- live ----------
let lastLive = null;
function ago(s) { if (s == null) return '–'; if (s < 90) return `${Math.round(s)} s`; if (s < 5400) return `${Math.round(s / 60)} min`; if (s < 172800) return `${Math.round(s / 3600)} h`; return `${Math.round(s / 86400)} d`; }
function applyLive(L) {
  lastLive = L;
  const r = L.reading, d = L.derived || {}, plan = L.plan, s = L.session;
  const online = r && L.age_s < 180;
  const conn = $('#conn'); conn.className = 'pill ' + (online ? 'ok' : r ? 'bad' : 'warn');
  conn.textContent = online ? 'LIVE' : r ? `OFFLINE · ${ago(L.age_s)}` : 'NO DATA YET';
  if (!r) return;
  $('#h-t').innerHTML = `${f1(r.t_avg)}<small>°C</small>`;
  $('#h-h').innerHTML = `${f1(r.h_avg, 0)}<small> %RH</small>`;
  const phase = plan?.phase;
  $('#h-kicker').textContent = s && plan?.drying ? `${s.name.toUpperCase()} · ${phase === 'day' ? '☀ DAY' : '☾ NIGHT'}` : 'CHAMBER CLIMATE';
  const CTRL = ['', 'humid outside air: heater at its limit', 'dry outside air: below target with the heater off', 'max temperature: heater off', 'no inside reading'];
  $('#h-sub').innerHTML = r.drying && r.rh_mode
    ? `Holding <b>${f1(r.h_target, 1)} %RH</b> · heater <b>${f1(r.duty, 0)} %</b> · fan 2 <b>${f1(r.f2_set, 0)} %</b>${r.f1_trial ? ' · fan 1 trial' : ''}.<br>Ambient ${f1(r.t_out)} °C · ${f1(r.h_out, 0)} %.${r.ctrl ? ` <span style="color:var(--heat)">${CTRL[r.ctrl] || ''}</span>` : ''}`
    : r.drying
    ? `Holding <b>${f1(r.t_min, 1)}–${f1(r.t_max, 1)} °C</b>, humidity <b>${f1(r.h_min, 0)}–${f1(r.h_max, 0)} %</b>.<br>Ambient ${f1(r.t_out)} °C · ${f1(r.h_out, 0)} %. ${r.humid ? '<span style="color:var(--water)">Humid mode: extracting hard.</span>' : ''}`
    : `Drying is off. Fan 1 keeps the air moving.<br>Ambient ${f1(r.t_out)} °C · ${f1(r.h_out, 0)} %.`;
  // progress ring
  const arc = $('#ring-arc');
  if (s && plan) {
    const p = Math.max(0, Math.min(1, (L.now - s.start_ts) / (s.end_ts - s.start_ts)));
    arc.setAttribute('stroke-dasharray', `${(p * 326.7).toFixed(1)} 999`);
    const day = Math.floor((L.now - s.start_ts) / 86400) + 1;
    $('#ring-v').textContent = plan.drying ? `D${day}` : 'DONE';
    $('#ring-l').textContent = plan.drying ? `OF ${s.days}` : 'SESSION';
    $('#ring-sub').innerHTML = plan.drying ? `${ago(s.end_ts - L.now)} to go<br><a href="#/session/${s.id}" style="pointer-events:auto">open diary →</a>` : '';
  } else {
    arc.setAttribute('stroke-dasharray', '0 999');
    $('#ring-v').textContent = '—'; $('#ring-l').textContent = 'NO SESSION';
    $('#ring-sub').innerHTML = L.next ? `next: ${esc(L.next.name)}<br>${new Date(L.next.start_ts * 1000).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
  }
  $('#m-flow').innerHTML = `${f1(d.airflow_m3h, 0)}<small> m³/h</small>`;
  $('#m-ach').innerHTML = `${f1(d.air_changes_h, 0)}<small> /h</small>`;
  $('#m-water').innerHTML = `${f1(d.water_gph, 1)}<small> g/h</small>`;
  $('#m-f2').innerHTML = `${f1(r.fan2, 0)}<small>% · ${f1(r.rpm2, 0)} rpm</small>`;
  $('#m-f1').innerHTML = `${f1(r.fan1, 0)}<small>% · ${f1(r.rpm1, 0)} rpm</small>`;
  $('#m-heat').innerHTML = `<span class="on-dot ${r.heater ? 'heat' : ''}"></span>${r.heater ? 'ON' : 'OFF'}`;
  for (const k of ['front', 'mid', 'back', 'out']) {
    const t = r[`t_${k}`], h = r[`h_${k}`];
    const mv = box3d?.sampleModel(k);
    $('b', tags[k]).innerHTML = t == null ? 'no signal' : `${f1(t)}° · <em>${f1(h, 0)}%</em>` + (mv != null ? `<i>model ${f1(mv, 1)}${viewMode === 't' ? '°' : '%'}</i>` : '');
  }
  // tiles
  $('#k-in').innerHTML = `${f1(r.t_avg)}<small>°C</small> ${f1(r.h_avg, 0)}<small>%</small>`;
  $('#k-in-s').textContent = `${f1(d.ah_in, 1)} g/m³ water in the air`;
  const pos = r.drying && r.t_min != null ? (r.t_avg - (r.t_min - 3)) / (r.t_max - r.t_min + 6) : 0;
  $('#k-in-b').style.width = `${Math.max(0, Math.min(1, pos)) * 100}%`;
  $('#k-out').innerHTML = `${f1(r.t_out)}<small>°C</small> ${f1(r.h_out, 0)}<small>%</small>`;
  $('#k-out-s').textContent = `${f1(d.ah_out, 1)} g/m³ · Δ ${f1((d.ah_in ?? NaN) - (d.ah_out ?? NaN), 1)} g/m³ vs inside`;
  $('#k-dew').innerHTML = `${f1(d.dew_in)}<small>°</small> / ${f1(d.dew_out)}<small>°</small>`;
  $('#k-dew-s').textContent = d.dew_in != null && r.t_out != null && d.dew_in > r.t_out - 1 ? '⚠ Condensation risk on cold glass' : 'Glass stays dry';
  $('#k-vpd').innerHTML = `${f1(d.vpd_in, 2)}<small> kPa</small>`;
  $('#k-vpd-s').textContent = d.vpd_in == null ? '–' : d.vpd_in < 0.6 ? 'Gentle: slow surface drying' : d.vpd_in < 1.2 ? 'Steady drying' : 'Aggressive: watch for case hardening';
  // distribution
  const pts = [['back', 40, 40], ['mid', 110, 115], ['front', 180, 190]];
  const avgT = r.t_avg;
  $('#dist-svg').innerHTML = `
    <rect x="10" y="10" width="200" height="210" rx="6" fill="none" stroke="rgba(120,255,230,.25)"/>
    <text x="110" y="228" fill="#4d6669" font-size="9" text-anchor="middle" font-family="monospace">FRONT GLASS →</text>
    <circle cx="60" cy="214" r="10" fill="none" stroke="#5aa9ff" stroke-dasharray="2 2"/><circle cx="160" cy="214" r="10" fill="none" stroke="#5aa9ff" stroke-dasharray="2 2"/>
    <rect x="70" y="4" width="80" height="6" fill="#3fe0b8" opacity=".6"/>
    ${pts.map(([k, x, y]) => { const t = r[`t_${k}`]; const dv = t == null || avgT == null ? 0 : t - avgT; const c = COLORS[k];
      return `<circle cx="${x}" cy="${y}" r="${14 + Math.min(14, Math.abs(dv) * 8)}" fill="${c}" opacity=".12"/><circle cx="${x}" cy="${y}" r="5" fill="${c}"/>
        <text x="${x}" y="${y - 12}" fill="${c}" font-size="11" text-anchor="middle" font-family="monospace">${f1(t)}°</text>`; }).join('')}
    <path d="M60 205 C 60 150, 110 140, 110 120 S 110 40, 110 14" stroke="#3fe0b8" stroke-width="1" fill="none" stroke-dasharray="3 4" opacity=".6"/>
    <path d="M160 205 C 160 150, 110 140, 110 120" stroke="#3fe0b8" stroke-width="1" fill="none" stroke-dasharray="3 4" opacity=".6"/>`;
  $('#dist-t').innerHTML = ['front', 'mid', 'back', 'out'].map((k) => {
    const t = r[`t_${k}`], h = r[`h_${k}`], dv = t == null || avgT == null || k === 'out' ? null : t - avgT;
    return `<tr><td><span class="sw" style="background:${COLORS[k]}"></span>${NAMES[k]}</td><td>${f1(t)}</td><td>${f1(h, 0)}</td><td style="color:${dv == null ? 'inherit' : dv > 0 ? 'var(--heat)' : 'var(--water)'}">${dv == null ? '' : (dv > 0 ? '+' : '') + f1(dv)}</td></tr>`;
  }).join('');
  $('#dist-note').textContent = d.spread_t == null ? '' : d.spread_t < 1 ? `Even: ${f1(d.spread_t)} °C top-to-bottom spread.` : d.spread_t < 2.5 ? `Spread ${f1(d.spread_t)} °C: normal stratification — rotate rods daily for even drying.` : `Spread ${f1(d.spread_t)} °C: uneven. More airflow or rotate the meat more often.`;
  // control card
  $('#c-mode').textContent = r.manual ? 'Manual (local page)' : r.drying ? (s && plan?.drying ? 'Session schedule' : 'Box settings') : 'Idle';
  $('#c-phase').textContent = plan?.drying ? (phase === 'day' ? '☀ Day' : '☾ Night') : '–';
  $('#c-tband').textContent = `${f1(r.t_min)} – ${f1(r.t_max)} °C`;
  $('#c-hband').textContent = `${f1(r.h_min, 0)} – ${f1(r.h_max, 0)} %`;
  $('#c-status').textContent = L.raw?.status || '';
  $('#c-fw').textContent = `Firmware ${r.fw || '–'} · Wi-Fi ${r.rssi ?? '–'} dBm · last reading ${ago(L.age_s)} ago`;
  if (box3d) box3d.update({
    t: { front: r.t_front, mid: r.t_mid, back: r.t_back, out: r.t_out }, h: { front: r.h_front, mid: r.h_mid, back: r.h_back, out: r.h_out },
    fan1: r.fan1 || 0, fan2: r.fan2 || 0, rpm1: r.rpm1 || 0, rpm2: r.rpm2 || 0, heater: !!r.heater, humid: !!r.humid,
    flow1: airflow({ ...r, fan2: 0, rpm2: 0 }), flow2: airflow({ ...r, fan1: 0, rpm1: 0 }),
    tLo: r.drying && r.t_min != null ? r.t_min : Math.min(r.t_out ?? 15, r.t_avg ?? 15) - 2, tHi: r.drying && r.t_max != null ? r.t_max : Math.max(r.t_out ?? 25, r.t_avg ?? 25) + 2,
  });
}
async function pollLive() { try { applyLive(await api('/api/live')); } catch (e) { $('#conn').className = 'pill bad'; $('#conn').textContent = 'API ERROR'; } }
let rangeH = 24;
async function loadTelemetry() {
  const to = Math.floor(Date.now() / 1000) + 60, from = to - rangeH * 3600;
  try { const d = await api(`/api/readings?from=${from}&to=${to}&points=900`); telemetry($('#charts-live'), d.rows, from, to, d.bucket); } catch (e) { $('#charts-live').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
$('#range').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#range button').forEach((x) => x.classList.toggle('on', x === b)); rangeH = Number(b.dataset.h); loadTelemetry(); });

// ---------- sessions ----------
const PRESETS = {
  first: { days: 6, day_from: '07:00', night_from: '19:00', day_h: 60, night_h: 50, t_cap: 30, heat_max: 90, fan1_min: 20, fan2_min: 30, h_band: 3 },
};
const form = $('#new-form');
$('#new-btn').onclick = () => {
  form.classList.remove('hidden');
  const d = new Date(Date.now() + 10 * 60000); d.setSeconds(0, 0);
  form.start.value = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  form.scrollIntoView({ behavior: 'smooth' });
};
$('#new-cancel').onclick = () => form.classList.add('hidden');
$$('[data-preset]', form).forEach((b) => (b.onclick = () => { for (const [k, v] of Object.entries(PRESETS[b.dataset.preset])) form[k].value = v; }));
form.onsubmit = async (e) => {
  e.preventDefault(); $('#new-err').textContent = '';
  const fd = Object.fromEntries(new FormData(form));
  const body = { name: fd.name, meat: fd.meat || null, cut: fd.cut || null, recipe: fd.recipe || null, tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    start_ts: Math.floor(new Date(fd.start).getTime() / 1000), day_from: fd.day_from, night_from: fd.night_from, mode: 'rh' };
  for (const k of ['days', 'day_h', 'night_h', 't_cap', 'heat_max', 'fan1_min', 'fan2_min', 'h_band', 'weight_start_g']) if (fd[k] !== '') body[k] = Number(fd[k]);
  try { const r = await api('/api/sessions', { method: 'POST', json: body }); form.reset(); form.classList.add('hidden'); location.hash = `#/session/${r.id}`; }
  catch (err) { $('#new-err').textContent = err.message; }
};
const fmtDate = (ts) => new Date(ts * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function showSessions() {
  const host = $('#slist'); host.innerHTML = '<p class="muted">Loading…</p>';
  try {
    const { sessions } = await api('/api/sessions');
    host.innerHTML = sessions.length ? sessions.map((s) => `
      <a class="card scard" href="#/session/${s.id}">
        <div class="cover" style="${s.cover ? `background-image:url('/media/${encodeURI(s.cover)}')` : ''}"></div>
        <div class="body">
          <div class="row between"><span class="status ${s.status}">${s.status}</span><span class="muted small num">${s.days} d</span></div>
          <h3 style="margin-top:10px">${esc(s.name)}</h3>
          <div class="muted small">${esc([s.meat, s.cut].filter(Boolean).join(' · '))}</div>
          <div class="muted small num" style="margin-top:6px">${fmtDate(s.start_ts)} → ${fmtDate(s.end_ts)}</div>
          <div class="small num" style="margin-top:8px">${s.mode === 'rh' ? `<span style="color:var(--heat)">☀ ${s.day_h}%</span> &nbsp; <span style="color:var(--water)">☾ ${s.night_h}%</span> &nbsp; <span class="muted">≤ ${s.t_cap}°</span>`
  : `<span style="color:var(--heat)">☀ ${s.day_t_lo}–${s.day_t_hi}° · ${s.day_h}%</span> &nbsp; <span style="color:var(--water)">☾ ${s.night_t_lo}–${s.night_t_hi}° · ${s.night_h}%</span>`}</div>
          ${s.weight_start_g && s.weight_end_g ? `<div class="small" style="margin-top:6px">Yield <b class="num">${Math.round((s.weight_end_g / s.weight_start_g) * 100)}%</b></div>` : ''}
        </div></a>`).join('')
      : '<div class="card empty" style="grid-column:1/-1"><b>No sessions yet</b>Tap + New session to plan your first batch.</div>';
  } catch (e) { host.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

function scheduleBar(s) {
  const span = s.end_ts - s.start_ts, segs = [];
  const tz = s.tz;
  const hm = (x) => { const [a, b] = x.split(':').map(Number); return a * 60 + b; };
  const dF = hm(s.day_from), nF = hm(s.night_from);
  const minutesAt = (ts) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts * 1000)); return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value); };
  const isDay = (ts) => { const m = minutesAt(ts); return dF < nF ? m >= dF && m < nF : m >= dF || m < nF; };
  const step = 900; let cur = isDay(s.start_ts), from = s.start_ts;
  for (let t = s.start_ts + step; t <= s.end_ts; t += step) { const v = isDay(t); if (v !== cur || t + step > s.end_ts) { segs.push([cur, (t - from) / span]); from = t; cur = v; } }
  const now = Date.now() / 1000, p = (now - s.start_ts) / span;
  const days = Array.from({ length: Math.floor(s.days) }, (_, i) => i).map((i) => `<span class="d" style="left:${((i * 86400) / span) * 100}%">D${i + 1}</span>`).join('');
  return `<div class="timeline">${segs.map(([d, w]) => `<i style="width:${w * 100}%;background:${d ? 'linear-gradient(180deg,rgba(255,179,71,.45),rgba(255,179,71,.15))' : 'linear-gradient(180deg,rgba(90,169,255,.35),rgba(90,169,255,.1))'}"></i>`).join('')}${days}${p > 0 && p < 1 ? `<span class="now" style="left:${p * 100}%"></span>` : ''}</div>`;
}

const KINDS = { prep: '🔪 Prep', technique: '🧂 Technique', check: '👁 Check', weight: '⚖ Weight', result: '🏁 Result', note: '✎ Note', ai: '🤖 Claude' };
const KIND_HINT = {
  prep: ['Cut, trimmed, spiced', 'Cut, thickness, spice mix, vinegar dip, time in the marinade…'],
  technique: ['What you tried', 'Hanging method, spacing, anything done differently…'],
  check: ['Checked the meat', 'Feel, colour, smell, surface dry or tacky, how far through…'],
  weight: ['Weighed', 'Optional note'],
  result: ['Finished', 'Texture, taste, salt, too wet or too dry, what to change next time…'],
  note: ['Note', 'Anything worth remembering…'],
};
function toast(msg, bad) {
  const t = document.createElement('div'); t.className = `toast${bad ? ' bad' : ''}`; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
}
async function showSession(id) {
  const v = $('#v-session'); v.innerHTML = '<p class="muted sec">Loading…</p>';
  let data;
  try { data = await api(`/api/sessions/${id}`); } catch (e) { v.innerHTML = `<p class="err sec">${esc(e.message)}</p>`; return; }
  const { session: s, entries, stats: st } = data;
  const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
  const weights = entries.filter((e) => e.weight_g).sort((a, b) => a.ts - b.ts);
  const lastW = weights.length ? weights[weights.length - 1].weight_g : s.weight_end_g;
  const lossPct = s.weight_start_g && lastW ? 1 - lastW / s.weight_start_g : null;
  const live = s.status === 'active' || s.status === 'planned';
  const draftKey = `bb_draft_${s.id}`;
  const draft = JSON.parse(localStorage.getItem(draftKey) || '{}');
  v.innerHTML = `
    <div class="sec">
      <a href="#/sessions" class="small">← all sessions</a>
      <div class="row between" style="margin-top:10px;align-items:flex-end">
        <div><div class="kicker">${esc([s.meat, s.cut].filter(Boolean).join(' · ') || 'Drying session')}</div>
          <h1 style="margin-top:6px">${esc(s.name)} <span class="status ${s.status}" style="font-size:.55rem;vertical-align:middle">${s.status}</span></h1>
          <div class="muted num small" style="margin-top:4px">${fmtDate(s.start_ts)} → ${fmtDate(s.end_ts)} · ${s.days} days</div></div>
        <div class="row"><a class="btn ghost" href="/api/export.csv?session=${s.id}">Download data</a>
          ${live ? `<button class="btn danger" id="s-stop">${s.status === 'active' ? 'End now' : 'Cancel'}</button>` : ''}</div>
      </div>
    </div>
    <div class="card sec">${scheduleBar(s)}</div>
    <div class="grid g4 sec">
      <div class="card tile"><div class="k">Weight loss</div><div class="v num">${pct(lossPct)}</div><div class="s">${s.weight_start_g ? `${Math.round(s.weight_start_g)} g → ${lastW ? Math.round(lastW) + ' g' : 'weigh daily'}` : 'add the wet weight below'}</div></div>
      <div class="card tile"><div class="k">Water removed (est.)</div><div class="v num">${st.water_g == null ? '–' : Math.round(st.water_g)}<small> g</small></div><div class="s">from airflow × humidity</div></div>
      <div class="card tile"><div class="k">On target RH</div><div class="v num">${pct(st.h_in_band)}</div><div class="s">share of time within ± ${s.h_band} %</div></div>
      <div class="card tile"><div class="k">Inside spread</div><div class="v num">${f1(st.spread_t_avg)}<small>°C avg</small></div><div class="s">max ${f1(st.spread_t_max)} °C between sensors</div></div>
    </div>

    <div class="card sec composer" id="composer">
      <h2>Add to the diary</h2>
      <div class="kinds" id="e-kinds">${Object.entries(KINDS).filter(([k]) => k !== 'ai').map(([k, l]) => `<button type="button" class="chip ${k === (draft.kind || 'prep') ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
      <form id="e-form">
        <div class="grid g2" style="margin-top:14px">
          <label>Title<input name="title" value="${esc(draft.title || '')}"></label>
          <label>When<input name="when" type="datetime-local"></label>
        </div>
        <label style="margin-top:12px">Notes<textarea name="body" rows="5">${esc(draft.body || '')}</textarea></label>
        <div class="grid g2" style="margin-top:12px">
          <label id="w-lab">Weight now (g)<input name="weight_g" type="number" min="0" inputmode="numeric" value="${esc(draft.weight_g || '')}"></label>
          <label>Photos / videos<input name="files" type="file" multiple accept="image/*,video/*"></label>
        </div>
        <div class="thumbs" id="e-thumbs"></div>
        <div class="upl" style="margin-top:10px"><i id="e-prog"></i></div>
        <div class="row" style="margin-top:12px"><button class="btn" id="e-save">Save to diary</button><span class="muted small" id="e-draft">${draft.body || draft.title ? 'Draft restored' : 'Drafts are kept while you type'}</span><span class="err" id="e-err"></span></div>
      </form>
    </div>

    <div class="grid g2 sec" style="align-items:start">
      <div class="card"><h2>Diary</h2>
        <div class="diary">${entries.length ? entries.slice().sort((a, b) => b.ts - a.ts).map((e) => `
          <div class="entry card ${e.kind === 'ai' ? 'ai' : ''}">
            <div class="meta"><span class="kind">${KINDS[e.kind] || e.kind}</span><span>${fmtDate(e.ts)}</span>${e.weight_g ? `<span class="num">${Math.round(e.weight_g)} g</span>` : ''}
              <span class="sp" style="flex:1"></span><button class="iconbtn" data-del-entry="${e.id}" title="Delete entry">✕</button></div>
            ${e.title ? `<h3 style="margin-top:8px">${esc(e.title)}</h3>` : ''}
            ${e.body ? `<div class="txt">${esc(e.body)}</div>` : ''}
            ${e.media.length ? `<div class="media">${e.media.map((m) => `<figure>${m.type.startsWith('video') ? `<video src="/media/${encodeURI(m.key)}" preload="metadata" muted playsinline data-full></video>` : `<img src="/media/${encodeURI(m.key)}" loading="lazy" data-full alt="">`}<button class="iconbtn x" data-del-media="${m.id}">✕</button></figure>`).join('')}</div>` : ''}
          </div>`).join('') : '<p class="muted">Nothing yet. Start with the prep: cut, spice, vinegar, photos.</p>'}</div>
      </div>
      <div>
        <div class="card"><h2>Recipe &amp; verdict <span class="muted small" id="o-state" style="letter-spacing:0;text-transform:none;font-family:inherit"></span></h2>
          <form id="o-form">
            <div class="grid g2"><label>Wet weight (g)<input name="weight_start_g" type="number" min="0" value="${s.weight_start_g ?? ''}"></label><label>Dry weight (g)<input name="weight_end_g" type="number" min="0" value="${s.weight_end_g ?? ''}"></label></div>
            <label style="margin-top:10px">Recipe<textarea name="recipe" rows="4" placeholder="Spice mix, salt, vinegar, marinade time">${esc(s.recipe)}</textarea></label>
            <label style="margin-top:10px">Verdict &amp; lessons<textarea name="notes" rows="4" placeholder="Texture, salt, wet/dry, what to change">${esc(s.notes)}</textarea></label>
            <label style="margin-top:10px">Rating<select name="rating">${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${s.rating === n ? 'selected' : ''}>${n ? '★'.repeat(n) : '—'}</option>`).join('')}</select></label>
            <p class="muted small" style="margin-top:8px">Saves by itself as you type.</p>
          </form>
        </div>
        ${s.mode === 'rh' ? `<div class="card sec"><h2>Box settings</h2>
          <form id="c-form">
            <div class="grid g2">
              <label>Day %RH<input name="day_h" type="number" step="1" min="5" max="95" value="${s.day_h}"></label>
              <label>Night %RH<input name="night_h" type="number" step="1" min="5" max="95" value="${s.night_h}"></label>
              <label>Max °C<input name="t_cap" type="number" step="0.5" min="5" max="45" value="${s.t_cap}"></label>
              <label>Heater max %<input name="heat_max" type="number" step="1" min="10" max="100" value="${s.heat_max}"></label>
              <label>Fan 1 min %<input name="fan1_min" type="number" step="1" min="12" max="100" value="${s.fan1_min}"></label>
              <label>Fan 2 min %<input name="fan2_min" type="number" step="1" min="25" max="100" value="${s.fan2_min}"></label>
            </div>
            <div class="row" style="margin-top:12px"><button class="btn ghost">Apply to the box</button><span class="err" id="c-err"></span></div>
            <p class="muted small" style="margin-top:8px">The box picks changes up within a minute.${s.params ? ` Tuning: <span class="num">${esc(s.params)}</span>` : ''}</p>
          </form></div>` : ''}
      </div>
    </div>
    <div class="card sec"><h2>Telemetry</h2><div id="charts-s" class="charts"></div></div>
    <div class="row sec"><button class="btn danger" id="s-del" title="Delete the session, its diary and media">Delete session</button></div>`;
  const now = Math.floor(Date.now() / 1000), to = Math.min(now + 60, s.end_ts);
  if (s.start_ts < now) api(`/api/readings?from=${s.start_ts}&to=${to}&points=1200`).then((d) => telemetry($('#charts-s'), d.rows, s.start_ts, s.end_ts, d.bucket));
  else $('#charts-s').innerHTML = `<div class="empty"><b>Starts ${fmtDate(s.start_ts)}</b>The box will pick up this schedule automatically.</div>`;

  // ---- diary composer: kind chips, drafts, previews, clear feedback ----
  const ef = $('#e-form');
  let kind = draft.kind || 'prep';
  const setKind = (k) => {
    kind = k; $$('#e-kinds .chip').forEach((c) => c.classList.toggle('on', c.dataset.kind === k));
    const [tt, bp] = KIND_HINT[k]; ef.title.placeholder = tt; ef.body.placeholder = bp;
    $('#w-lab').style.display = k === 'weight' || k === 'check' || k === 'result' ? '' : 'none';
    saveDraft();
  };
  const saveDraft = () => {
    const d = { kind, title: ef.title.value, body: ef.body.value, weight_g: ef.weight_g.value };
    if (d.title || d.body || d.weight_g) { localStorage.setItem(draftKey, JSON.stringify(d)); $('#e-draft').textContent = 'Draft kept on this device'; }
    else localStorage.removeItem(draftKey);
  };
  $('#e-kinds').onclick = (e) => { const c = e.target.closest('[data-kind]'); if (c) setKind(c.dataset.kind); };
  ef.oninput = saveDraft;
  const dd = new Date(); ef.when.value = new Date(dd - dd.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  ef.files.onchange = () => {
    $('#e-thumbs').innerHTML = [...ef.files.files].map((f) => f.type.startsWith('image') ? `<img src="${URL.createObjectURL(f)}" alt="">` : `<span class="vid">🎬 ${esc(f.name)}</span>`).join('');
  };
  setKind(kind);
  ef.onsubmit = async (e) => {
    e.preventDefault(); $('#e-err').textContent = '';
    const fd = new FormData(ef), files = [...ef.files.files];
    if (!fd.get('title') && !fd.get('body') && !fd.get('weight_g') && !files.length) { $('#e-err').textContent = 'Write something, add a weight or a photo first'; return; }
    const btn = $('#e-save'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const r = await api(`/api/sessions/${s.id}/entries`, { method: 'POST', json: { kind, title: fd.get('title') || KIND_HINT[kind][0], body: fd.get('body'),
        weight_g: fd.get('weight_g') ? Number(fd.get('weight_g')) : undefined, ts: Math.floor(new Date(fd.get('when')).getTime() / 1000) } });
      for (let i = 0; i < files.length; i++) { btn.textContent = `Uploading ${i + 1}/${files.length}…`; await upload(r.id, files[i], (p) => ($('#e-prog').style.width = `${((i + p) / files.length) * 100}%`)); }
      localStorage.removeItem(draftKey); toast('Saved to the diary'); showSession(id);
    } catch (err) { $('#e-err').textContent = `Not saved: ${err.message}. Your text is kept, try again.`; btn.disabled = false; btn.textContent = 'Save to diary'; }
  };

  // ---- recipe & verdict: autosave ----
  const of = $('#o-form'); let oTimer;
  const oSave = async () => {
    const fd = Object.fromEntries(new FormData(of)); const body = { recipe: fd.recipe, notes: fd.notes, rating: Number(fd.rating) };
    for (const k of ['weight_start_g', 'weight_end_g']) if (fd[k] !== '') body[k] = Number(fd[k]);
    $('#o-state').textContent = 'saving…';
    try { await api(`/api/sessions/${s.id}`, { method: 'PATCH', json: body }); $('#o-state').textContent = '✓ saved'; }
    catch (err) { $('#o-state').textContent = `not saved: ${err.message}`; }
  };
  of.oninput = () => { clearTimeout(oTimer); $('#o-state').textContent = '…'; oTimer = setTimeout(oSave, 800); };
  of.onsubmit = (e) => { e.preventDefault(); oSave(); };

  // ---- box settings ----
  const cf = $('#c-form');
  if (cf) cf.onsubmit = async (e) => {
    e.preventDefault(); $('#c-err').textContent = '';
    const fd = Object.fromEntries(new FormData(cf)), body = {};
    for (const [k, x] of Object.entries(fd)) body[k] = Number(x);
    body.day_t_hi = body.night_t_hi = body.t_cap;
    try { await api(`/api/sessions/${s.id}`, { method: 'PATCH', json: body }); toast('Sent: the box applies it within a minute'); showSession(id); }
    catch (err) { $('#c-err').textContent = err.message; }
  };
  $('#s-stop')?.addEventListener('click', async () => {
    const active = s.status === 'active';
    if (!confirm(active ? 'End this session now? The box turns drying off.' : 'Cancel this planned session?')) return;
    await api(`/api/sessions/${s.id}`, { method: 'PATCH', json: active ? { days: Math.max(0.05, (Date.now() / 1000 - s.start_ts) / 86400), status: 'done' } : { status: 'cancelled' } });
    showSession(id);
  });
  $('#s-del')?.addEventListener('click', async () => { if (confirm('Delete this session, its diary and all its photos and videos? This cannot be undone.')) { await api(`/api/sessions/${s.id}`, { method: 'DELETE' }); location.hash = '#/sessions'; } });
  v.onclick = async (e) => {
    const de = e.target.closest('[data-del-entry]'), dm = e.target.closest('[data-del-media]'), full = e.target.closest('[data-full]');
    if (de && confirm('Delete this diary entry and its photos?')) { await api(`/api/entries/${de.dataset.delEntry}`, { method: 'DELETE' }); showSession(id); }
    else if (dm && confirm('Delete this file?')) { await api(`/api/media/${dm.dataset.delMedia}`, { method: 'DELETE' }); showSession(id); }
    else if (full) {
      const lb = document.createElement('div'); lb.className = 'lightbox';
      lb.innerHTML = full.tagName === 'VIDEO' ? `<video src="${full.src}" controls autoplay playsinline></video>` : `<img src="${full.src}" alt="">`;
      lb.onclick = (ev) => { if (ev.target === lb || ev.target.tagName === 'IMG') lb.remove(); }; document.body.appendChild(lb);
    }
  };
}
function upload(entryId, file, onProgress) {
  return new Promise((resolve, reject) => {
    if (file.size > 95 * 1024 * 1024) return reject(new Error(`${file.name} is over 95 MB: trim the video first`));
    const x = new XMLHttpRequest();
    x.open('PUT', `/api/entries/${entryId}/media?name=${encodeURIComponent(file.name)}`);
    x.setRequestHeader('content-type', file.type || 'application/octet-stream');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`upload failed: ${x.responseText}`)));
    x.onerror = () => reject(new Error('upload failed'));
    x.send(file);
  });
}

// ---------- data page ----------
async function showData() {
  const to = Math.floor(Date.now() / 1000) + 60, from = to - 7 * 86400;
  $('#exp-30').href = `/api/export.csv?from=${to - 30 * 86400}&to=${to}`;
  const d = await api(`/api/readings?from=${from}&to=${to}&points=700`);
  const host = $('#charts-data'); host.innerHTML = '';
  if (!d.rows.length) { host.innerHTML = '<div class="empty"><b>No data yet</b></div>'; return; }
  chart(host, { rows: d.rows, from, to, bucket: d.bucket, title: 'Airflow m³/h', dec: 0, h: 150, series: [{ f: airflow, c: '#b07bff', label: 'Estimated airflow', fill: true }] });
  chart(host, { rows: d.rows, from, to, bucket: d.bucket, title: 'Vapour pressure deficit kPa', dec: 2, h: 150, series: [{ f: (r) => (r.t_avg == null ? null : (svp(r.t_avg) * (1 - r.h_avg / 100)) / 10), c: '#3fe0b8', label: 'VPD inside', fill: true }] });
  chart(host, { rows: d.rows, from, to, bucket: d.bucket, title: 'Inside spread °C', dec: 1, h: 150, series: [{ f: (r) => { const v = [r.t_front, r.t_mid, r.t_back].filter((x) => x != null); return v.length > 1 ? Math.max(...v) - Math.min(...v) : null; }, c: '#ffb347', label: 'Max − min inside', fill: true }] });
}

// ---------- router ----------
let liveTimer = 0;
function route() {
  const h = location.hash || '#/';
  const m = /^#\/session\/(\d+)/.exec(h);
  const view = m ? 'session' : h.startsWith('#/sessions') ? 'sessions' : h.startsWith('#/data') ? 'data' : 'live';
  for (const v of ['live', 'sessions', 'session', 'data']) $(`#v-${v}`).classList.toggle('hidden', v !== view);
  $$('nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === (view === 'session' ? 'sessions' : view)));
  clearInterval(liveTimer);
  if (view === 'live') { if (!box3d) init3d(); pollLive(); loadTelemetry(); liveTimer = setInterval(pollLive, 15000); }
  else pollLive();
  if (view === 'sessions') showSessions();
  if (view === 'session') showSession(Number(m[1]));
  if (view === 'data') showData().catch((e) => ($('#charts-data').innerHTML = `<p class="err">${esc(e.message)}</p>`));
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
