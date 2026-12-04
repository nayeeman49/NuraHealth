// Nura Health GP Command Centre. Reads the demo patient panel (/demo/panel.json, all fictional)
// and merges in live Nura Health triage cases from /api/cases. No build step.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------- icons
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.6.2 4.4 2 5 5.4"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  pill: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="m9 8.5 6 6.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  task: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  phone: '<path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  person: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21c1-4.5 4.3-7 8-7s7 2.5 8 7"/>',
  house: '<path d="M3 11 12 4l9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.2v.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  heart: '<path d="M12 20s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.2-8 11-8 11z"/>',
  syringe: '<path d="m18 2 4 4M17 7l3-3M19 9 9.5 18.5l-4-4L15 5zM9 11l4 4M6.5 17.5 2 22"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  rows: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
};
const ic = (n, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>`;

// ---------------------------------------------------------------- state
const S = {
  panel: null, P: new Map(), view: 'overview', live: [], liveErr: false,
  doc: { name: 'Dr Amara Khan', last: 'Dr Khan' }, pq: '', pf: 'all', pmode: 'cards', psort: 'name', selAppt: null, ibTab: 'all', ibSel: null,
  drawer: null, consult: null, pal: null,
  local: load(),
};
function load() { try { return JSON.parse(localStorage.getItem('fl-gp-local')) || {}; } catch { return {}; } }
function persist() { try { localStorage.setItem('fl-gp-local', JSON.stringify(S.local)); } catch {} }
const L = (k) => (S.local[k] ||= {});
function addEvent(pid, ev) { (L('events')[pid] ||= []).unshift({ d: 0, at: Date.now(), by: S.doc.name, ...ev }); persist(); }

// ---------------------------------------------------------------- time helpers
const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
const CDAY = ({ 0: 1, 6: 2 })[TODAY.getDay()] || 0; // weekends preview next Monday's list
const dayDate = (d) => new Date(TODAY.getTime() + d * 86400000);
const fmtD = (d) => dayDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = (d) => dayDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function rel(d) {
  if (d === 0) return 'today'; if (d === -1) return 'yesterday'; if (d === 1) return 'tomorrow';
  const a = Math.abs(d), f = d > 0;
  const s = a < 14 ? `${a} days` : a < 60 ? `${Math.round(a / 7)} weeks` : a < 730 ? `${Math.round(a / 30)} months` : `${Math.round(a / 365)} years`;
  return f ? `in ${s}` : `${s} ago`;
}
const agoMins = (m) => (m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function clinicNow() {
  const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
  const real = !CDAY && m >= 480 && m < 1080;
  return { m: real ? m : 622, demo: !real };
}

// ---------------------------------------------------------------- patient helpers
const P = (id) => S.P.get(id);
const av = (p, size = 36, r) => `<span class="av" style="width:${size}px;height:${size}px${r ? `;border-radius:${r}px` : ''}"><img src="${esc(p.photo)}" alt="" loading="lazy"/></span>`;
const sexL = (s) => (s === 'F' ? 'F' : 'M');
const latest = (p) => p.vitals[p.vitals.length - 1];
function medsOf(p) {
  const issued = L('issued');
  const base = p.meds.map((m) => (issued[p.id + '|' + m.name] ? { ...m, lastIssued: 0, nextDue: 28, justIssued: true } : m));
  return [...base, ...(L('meds')[p.id] || [])];
}
function eventsOf(p) { return L('events')[p.id] || []; }
function abnormal(p) { return p.labs.filter((l) => l.flag); }
function overdue(p) { return p.recalls.filter((r) => r.status === 'overdue' && !L('recallDone')[p.id + '|' + r.what]); }
function apptStatus(p) {
  if (!p.today) return null;
  const o = L('status')[p.id]; if (o) return o;
  if (S.consult?.pid === p.id) return 'in';
  const { m } = clinicNow(), s = toMin(p.today.time), e = s + p.today.len;
  if (p.today.mode === 'home') return m > e + 60 ? 'done' : 'booked';
  if (['p016', 'p010'].includes(p.id) && e <= m) return 'dna';
  if (e <= m) return 'done';
  if (s <= m) return 'in';
  if (s - m <= 30) return 'arrived';
  return 'booked';
}
const ST_LABEL = { done: 'Completed', dna: 'Did not attend', in: 'In consultation', arrived: 'Arrived', booked: 'Booked', late: 'Running late' };
const TYPE_C = { 'Chronic disease review': 'var(--violet)', 'Long appointment': 'var(--blue)', Urgent: 'var(--red)', Results: 'var(--amber)', Antenatal: 'var(--pink)', Child: 'var(--orange)', 'Home visit': 'var(--green)', 'Minor illness': 'var(--orange)', Routine: 'var(--accent)' };
const MODE = { in_person: ['person', 'Face to face'], phone: ['phone', 'Telephone'], video: ['video', 'Video'], home: ['house', 'Home visit'] };
const URG = { emergency: ['Emergency', 'var(--red)'], urgent: ['Urgent', 'var(--orange)'], routine: ['Routine', 'var(--amber)'], self_care: ['Self-care', 'var(--green)'] };
const todayList = () => S.panel.patients.filter((p) => p.today).sort((a, b) => toMin(a.today.time) - toMin(b.today.time));
const inboxOpen = () => S.panel.inbox.filter((i) => !L('done')[i.id]);
const isCleared = (c) => !!L('cleared')[c.id];
const isClosed = (c) => ['replied', 'closed'].includes(c.status);
const liveWaiting = () => S.live.filter((c) => !isClosed(c) && !isCleared(c));

// ---------------------------------------------------------------- charts
function spark(vals, color = 'var(--accent)', w = 74, h = 30) {
  if (!vals.length) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => [(i / Math.max(1, vals.length - 1)) * (w - 4) + 2, h - 3 - ((v - mn) / r) * (h - 8)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  return `<svg class="sp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d}L${w - 2},${h}L2,${h}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="2.6" fill="${color}"/></svg>`;
}
function lineChart({ series, band, h = 190, unit = '', yMin, yMax }) {
  const W = 640, padL = 40, padR = 14, padT = 12, padB = 26;
  const all = series.flatMap((s) => s.pts);
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y).concat(band || []);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = yMin ?? Math.min(...ys), y1 = yMax ?? Math.max(...ys); const pad = (y1 - y0) * 0.15 || 1; y0 -= pad; y1 += pad;
  const X = (x) => padL + ((x - x0) / (x1 - x0 || 1)) * (W - padL - padR), Y = (y) => padT + (1 - (y - y0) / (y1 - y0)) * (h - padT - padB);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = y0 + ((y1 - y0) * i) / 4; g += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text class="chart-tip" x="${padL - 6}" y="${Y(v) + 3}" text-anchor="end">${+v.toFixed(v < 10 ? 1 : 0)}</text>`; }
  if (band) g += `<rect x="${padL}" width="${W - padL - padR}" y="${Y(band[1])}" height="${Math.max(0, Y(band[0]) - Y(band[1]))}" fill="var(--green)" opacity=".08"/>`;
  const ticks = [...new Set(series[0].pts.map((p) => p.x))];
  ticks.forEach((t) => (g += `<text class="chart-tip" x="${X(t)}" y="${h - 6}" text-anchor="middle">${fmtShort(t)}</text>`));
  for (const s of series) {
    const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += s.pts.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="var(--panel-solid)" stroke="${s.color}" stroke-width="2.2"><title>${esc(s.name)} ${p.y}${unit} · ${fmtD(p.x)}</title></circle>`).join('');
  }
  return `<svg viewBox="0 0 ${W} ${h}" style="width:100%;height:auto;display:block">${g}</svg>`;
}
function stackedBars(rows, keys, colors, h = 200) {
  const W = 640, padL = 34, padB = 22, padT = 8, bw = (W - padL - 10) / rows.length;
  const mx = Math.max(...rows.map((r) => keys.reduce((s, k) => s + r[k], 0))) * 1.08;
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = (mx * i) / 4, y = padT + (1 - i / 4) * (h - padT - padB); g += `<line x1="${padL}" x2="${W - 10}" y1="${y}" y2="${y}" stroke="var(--line)"/><text class="chart-tip" x="${padL - 6}" y="${y + 3}" text-anchor="end">${Math.round(v)}</text>`; }
  rows.forEach((r, i) => {
    let acc = 0; const x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    keys.forEach((k, j) => { const hh = (r[k] / mx) * (h - padT - padB); const y = h - padB - acc - hh; acc += hh; g += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0, hh - 1.5)}" rx="3" fill="${colors[j]}"><title>${k}: ${r[k]}</title></rect>`; });
    g += `<text class="chart-tip" x="${x + w / 2}" y="${h - 6}" text-anchor="middle">${r.label}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${h}" style="width:100%;height:auto;display:block">${g}</svg>`;
}
function bars(vals, labels, color = 'var(--accent)', h = 130, hi = -1) {
  const W = 420, padB = 20, bw = W / vals.length, mx = Math.max(...vals) * 1.1;
  return `<svg viewBox="0 0 ${W} ${h}" style="width:100%;height:auto;display:block">${vals.map((v, i) => { const hh = (v / mx) * (h - padB - 6); return `<rect x="${i * bw + bw * 0.16}" y="${h - padB - hh}" width="${bw * 0.68}" height="${hh}" rx="4" fill="${color}" opacity="${i === hi ? 1 : 0.35}"><title>${labels[i]}: ${v}</title></rect>${i % 2 === 0 ? `<text class="chart-tip" x="${i * bw + bw / 2}" y="${h - 5}" text-anchor="middle">${labels[i]}</text>` : ''}`; }).join('')}</svg>`;
}
function donut(segs, size = 132, label = '') {
  const tot = segs.reduce((s, x) => s + x.v, 0) || 1, R = 50, C = 2 * Math.PI * R; let off = 0;
  const arcs = segs.map((s) => { const len = (s.v / tot) * C; const a = `<circle r="${R}" cx="66" cy="66" fill="none" stroke="${s.c}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 66 66)"><title>${esc(s.n)}: ${s.v}</title></circle>`; off += len; return a; }).join('');
  return `<svg viewBox="0 0 132 132" width="${size}" height="${size}"><circle r="${R}" cx="66" cy="66" fill="none" stroke="var(--panel-2)" stroke-width="16"/>${arcs}<text x="66" y="64" text-anchor="middle" font-size="24" font-weight="800" fill="var(--text)">${tot}</text><text x="66" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="var(--dim)">${esc(label)}</text></svg>`;
}
function ring(pct, color = 'var(--accent)', txt) {
  const R = 34, C = 2 * Math.PI * R;
  return `<svg viewBox="0 0 84 84"><circle r="${R}" cx="42" cy="42" fill="none" stroke="var(--panel-2)" stroke-width="9"/><circle r="${R}" cx="42" cy="42" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(pct / 100) * C} ${C}" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle" font-size="16" font-weight="800" fill="var(--text)">${txt ?? Math.round(pct) + '%'}</text></svg>`;
}

// ---------------------------------------------------------------- shell
const VIEWS = [
  ['overview', 'Overview', 'home'], ['schedule', 'Schedule', 'cal'], ['patients', 'Patients', 'users'],
  ['inbox', 'Inbox', 'inbox'], ['triage', 'Live triage', 'pulse'], ['analytics', 'Analytics', 'chart'],
];
function renderNav() {
  const inb = inboxOpen(), hi = inb.filter((i) => i.priority === 'high').length;
  const badge = { inbox: inb.length ? `<span class="badge ${hi ? 'red' : ''}">${inb.length}</span>` : '', triage: liveWaiting().length ? `<span class="badge live">${liveWaiting().length}</span>` : '', schedule: `<span class="badge">${todayList().length}</span>` };
  $('#nav').innerHTML = VIEWS.map(([k, label, icon]) => `<button class="nav-btn ${S.view === k ? 'on' : ''}" data-view="${k}" title="${label}">${ic(icon)}<span>${label}</span>${badge[k] || ''}</button>`).join('');
  const t = todayList(), done = t.filter((p) => ['done', 'dna'].includes(apptStatus(p))).length;
  $('#session').innerHTML = `<b>${clinicNow().m < 750 ? 'Morning' : 'Afternoon'} surgery</b>${done} of ${t.length} appointments seen<div class="bar"><i style="width:${(done / t.length) * 100}%"></i></div>`;
  const { m, demo } = clinicNow();
  const c = $('#clock'); c.textContent = `${dayDate(CDAY).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${hhmm(m)}${demo ? ' demo' : ''}`; c.classList.toggle('demo', demo);
  c.title = demo ? 'Outside surgery hours, so the dashboard runs on a demo clock (10:22)' : 'Live clock';
  $('#theme').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  $('#bell .dot').classList.toggle('hidden', !hi);
}
function go(view) { $('#content').classList.remove('no-anim'); S.view = view; try { history.replaceState(null, '', '#' + view); } catch {} render(); $('#content').scrollTop = 0; }
function render() {
  renderNav();
  const v = VIEWS.find((x) => x[0] === S.view);
  $('#view-title').textContent = v[1];
  const subs = { overview: `${S.panel.practice.name} · list size ${S.panel.practice.listSize.toLocaleString()}`, schedule: `${todayList().length} appointments · ${S.doc.name}`, patients: `${S.panel.patients.length} patients in demo panel`, inbox: `${inboxOpen().length} items to action`, triage: 'Patients checked in through the Nura Health nurse agent', analytics: 'Practice performance · last 12 weeks' };
  $('#view-sub').textContent = subs[S.view];
  $('#content').innerHTML = ({ overview: vOverview, schedule: vSchedule, patients: vPatients, inbox: vInbox, triage: vTriage, analytics: vAnalytics })[S.view]();
  if (S.drawer) renderDrawer();
}

// ---------------------------------------------------------------- overview
function vOverview() {
  const t = todayList(), st = (p) => apptStatus(p);
  const done = t.filter((p) => st(p) === 'done').length, waiting = t.filter((p) => st(p) === 'arrived');
  const current = t.find((p) => st(p) === 'in') || waiting[0] || t.find((p) => st(p) === 'booked');
  const upcoming = t.filter((p) => ['arrived', 'booked'].includes(st(p)) && p !== current).slice(0, 6);
  const inb = inboxOpen(), rx = inb.filter((i) => i.kind === 'rx').length, hiInb = inb.filter((i) => i.priority === 'high').length;
  const gaps = S.panel.patients.reduce((n, p) => n + overdue(p).length, 0);
  const lw = liveWaiting(), urgent = lw.filter((c) => ['emergency', 'urgent'].includes(c.triage?.urgency)).length;
  const { m } = clinicNow(), hr = Math.floor(m / 60);
  const kpi = (icon, c, v, label, delta, sp, view) => `<div class="card kpi fade-in" data-view="${view}" style="--c:${c};--c-soft:color-mix(in srgb, ${c} 14%, transparent)"><div class="ic">${ic(icon)}</div>${sp ? spark(sp, c) : ''}<b>${v}</b><span>${label}</span>${delta ? `<span class="delta">${delta}</span>` : ''}</div>`;
  const attention = S.panel.patients.map((p) => ({ p, score: abnormal(p).length * 2 + overdue(p).length + (p.risk.admission >= 55 ? 3 : 0) })).filter((x) => x.score >= 4).sort((a, b) => b.score - a.score).slice(0, 6);
  const types = {}; t.forEach((p) => (types[p.today.type] = (types[p.today.type] || 0) + 1));
  const typeSegs = Object.entries(types).map(([n, v]) => ({ n, v, c: TYPE_C[n] || 'var(--dim)' }));
  const dh = S.panel.analytics.demandByHour;

  return `
  <div class="greet"><div><h2>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, <em>${esc(S.doc.last)}</em></h2><p>${waiting.length} waiting · ${t.length - done} still to see · ${hiInb} high-priority inbox items · ${urgent} urgent triage</p></div><span class="spacer"></span>
    <button class="btn" data-act="pal">${ic('users')} Find patient</button><button class="btn btn-accent" data-view="schedule">${ic('cal')} Open today's list</button></div>
  <div class="kpis">
    ${kpi('cal', 'var(--accent)', `${done}<span class="muted" style="font-size:15px">/${t.length}</span>`, 'Appointments seen', '', [8, 12, 15, 11, 18, 21, 19, 24], 'schedule')}
    ${kpi('users', 'var(--green)', waiting.length, 'In waiting room', waiting.length > 2 ? 'busy' : '', [1, 3, 2, 4, 2, 3, waiting.length], 'schedule')}
    ${kpi('pulse', 'var(--red)', lw.length, 'Live Nura Health triage', urgent ? `${urgent} urgent` : '', [2, 4, 3, 6, 5, 7, lw.length], 'triage')}
    ${kpi('inbox', 'var(--violet)', inb.length, 'Inbox to action', hiInb ? `${hiInb} high` : '', [60, 54, 58, 49, 52, 47, inb.length], 'inbox')}
    ${kpi('pill', 'var(--blue)', rx, 'Repeat requests', '', [14, 18, 11, 16, 13, 15, rx], 'inbox')}
    ${kpi('alert', 'var(--orange)', gaps, 'Overdue care gaps', '', [80, 76, 71, 69, 64, 61, gaps], 'analytics')}
  </div>
  <div class="ov-grid">
    <div class="ov-col">
      ${current ? nowCard(current) : '<div class="card empty">No more patients today</div>'}
      <div class="card fade-in"><div class="card-h"><h3>Up next</h3><span class="sub">${upcoming.length} queued</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="schedule">Full day →</button></div>
        <div class="list">${upcoming.map((p) => `<div class="li" data-open="${p.id}"><span class="time">${p.today.time}</span><div style="display:flex;gap:10px;align-items:center;min-width:0">${av(p, 36)}<div class="t"><b>${esc(p.name)} <em class="ag" style="font-style:normal">${p.age}${sexL(p.sex)}</em></b><span>${esc(p.today.reason)}</span></div></div><div class="r"><span class="mode-ic" title="${MODE[p.today.mode][1]}" style="display:inline-grid">${ic(MODE[p.today.mode][0])}</span><br><span class="st ${apptStatus(p)}">${ST_LABEL[apptStatus(p)]}</span></div></div>`).join('') || '<div class="empty">Clear for the rest of the session</div>'}</div></div>
    </div>
    <div class="ov-col">
      <div class="card fade-in"><div class="card-h"><h3>Live triage</h3><span class="chip live red"><span class="d"></span>Nura Health</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="triage">All →</button></div>
        <div class="list">${lw.slice(0, 5).map(triageLi).join('') || `<div class="empty">${S.liveErr ? 'Start the Nura Health server to see live check-ins' : 'No patients waiting in triage'}</div>`}</div></div>
      <div class="card fade-in"><div class="card-h"><h3>Inbox</h3><span class="sub">${inb.length} open</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="inbox">Open →</button></div>
        <div class="list">${inb.slice(0, 5).map((i) => { const p = P(i.pid); return `<div class="li" data-ib="${i.id}">${av(p, 34)}<div class="t"><b>${kindTag(i.kind)}${esc(p.name)}</b><span>${esc(i.title)}</span></div><div class="r">${agoMins(i.mins)}${i.priority === 'high' ? '<br><span class="chip red" style="margin-top:3px">High</span>' : ''}</div></div>`; }).join('')}</div></div>
    </div>
    <div class="ov-col">
      <div class="card fade-in"><div class="card-h"><h3>Needs attention</h3><span class="sub">abnormal results · risk · gaps</span></div>
        <div class="list">${attention.map(({ p }) => `<div class="li" data-open="${p.id}">${av(p, 34)}<div class="t"><b>${esc(p.name)}</b><span>${[abnormal(p).length ? `${abnormal(p).length} abnormal results` : '', overdue(p).length ? `${overdue(p).length} overdue` : '', p.risk.admission >= 55 ? `admission risk ${p.risk.admission}%` : ''].filter(Boolean).join(' · ')}</span></div><div class="r"><span class="riskbar"><i style="width:${p.risk.admission}%;background:${riskC(p.risk.admission)}"></i></span></div></div>`).join('')}</div></div>
      <div class="card fade-in"><div class="card-h"><h3>Today's mix</h3></div>
        <div style="display:flex;gap:16px;align-items:center">${donut(typeSegs, 128, 'appts')}<div class="legend" style="display:grid;gap:5px">${typeSegs.map((s) => `<span><i style="background:${s.c}"></i>${esc(s.n)} · ${s.v}</span>`).join('')}</div></div></div>
      <div class="card fade-in"><div class="card-h"><h3>Demand by hour</h3><span class="sub">online + phone requests</span></div>${bars(dh.map((d) => d.v), dh.map((d, i) => hhmm(480 + i * 43).slice(0, 5)), 'var(--violet)', 120, Math.min(dh.length - 1, Math.floor((m - 480) / 43)))}</div>
    </div>
  </div>`;
}
const riskC = (v) => (v >= 60 ? 'var(--red)' : v >= 40 ? 'var(--orange)' : v >= 25 ? 'var(--amber)' : 'var(--green)');
function nowCard(p) {
  const v = latest(p), inConsult = S.consult?.pid === p.id;
  const allergy = p.allergies.length ? `<span class="chip red">${ic('alert')} ${p.allergies.map((a) => esc(a.substance)).join(', ')}</span>` : '<span class="chip green">No known allergies</span>';
  return `<div class="card now fade-in"><div class="now-top">${av(p, 76, 24)}<div style="min-width:0"><div class="eyebrow">${inConsult ? 'In consultation' : apptStatus(p) === 'in' ? 'Now seeing' : 'Next patient'} · ${p.today.time} · ${esc(p.today.type)}</div><h3>${esc(p.name)}</h3><div class="meta">${p.age} ${p.sex === 'F' ? 'female' : 'male'} · NHS ${p.nhs} · ${esc(p.language)}</div></div><span class="spacer"></span>${inConsult ? `<span class="timer" data-timer>00:00</span>` : ''}</div>
    <div class="now-reason">“${esc(p.today.reason)}”</div>
    <div class="now-body"><div style="display:flex;gap:6px;flex-wrap:wrap">${allergy}${p.problems.filter((x) => x.active).slice(0, 3).map((x) => `<span class="chip">${esc(x.label)}</span>`).join('')}${p.flags.map((f) => `<span class="chip violet">${esc(f)}</span>`).join('')}</div>
      <div class="vrow">${vt('BP', `${v.sys}/${v.dia}`, '', v.sys >= 140 ? 'warn' : '')}${vt('HR', v.hr, 'bpm', v.hr > 100 ? 'bad' : '')}${vt('SpO₂', v.spo2, '%', v.spo2 < 94 ? 'bad' : '')}${vt('Temp', v.temp, '°C', v.temp >= 37.8 ? 'warn' : '')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${inConsult ? `<button class="btn btn-accent" data-act="consult-end" data-pid="${p.id}">${ic('stop')} End & save</button>` : `<button class="btn btn-accent" data-act="consult" data-pid="${p.id}">${ic('play')} Start consultation</button>`}<button class="btn" data-open="${p.id}">${ic('file')} Open record</button><button class="btn btn-ghost" data-act="rx" data-pid="${p.id}">${ic('pill')} Prescribe</button></div></div></div>`;
}
const vt = (l, v, u, cls) => `<div class="vt ${cls}"><small>${l}</small><b>${v}<i>${u}</i></b></div>`;
const kindTag = (k) => { const m = { result: ['flask', 'var(--amber)'], rx: ['pill', 'var(--blue)'], letter: ['file', 'var(--violet)'], message: ['mail', 'var(--accent)'], task: ['task', 'var(--pink)'] }[k]; return `<span class="kind" style="background:color-mix(in srgb, ${m[1]} 15%, transparent);color:${m[1]}">${ic(m[0], 2.4)}</span>`; };
function triageLi(c) {
  const u = URG[c.triage?.urgency] || ['Waiting', 'var(--dim)'];
  return `<div class="li" data-live="${esc(c.id)}"><span class="av" style="width:36px;height:36px;display:grid;place-items:center;font-weight:800;color:${u[1]};background:color-mix(in srgb, ${u[1]} 14%, transparent)">${esc((c.patient?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span><div class="t"><b>${esc(c.patient?.name || 'Patient')} <em class="ag" style="font-style:normal">${esc(c.patient?.age || '')}</em></b><span>${esc(c.intake?.chief_complaint || (c.status === 'intake' ? 'Talking to Steve now…' : 'Awaiting summary'))}</span></div><div class="r"><span class="chip" style="color:${u[1]};background:color-mix(in srgb, ${u[1]} 13%, transparent)">${u[0]}</span><br>${timeAgo(c.createdAt)}</div></div>`;
}
function timeAgo(iso) { const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000)); return m < 1 ? 'now' : agoMins(m) + ' ago'; }

// ---------------------------------------------------------------- schedule
function vSchedule() {
  const t = todayList(), PX = 3, start = 480, end = 1080;
  const { m } = clinicNow();
  const sel = P(S.selAppt) || t.find((p) => apptStatus(p) === 'in') || t[0];
  const dow = (dayDate(CDAY).getDay() + 6) % 7;
  const days = Array.from({ length: 5 }, (_, i) => { const d = i - dow + CDAY; const n = d === CDAY ? t.length : 18 + ((i * 7) % 9); return `<button class="day ${d === CDAY ? 'on' : ''}" data-day="${d}"><small>${dayDate(d).toLocaleDateString('en-GB', { weekday: 'short' })}</small><b>${dayDate(d).getDate()}</b><span>${n} booked</span><div class="fill"><i style="width:${Math.min(100, (n / 30) * 100)}%"></i></div></button>`; }).join('');
  let grid = '';
  for (let h = start; h <= end; h += 60) grid += `<div class="gd-hour" style="top:${(h - start) * PX}px"><span>${hhmm(h)}</span></div>${h < end ? `<div class="gd-half" style="top:${(h + 30 - start) * PX}px"></div>` : ''}`;
  grid += `<div class="gd-lunch" style="top:${(750 - start) * PX}px;height:${60 * PX}px">Lunch · practice meeting</div><div class="gd-lunch" style="top:${(810 - start) * PX}px;height:${30 * PX}px">Admin · results & prescriptions</div>`;
  grid += t.map((p) => { const s = toMin(p.today.time), st = apptStatus(p), c = TYPE_C[p.today.type] || 'var(--accent)'; return `<div class="appt ${['done', 'dna'].includes(st) ? 'done' : ''} ${sel?.id === p.id ? 'on' : ''}" data-appt="${p.id}" style="--c:${c};top:${(s - start) * PX + 1}px;height:${p.today.len * PX - 2}px"><span class="tm">${p.today.time}</span>${av(p, p.today.len >= 15 ? 34 : 24)}<div class="t"><b>${esc(p.name)} <em class="ag" style="font-style:normal">${p.age}${sexL(p.sex)}</em></b>${p.today.len >= 15 ? `<span>${esc(p.today.reason)}</span>` : ''}</div>${p.allergies.length ? `<span class="chip red" title="Allergy">${ic('alert')}</span>` : ''}<span class="mode-ic" title="${MODE[p.today.mode][1]}">${ic(MODE[p.today.mode][0])}</span><span class="st ${st}">${ST_LABEL[st]}</span></div>`; }).join('');
  if (m >= start && m <= end) grid += `<div class="gd-now" style="top:${(m - start) * PX}px" id="nowline"></div>`;
  const counts = {}; t.forEach((p) => (counts[apptStatus(p)] = (counts[apptStatus(p)] || 0) + 1));
  return `<div class="days">${days}</div>
  <div class="sch"><div class="card grid-day"><div class="card-h" style="padding:14px 16px 0"><h3>${dayDate(CDAY).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h3><span class="spacer"></span><div class="legend">${Object.entries(TYPE_C).map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}</div></div>
    <div class="gd-scroll" id="gd"><div class="gd-inner" style="height:${(end - start) * PX + 20}px;margin-top:14px">${grid}</div></div></div>
  <div class="stack">${sel ? apptDetail(sel) : ''}
    <div class="card"><div class="card-h"><h3>Session</h3></div><div class="g3" style="grid-template-columns:1fr 1fr">${['done', 'in', 'arrived', 'booked', 'dna'].map((k) => `<div class="vt"><small>${ST_LABEL[k]}</small><b>${counts[k] || 0}</b></div>`).join('')}<div class="vt"><small>Avg running</small><b>+4<i>min</i></b></div></div></div></div></div>`;
}
function apptDetail(p) {
  const st = apptStatus(p), v = latest(p);
  return `<div class="card fade-in"><div style="display:flex;gap:12px;align-items:center">${av(p, 56, 18)}<div style="min-width:0"><b style="font-size:16px">${esc(p.name)}</b><div class="muted" style="font-size:12.5px;font-weight:600">${p.age}${sexL(p.sex)} · ${p.today.time}–${hhmm(toMin(p.today.time) + p.today.len)} · ${MODE[p.today.mode][1]}</div></div></div>
    <div style="margin:12px 0;padding:11px 12px;border-radius:12px;background:var(--panel-2);font-weight:700">“${esc(p.today.reason)}”</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"><span class="st ${st}">${ST_LABEL[st]}</span>${p.allergies.map((a) => `<span class="chip red">${esc(a.substance)}</span>`).join('')}${p.flags.map((f) => `<span class="chip violet">${esc(f)}</span>`).join('')}</div>
    <dl class="kv2"><dt>Problems</dt><dd>${p.problems.filter((x) => x.active).map((x) => esc(x.label)).join(', ') || 'None'}</dd><dt>Last BP</dt><dd>${v.sys}/${v.dia} · ${rel(v.d)}</dd><dt>Medications</dt><dd>${medsOf(p).length} active</dd><dt>Overdue</dt><dd>${overdue(p).map((r) => esc(r.what)).join(', ') || 'Nothing overdue'}</dd></dl>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px">${st === 'booked' ? `<button class="btn btn-sm" data-act="arrive" data-pid="${p.id}">${ic('check')} Mark arrived</button>` : ''}${['booked', 'arrived'].includes(st) ? `<button class="btn btn-sm btn-accent" data-act="consult" data-pid="${p.id}">${ic('play')} Call in</button>` : ''}${st === 'in' ? `<button class="btn btn-sm btn-accent" data-act="consult-end" data-pid="${p.id}">${ic('stop')} Finish</button>` : ''}<button class="btn btn-sm" data-open="${p.id}">${ic('file')} Record</button>${['booked', 'arrived'].includes(st) ? `<button class="btn btn-sm btn-ghost btn-danger" data-act="dna" data-pid="${p.id}">DNA</button>` : ''}</div></div>`;
}

// ---------------------------------------------------------------- patients
const COND_FILTERS = [['all', 'All'], ['today', 'Seen today'], ['Hypertension', 'Hypertension'], ['diabetes', 'Diabetes'], ['Asthma', 'Asthma'], ['COPD', 'COPD'], ['Atrial fibrillation', 'AF'], ['Heart failure', 'Heart failure'], ['Chronic kidney', 'CKD'], ['Depression', 'Mental health'], ['risk', 'High admission risk'], ['abnormal', 'Abnormal results'], ['overdue', 'Overdue recalls'], ['65', 'Over 65'], ['allergy', 'Allergies']];
function matchFilter(p, f) {
  if (f === 'all') return true; if (f === 'today') return !!p.today; if (f === 'risk') return p.risk.admission >= 50; if (f === 'abnormal') return abnormal(p).length > 0;
  if (f === 'overdue') return overdue(p).length > 0; if (f === '65') return p.age >= 65; if (f === 'allergy') return p.allergies.length > 0;
  if (f === 'Depression') return p.problems.some((x) => /Depression|anxiety/i.test(x.label));
  return p.problems.some((x) => x.active && x.label.toLowerCase().includes(f.toLowerCase()));
}
function searchHit(p, q) {
  if (!q) return true; q = q.toLowerCase().trim(); const qd = q.replace(/\s/g, '');
  return p.name.toLowerCase().includes(q) || (qd.length >= 3 && /^\d+$/.test(qd) && p.nhs.replace(/\s/g, '').includes(qd)) || p.problems.some((x) => x.label.toLowerCase().includes(q)) || medsOf(p).some((m) => m.name.toLowerCase().includes(q)) || p.area.toLowerCase().includes(q);
}
function vPatients() {
  const sorters = { name: (a, b) => a.name.localeCompare(b.name), age: (a, b) => b.age - a.age, risk: (a, b) => b.risk.admission - a.risk.admission, recent: (a, b) => (b.encounters[0]?.d ?? -999) - (a.encounters[0]?.d ?? -999) };
  const list = S.panel.patients.filter((p) => matchFilter(p, S.pf) && searchHit(p, S.pq)).sort(sorters[S.psort]);
  const chips = COND_FILTERS.map(([k, l]) => `<button class="${S.pf === k ? 'on' : ''}" data-pf="${k}">${l}<span class="n">${S.panel.patients.filter((p) => matchFilter(p, k)).length}</span></button>`).join('');
  const body = S.pmode === 'cards' ? `<div class="pgrid">${list.map((p, i) => pcard(p, i)).join('')}</div>` : ptable(list);
  return `<div class="toolbar"><input class="inp" id="pq" placeholder="Search name, NHS no., condition, medicine, area…" value="${esc(S.pq)}"/><div class="seg" id="psort">${[['name', 'A–Z'], ['age', 'Age'], ['risk', 'Risk'], ['recent', 'Recent']].map(([k, l]) => `<button class="${S.psort === k ? 'on' : ''}" data-psort="${k}">${l}</button>`).join('')}</div><span class="spacer"></span><span class="muted" style="font-weight:700;font-size:12.5px">${list.length} patients</span><div class="seg"><button class="${S.pmode === 'cards' ? 'on' : ''}" data-pmode="cards" title="Cards">${ic('grid')}</button><button class="${S.pmode === 'table' ? 'on' : ''}" data-pmode="table" title="Table">${ic('rows')}</button></div></div>
  <div class="fchips">${chips}</div>${list.length ? body : '<div class="card empty">No patients match</div>'}`;
}
function pcard(p, i) {
  const v = latest(p), ab = abnormal(p).length, od = overdue(p).length;
  return `<div class="card pcard fade-in" style="--i:${Math.min(i, 16)}" data-open="${p.id}"><div class="pc-top">${av(p, 54, 18)}<div style="min-width:0;flex:1"><b>${esc(p.name)}</b><span>${p.age} ${p.sex === 'F' ? 'female' : 'male'} · ${esc(p.area)}</span><div class="mono dim" style="font-size:11px">${p.nhs}</div></div>${p.today ? `<span class="chip teal" title="Appointment today">${p.today.time}</span>` : ''}</div>
    <div class="pc-chips">${p.allergies.length ? `<span class="chip red">${ic('alert')} ${esc(p.allergies[0].substance)}</span>` : ''}${p.problems.filter((x) => x.active).slice(0, 3).map((x) => `<span class="chip">${esc(x.label.replace(/ \(.*\)/, ''))}</span>`).join('')}${p.problems.filter((x) => x.active).length > 3 ? `<span class="chip">+${p.problems.filter((x) => x.active).length - 3}</span>` : ''}</div>
    <div class="pc-stats"><div><small>BP</small><b style="color:${v.sys >= 140 ? 'var(--orange)' : 'inherit'}">${v.sys}/${v.dia}</b></div><div><small>Meds</small><b>${medsOf(p).length}</b></div><div><small>Risk</small><b style="color:${riskC(p.risk.admission)}">${p.risk.admission}%</b></div></div>
    <div class="pc-foot">${ab ? `<span class="chip amber">${ab} abnormal</span>` : ''}${od ? `<span class="chip orange">${od} overdue</span>` : ''}<span class="spacer"></span>Last seen ${p.encounters[0] ? rel(p.encounters[0].d) : '—'}</div></div>`;
}
function ptable(list) {
  return `<div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Patient</th><th>NHS no.</th><th>Age</th><th>Problems</th><th>Last BP</th><th>Meds</th><th>Allergies</th><th>Admission risk</th><th>Care gaps</th><th>Last seen</th></tr></thead><tbody>${list.map((p) => { const v = latest(p); return `<tr data-open="${p.id}"><td><div class="who">${av(p, 32)}<b>${esc(p.name)}</b></div></td><td class="mono" style="font-size:12px">${p.nhs}</td><td>${p.age}${sexL(p.sex)}</td><td style="max-width:260px">${p.problems.filter((x) => x.active).map((x) => esc(x.label.replace(/ \(.*\)/, ''))).join(', ') || '<span class="dim">—</span>'}</td><td class="mono" style="color:${v.sys >= 140 ? 'var(--orange)' : 'inherit'}">${v.sys}/${v.dia}</td><td>${medsOf(p).length}</td><td>${p.allergies.map((a) => `<span class="chip red">${esc(a.substance)}</span>`).join(' ') || '<span class="dim">NKDA</span>'}</td><td><span class="riskbar"><i style="width:${p.risk.admission}%;background:${riskC(p.risk.admission)}"></i></span>${p.risk.admission}%</td><td>${overdue(p).length ? `<span class="chip orange">${overdue(p).length} overdue</span>` : '<span class="chip green">Up to date</span>'}</td><td class="dim">${p.encounters[0] ? rel(p.encounters[0].d) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
}

// ---------------------------------------------------------------- inbox
const IB_TABS = [['all', 'All'], ['result', 'Results'], ['rx', 'Prescriptions'], ['letter', 'Letters'], ['message', 'Messages'], ['task', 'Tasks']];
function vInbox() {
  const open = inboxOpen(), list = open.filter((i) => S.ibTab === 'all' || i.kind === S.ibTab);
  const sel = open.find((i) => i.id === S.ibSel) || list[0];
  if (sel) S.ibSel = sel.id;
  return `<div class="ib"><div class="card ib-list"><div class="seg" style="flex-wrap:wrap">${IB_TABS.map(([k, l]) => `<button class="${S.ibTab === k ? 'on' : ''}" data-ibtab="${k}">${l}<span class="n">${open.filter((i) => k === 'all' || i.kind === k).length}</span></button>`).join('')}</div>
    <div class="ib-items">${list.map((i) => { const p = P(i.pid); return `<div class="ib-item ${i.priority === 'high' ? 'high' : ''} ${sel?.id === i.id ? 'on' : ''}" data-ib="${i.id}">${av(p, 34)}<div style="min-width:0"><b>${kindTag(i.kind)}${esc(p.name)}</b><div class="tt">${esc(i.title)}</div><div class="dim" style="font-size:11px;font-weight:600">${esc(i.from)}</div></div><span class="when">${agoMins(i.mins)}</span></div>`; }).join('') || '<div class="empty">Inbox zero 🎉</div>'}</div></div>
    <div class="card ib-read">${sel ? ibDetail(sel) : '<div class="empty" style="padding-top:120px">Nothing selected</div>'}</div></div>`;
}
function ibDetail(i) {
  const p = P(i.pid), v = latest(p);
  let ctx = '';
  if (i.kind === 'result') { const name = i.title.split(':')[0]; const l = p.labs.find((x) => x.name === name); if (l) ctx = `<div class="card-h" style="margin-top:18px"><h3>${esc(l.name)} trend</h3><span class="sub">ref ${l.lo}–${l.hi} ${esc(l.unit)}</span></div>${lineChart({ series: [{ name: l.name, color: l.flag ? 'var(--red)' : 'var(--accent)', pts: l.trend.map((t) => ({ x: t.d, y: t.v })) }], band: [l.lo, l.hi], unit: ' ' + l.unit, h: 170 })}`; }
  if (i.kind === 'rx') ctx = `<div class="card-h" style="margin-top:18px"><h3>Requested items</h3></div>${medsOf(p).filter((m) => i.title.includes(m.name)).map((m) => `<div class="medrow" style="grid-template-columns:1.4fr 1fr 1fr"><div><b>${esc(m.name)} ${esc(m.dose)}</b><small>${esc(m.freq)}</small></div><div><small>For</small><br>${esc(m.for)}</div><div><small>Last issued</small><br>${rel(m.lastIssued)}</div></div>`).join('')}${p.allergies.length ? `<div class="warnbox" style="margin-top:12px">${ic('alert')} Allergy on record: ${p.allergies.map((a) => `${esc(a.substance)} (${esc(a.reaction)})`).join(', ')}</div>` : ''}`;
  if (i.kind === 'letter') ctx = `<div style="margin-top:18px;padding:16px;border-radius:14px;background:var(--panel-2);font-size:13.5px;line-height:1.7"><b>Dear Dr Khan,</b><br>Re: ${esc(p.name)}, DOB ${p.dob}, NHS ${p.nhs}<br><br>${esc(i.title)}. I have discussed this with ${p.sex === 'F' ? 'her' : 'him'} today and ${p.sex === 'F' ? 'she is' : 'he is'} happy with the plan. Please could you continue to monitor in primary care and repeat bloods in 2 weeks.<br><br>Kind regards,<br><span class="muted">${esc(i.from)}</span></div>`;
  if (i.kind === 'message') ctx = `<div style="margin-top:18px;padding:14px 16px;border-radius:16px 16px 16px 4px;background:var(--accent-soft);font-size:14px;max-width:520px">${esc(i.title)}</div><div class="dim" style="font-size:11.5px;margin-top:6px;font-weight:600">via NHS App · ${agoMins(i.mins)} ago</div>`;
  if (i.kind === 'task') ctx = `<dl class="kv2" style="margin-top:18px"><dt>Assigned by</dt><dd>${esc(i.from)}</dd><dt>Priority</dt><dd>${i.priority}</dd><dt>Due</dt><dd>${i.priority === 'high' ? 'Today' : 'This week'}</dd></dl>`;
  const actions = { result: [['ib-done', 'File: no action', ''], ['msg', 'Message patient', ''], ['book', 'Book review', 'btn-accent']], rx: [['ib-approve', 'Approve & sign', 'btn-accent'], ['ib-done', 'Reject', 'btn-danger'], ['msg', 'Ask for review', '']], letter: [['ib-done', 'File', ''], ['task', 'Create task', ''], ['book', 'Book review', 'btn-accent']], message: [['msg', 'Reply', 'btn-accent'], ['book', 'Book appointment', ''], ['ib-done', 'Mark done', '']], task: [['ib-done', 'Complete', 'btn-accent'], ['ib-done', 'Reassign', '']] }[i.kind];
  return `<div style="display:flex;align-items:center;gap:8px">${kindTag(i.kind)}<span class="eyebrow">${({ result: 'Pathology result', rx: 'Repeat prescription', letter: 'Correspondence', message: 'Patient message', task: 'Task' })[i.kind]}</span>${i.priority === 'high' ? '<span class="chip red">High priority</span>' : ''}<span class="spacer"></span><span class="dim" style="font-size:12px;font-weight:600">${esc(i.from)} · ${agoMins(i.mins)} ago</span></div>
    <h2>${esc(i.title)}</h2>
    <div class="li" data-open="${p.id}" style="margin:10px -8px 0;grid-template-columns:auto 1fr auto">${av(p, 42)}<div class="t"><b>${esc(p.name)} · ${p.age}${sexL(p.sex)}</b><span>NHS ${p.nhs} · ${p.problems.filter((x) => x.active).map((x) => esc(x.label)).join(', ') || 'No active problems'}</span></div><div class="r">BP ${v.sys}/${v.dia}<br>Open record →</div></div>
    ${ctx}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:20px">${actions.map(([a, l, c]) => `<button class="btn ${c}" data-act="${a}" data-pid="${p.id}" data-ibid="${i.id}">${l}</button>`).join('')}</div>`;
}

// ---------------------------------------------------------------- live triage
const URANK = { emergency: 0, urgent: 1, routine: 2, self_care: 3 };
const patKey = (c) => c.patientId || (c.patient?.phone || '').replace(/\D/g, '').slice(-10) || (c.patient?.name || c.id).trim().toLowerCase();
const T = () => (S.local.tri ||= { mode: 'cards', show: 'open', q: '' });
function triList() {
  const t = T(), q = t.q.trim().toLowerCase();
  return S.live.filter((c) => {
    if (t.show === 'cleared') { if (!isCleared(c)) return false; }
    else { if (isCleared(c)) return false; if (t.show === 'open' && isClosed(c)) return false; if (t.show === 'closed' && !isClosed(c)) return false; }
    if (!q) return true;
    return [c.id, c.patient?.name, c.patient?.phone, c.patient?.location, c.intake?.chief_complaint].some((v) => String(v || '').toLowerCase().includes(q));
  });
}
function triClear(ids, label) {
  if (!ids.length) return toast('Nothing to clear');
  const now = Date.now(); ids.forEach((id) => (L('cleared')[id] = now)); persist();
  S.lastCleared = ids; render();
  toastUndo(label || `${ids.length} card${ids.length > 1 ? 's' : ''} cleared from the board`);
}
function triRestore(ids) { ids.forEach((id) => delete L('cleared')[id]); persist(); render(); toast(`${ids.length} card${ids.length > 1 ? 's' : ''} restored`); }
function toastUndo(msg) {
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `${ic('check', 2.6).replace('<svg', '<svg width="16" height="16"')}<span>${esc(msg)}</span><button class="btn btn-sm" data-act="tri-undo" style="margin-left:10px;pointer-events:auto">Undo</button>`;
  $('#toasts').appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 6000);
}
function vTriage() {
  if (S.liveErr && !S.live.length) return `<div class="card empty" style="padding:60px">${ic('pulse')}<h3 style="margin:10px 0 4px;color:var(--text)">Live triage needs the Nura Health server</h3>Run <span class="mono">npm start</span> and open this page at <span class="mono">localhost:3000/gp.html</span>.</div>`;
  const t = T(), list = triList();
  const board = S.live.filter((c) => !isCleared(c));
  const by = { emergency: [], urgent: [], routine: [], self_care: [], waiting: [] };
  board.filter((c) => !isClosed(c)).forEach((c) => (by[c.triage?.urgency] || by.waiting).push(c));
  const counts = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length]));
  const nOpen = board.filter((c) => !isClosed(c)).length, nClosed = board.filter(isClosed).length, nCleared = S.live.filter(isCleared).length;
  const clr = (id) => t.show === 'cleared'
    ? `<button class="btn btn-sm" data-act="tri-restore" data-cid="${esc(id)}" title="Put back on the board">Restore</button>`
    : `<button class="icon-btn tri-x" data-act="tri-clear" data-cid="${esc(id)}" title="Clear from the board (the record is kept)">${ic('x')}</button>`;
  const card = (c) => { const u = URG[c.triage?.urgency] || ['Awaiting triage', 'var(--dim)']; const pr = c.triage?.probabilities || {}; const sib = S.live.filter((x) => x.id !== c.id && patKey(x) === patKey(c) && !isCleared(x)).length; return `<div class="card tcard fade-in${isClosed(c) ? ' done' : ''}" style="--c:${u[1]};cursor:pointer" data-live="${esc(c.id)}"><div style="display:flex;align-items:center;gap:8px"><span class="chip" style="color:${u[1]};background:color-mix(in srgb, ${u[1]} 13%, transparent)"><span class="d"></span>${u[0]}</span>${c.status === 'replied' ? '<span class="chip green">Replied</span>' : ''}${c.status === 'closed' ? '<span class="chip">Closed</span>' : ''}${c.status === 'in_review' ? '<span class="chip blue">In review</span>' : ''}${c.status === 'intake' ? '<span class="chip live red"><span class="d"></span>On call with Steve</span>' : ''}<span class="spacer"></span><span class="mono dim" style="font-size:11.5px;white-space:nowrap">${esc(c.id)} · ${timeAgo(c.createdAt)}</span>${clr(c.id)}</div>
    <h4 style="margin-top:10px">${esc(c.patient?.name || 'Patient')} <em class="ag" style="font-style:normal">${esc(c.patient?.age || '')}${c.patient?.sex ? ' ' + esc(c.patient.sex[0].toUpperCase()) : ''} · ${esc(c.patient?.location || '')}</em></h4>
    <b style="font-size:14px;display:block;margin-top:6px">${esc(c.intake?.chief_complaint || 'Intake in progress')}</b><p>${esc(c.intake?.summary || '')}</p>
    ${Object.keys(pr).length ? `<div class="probbar">${['emergency', 'urgent', 'routine', 'self_care'].map((k) => `<i style="width:${(pr[k] || 0) * 100}%;background:${URG[k][1]}" title="${URG[k][0]} ${Math.round((pr[k] || 0) * 100)}%"></i>`).join('')}</div>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${c.intake?.allergies && !/none/i.test(c.intake.allergies) ? `<span class="chip red">${esc(c.intake.allergies)}</span>` : ''}${c.triage?.specialty ? `<span class="chip violet">${esc(c.triage.specialty.replace(/_/g, ' '))}</span>` : ''}${c.media?.length ? `<span class="chip blue">${c.media.length} photo${c.media.length > 1 ? 's' : ''}</span>` : ''}${sib ? `<span class="chip" data-act="tri-group" title="Show all requests from this patient">+${sib} more from this patient</span>` : ''}<span class="spacer"></span><button class="btn btn-sm btn-accent" data-act="case" data-cid="${esc(c.id)}">Open case</button></div></div>`; };

  // group by patient
  const groups = new Map(); list.forEach((c) => { const k = patKey(c); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); });
  const G = [...groups.values()].map((cs) => { cs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); const top = cs.reduce((m, c) => ((URANK[c.triage?.urgency] ?? 9) < (URANK[m.triage?.urgency] ?? 9) ? c : m), cs[0]); return { cs, top, latest: cs[0] }; })
    .sort((a, b) => (URANK[a.top.triage?.urgency] ?? 9) - (URANK[b.top.triage?.urgency] ?? 9) || new Date(b.latest.createdAt) - new Date(a.latest.createdAt));
  const gcard = ({ cs, top, latest }) => { const u = URG[top.triage?.urgency] || ['Awaiting triage', 'var(--dim)']; const p = latest.patient || {}; const ids = cs.map((c) => c.id); const older = ids.slice(1);
    return `<div class="card tcard pgroup fade-in" style="--c:${u[1]}"><div style="display:flex;align-items:center;gap:10px"><span class="pg-av" style="color:${u[1]};background:color-mix(in srgb, ${u[1]} 14%, transparent)">${esc((p.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span><div style="flex:1;min-width:0"><h4>${esc(p.name || 'Patient')} <em class="ag" style="font-style:normal">${esc(p.age || '')}${p.sex ? ' ' + esc(p.sex[0].toUpperCase()) : ''} · ${esc(p.location || '')}</em></h4><span class="dim" style="font-size:12px;font-weight:600">${cs.length} request${cs.length > 1 ? 's' : ''} · latest ${timeAgo(latest.createdAt)}${p.phone ? ` · ${esc(p.phone)}` : ''}</span></div><span class="chip" style="color:${u[1]};background:color-mix(in srgb, ${u[1]} 13%, transparent)" title="Highest priority among these requests"><span class="d"></span>${u[0]}</span></div>
      <div class="pg-list">${cs.slice(0, 6).map((c) => { const cu = URG[c.triage?.urgency] || ['Waiting', 'var(--dim)']; return `<div class="pg-row" data-live="${esc(c.id)}"><i style="background:${cu[1]}"></i><div><b>${esc(c.intake?.chief_complaint || (c.status === 'intake' ? 'Talking to Steve now' : 'Intake in progress'))}</b><span class="mono">${esc(c.id)} · ${timeAgo(c.createdAt)}${isClosed(c) ? ' · closed' : ''}</span></div>${clr(c.id)}</div>`; }).join('')}${cs.length > 6 ? `<div class="dim" style="font-size:12px;padding:6px 10px">+${cs.length - 6} older request${cs.length - 6 > 1 ? 's' : ''}</div>` : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${t.show === 'cleared' ? `<button class="btn btn-sm" data-act="tri-restore" data-cids="${esc(ids.join(','))}">Restore all ${cs.length}</button>` : `${older.length ? `<button class="btn btn-sm" data-act="tri-clear" data-cids="${esc(older.join(','))}" title="Keep only the most recent request on the board">Clear ${older.length} older</button>` : ''}<button class="btn btn-sm" data-act="tri-clear" data-cids="${esc(ids.join(','))}">Clear all</button>`}<span class="spacer"></span><button class="btn btn-sm btn-accent" data-act="case" data-cid="${esc(latest.id)}">Open latest</button></div></div>`; };

  const seg = (key, opts) => `<div class="seg">${opts.map(([v, l, n]) => `<button class="${t[key] === v ? 'on' : ''}" data-tri="${key}:${v}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
  const closedVisible = list.filter(isClosed).map((c) => c.id);
  const dupIds = [...groups.values()].flatMap((cs) => cs.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(1).map((c) => c.id));
  const bar = `<div class="tri-bar">${seg('mode', [['cards', 'All cards'], ['patient', 'By patient']])}${seg('show', [['open', 'Open', nOpen], ['closed', 'Closed', nClosed], ['all', 'All', nOpen + nClosed], ['cleared', 'Cleared', nCleared]])}<input id="triq" class="inp" placeholder="Search name, phone, ID or complaint" value="${esc(t.q)}"><span class="spacer"></span>${t.show === 'cleared'
    ? (nCleared ? `<button class="btn" data-act="tri-restore" data-cids="${esc(list.map((c) => c.id).join(','))}">Restore all</button>` : '')
    : `${closedVisible.length ? `<button class="btn" data-act="tri-clear" data-cids="${esc(closedVisible.join(','))}" title="Remove closed and replied requests from the board">Clear closed <span class="n">${closedVisible.length}</span></button>` : ''}${dupIds.length ? `<button class="btn" data-act="tri-clear" data-cids="${esc(dupIds.join(','))}" title="Keep only each patient's most recent request">Clear repeats <span class="n">${dupIds.length}</span></button>` : ''}${list.length ? `<button class="btn ${S.triArm ? 'btn-danger' : ''}" data-act="tri-clear-all">${S.triArm ? `Click again to clear ${list.length}` : 'Clear board'}</button>` : ''}`}</div>`;
  const empty = t.show === 'cleared' ? 'Nothing cleared. Cards you clear go here so you can restore them.' : t.q ? 'No requests match that search.' : t.show === 'open' ? 'All clear. No open Nura Health requests.' : 'No Nura Health check-ins yet. Open /patient to start one.';
  return `<div class="kpis" style="grid-template-columns:repeat(5,1fr)">${['emergency', 'urgent', 'routine', 'self_care', 'waiting'].map((k) => `<div class="card kpi" style="--c:${URG[k]?.[1] || 'var(--dim)'};cursor:default"><b style="color:${URG[k]?.[1] || 'var(--muted)'}">${counts[k]}</b><span>${URG[k]?.[0] || 'Awaiting triage'}</span></div>`).join('')}</div>
    ${bar}
    <div class="tri-grid">${(t.mode === 'patient' ? G.map(gcard) : list.map(card)).join('') || `<div class="card empty">${empty}</div>`}</div>`;
}

// ---------------------------------------------------------------- analytics
function vAnalytics() {
  const a = S.panel.analytics, W = a.weeks, ps = S.panel.patients;
  const rows = W.map((w) => ({ label: fmtShort(w.w * 7).replace(/ \w+$/, (s) => s), 'Face to face': w.f2f, Telephone: w.phone, Video: w.video, Online: w.online }));
  const tot = W.at(-1), prev = W.at(-2), sum = (w) => w.f2f + w.phone + w.video + w.online;
  const regs = {}; ps.forEach((p) => p.problems.filter((x) => x.active).forEach((x) => { const k = x.label.replace(/ \(.*\)/, ''); regs[k] = (regs[k] || 0) + 1; }));
  const regList = Object.entries(regs).sort((a, b) => b[1] - a[1]).slice(0, 12), regMax = regList[0][1];
  const rc = {}; ps.forEach((p) => p.recalls.forEach((r) => { const o = (rc[r.what] ||= { t: 0, ok: 0 }); o.t++; if (r.status !== 'overdue' || L('recallDone')[p.id + '|' + r.what]) o.ok++; }));
  const rings = Object.entries(rc).filter(([, v]) => v.t >= 3).sort((a, b) => b[1].t - a[1].t).slice(0, 10);
  const bands = ['0–17', '18–39', '40–64', '65–79', '80+'], band = (x) => (x < 18 ? 0 : x < 40 ? 1 : x < 65 ? 2 : x < 80 ? 3 : 4);
  const pyr = bands.map((_, i) => ({ f: ps.filter((p) => p.sex === 'F' && band(p.age) === i).length, m: ps.filter((p) => p.sex === 'M' && band(p.age) === i).length })), pm = Math.max(...pyr.flatMap((x) => [x.f, x.m]));
  const kp = (label, v, d, c) => `<div class="card kpi" style="cursor:default;--c:${c}"><b>${v}</b><span>${label}</span><span class="delta">${d}</span></div>`;
  return `<div class="kpis" style="grid-template-columns:repeat(5,1fr)">${kp('Appointments this week', sum(tot), `${sum(tot) >= sum(prev) ? '▲' : '▼'} ${Math.abs(sum(tot) - sum(prev))}`, 'var(--accent)')}${kp('Did-not-attend rate', tot.dna + '%', tot.dna < prev.dna ? '▼ improving' : '▲ watch', tot.dna < prev.dna ? 'var(--green)' : 'var(--orange)')}${kp('Online consultations', tot.online, `${Math.round((tot.online / sum(tot)) * 100)}% of total`, 'var(--violet)')}${kp('Days to routine appt', '6.4', '▼ 1.1 vs last month', 'var(--green)')}${kp('Nura Health check-ins', S.live.length, 'live this session', 'var(--red)')}</div>
  <div class="an-grid">
    <div class="card"><div class="card-h"><h3>Appointments by type</h3><span class="sub">weekly</span><span class="spacer"></span><div class="legend"><span><i style="background:var(--accent)"></i>Face to face</span><span><i style="background:var(--violet)"></i>Telephone</span><span><i style="background:var(--blue)"></i>Video</span><span><i style="background:var(--pink)"></i>Online</span></div></div>${stackedBars(rows, ['Face to face', 'Telephone', 'Video', 'Online'], ['var(--accent)', 'var(--violet)', 'var(--blue)', 'var(--pink)'])}</div>
    <div class="card"><div class="card-h"><h3>Did-not-attend rate</h3><span class="sub">target under 5%</span></div>${lineChart({ series: [{ name: 'DNA', color: 'var(--orange)', pts: W.map((w) => ({ x: w.w * 7, y: w.dna })) }], band: [0, 5], unit: '%', h: 200, yMin: 0 })}</div>
    <div class="card"><div class="card-h"><h3>Disease registers</h3><span class="sub">demo panel</span></div>${regList.map(([k, v]) => `<div class="regbar"><span>${esc(k)}</span><div class="b"><i style="width:${(v / regMax) * 100}%"></i></div><span class="n">${v}</span></div>`).join('')}</div>
    <div class="card"><div class="card-h"><h3>Care-gap completion</h3><span class="sub">not overdue</span></div><div class="rings">${rings.map(([k, v]) => { const pc = (v.ok / v.t) * 100; return `<div class="ring">${ring(pc, pc >= 75 ? 'var(--green)' : pc >= 50 ? 'var(--amber)' : 'var(--red)')}${esc(k)}<div class="dim" style="font-size:11px">${v.ok}/${v.t}</div></div>`; }).join('')}</div></div>
    <div class="card"><div class="card-h"><h3>Age & sex profile</h3><span class="spacer"></span><div class="legend"><span><i style="background:var(--pink)"></i>Female</span><span><i style="background:var(--blue)"></i>Male</span></div></div>${pyr.map((x, i) => `<div style="display:grid;grid-template-columns:1fr 60px 1fr;gap:8px;align-items:center;margin:6px 0;font-size:12px;font-weight:700"><div style="display:flex;justify-content:flex-end;align-items:center;gap:6px"><span class="dim">${x.f}</span><div style="height:16px;border-radius:6px 0 0 6px;background:var(--pink);width:${(x.f / pm) * 100}%"></div></div><div style="text-align:center" class="muted">${bands[i]}</div><div style="display:flex;align-items:center;gap:6px"><div style="height:16px;border-radius:0 6px 6px 0;background:var(--blue);width:${(x.m / pm) * 100}%"></div><span class="dim">${x.m}</span></div></div>`).join('')}</div>
    <div class="card"><div class="card-h"><h3>Highest admission risk</h3></div><div class="list">${[...ps].sort((a, b) => b.risk.admission - a.risk.admission).slice(0, 7).map((p) => `<div class="li" data-open="${p.id}">${av(p, 32)}<div class="t"><b>${esc(p.name)} <em class="ag" style="font-style:normal">${p.age}${sexL(p.sex)}</em></b><span>${p.problems.filter((x) => x.active).map((x) => esc(x.label.replace(/ \(.*\)/, ''))).join(', ')}</span></div><div class="r" style="color:${riskC(p.risk.admission)};font-weight:800;font-size:13px">${p.risk.admission}%</div></div>`).join('')}</div></div>
  </div>`;
}


// ---------------------------------------------------------------- Insights (Parallel Web API via /api/insights, de-identified)
const INS_CHIPS = [
  ['What should I rule out today?', 'Red flags and differentials I should rule out'],
  ['Medication safety check', 'Any interactions, allergy conflicts or monitoring needed with their medicines'],
  ['Investigations & referral', 'Which investigations are indicated, and what are the referral thresholds'],
  ['Guidance for this patient', 'Current NICE guidance relevant to this patient'],
  ['Safety-netting advice', 'What safety-netting advice should I give'],
];
S.ins = S.ins || {};
function patientProfile(p) {
  const meds = medsOf(p).map((m) => m.name);
  const ab = abnormal(p).map((l) => `${l.name} ${l.value} ${l.unit}${l.flag ? ' (' + l.flag + ')' : ''}`);
  const v = p.vitals?.[p.vitals.length - 1];
  return {
    age: p.age, sex: p.sex === 'F' ? 'female' : 'male', reason: p.today?.reason || '', notes: p.flags?.join('; ') || '',
    conditions: (p.problems || []).filter((x) => x.active).map((x) => x.label), medications: meds,
    allergies: (p.allergies || []).map((a) => a.substance || a.name || String(a)), abnormal_results: ab,
    due_reviews: overdue(p).map((r) => r.what),
    vitals: v ? `BP ${v.sys}/${v.dia}, HR ${v.hr}, SpO2 ${v.spo2}%, T ${v.temp}, RR ${v.rr}` : '',
    smoking: p.smoking, alcohol: p.alcohol, bmi: p.bmi,
  };
}
function caseProfile(c, h) {
  const it = c.intake || {}, tr = c.triage || {}, hp = h?.p;
  const notes = [it.onset && 'Onset ' + it.onset, it.duration && 'Duration ' + it.duration, it.severity && `Severity ${it.severity}/10`, it.site && 'Site ' + it.site, it.character && 'Character ' + it.character, it.associated_symptoms && 'Associated: ' + it.associated_symptoms, it.aggravating_relieving && 'Better/worse: ' + it.aggravating_relieving, it.red_flags && 'Red flags: ' + it.red_flags, tr.summary && 'Triage: ' + tr.summary].filter(Boolean).join('. ');
  return {
    age: Number(c.patient?.age || hp?.age) || null, sex: c.patient?.sex || hp?.sex || '', reason: it.chief_complaint || '', notes,
    conditions: [it.past_history, it.past_medical_history].filter(Boolean), medications: [it.medications].filter(Boolean),
    allergies: it.allergies && !/^(none|no|nkda)/i.test(it.allergies) ? [it.allergies] : [], abnormal_results: [], due_reviews: [], vitals: '',
  };
}
function insList(items, cls = '') { return items?.length ? `<ul class="ins-ul ${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted" style="font-size:13px">Nothing to add.</p>'; }
const LK = { 'must-exclude': ['Must exclude', 'red'], likely: ['Likely', 'green'], possible: ['Possible', 'amber'] };
function insState(key) { return S.ins[key] || (S.ins[key] = { q: '', f: '', loading: false, items: [], sel: -1, err: '', ruled: [], asked: [], open: {} }); }
function insightsPanel(key, profile, kind) {
  const st = insState(key);
  S.ins._cur = { key, kind };
  const r = st.items[st.sel]?.res;
  const known = [profile.age && `${profile.age}${profile.sex ? ' ' + profile.sex[0].toUpperCase() : ''}`, profile.reason, profile.conditions?.length && `${profile.conditions.length} conditions`, profile.medications?.length && `${profile.medications.length} medicines`, profile.allergies?.length && 'allergies'].filter(Boolean);
  const dx = (r?.differentials || []).filter((d) => !st.ruled.includes(d.condition));
  const ruledOut = st.ruled.length ? `<div class="ins-ruled"><span>Ruled out:</span>${st.ruled.map((c) => `<button class="chip" data-act="ins-unrule" data-key="${esc(key)}" data-c="${esc(c)}" title="Put back">${esc(c)} ${ic('x')}</button>`).join('')}</div>` : '';
  const hist = st.items.length > 1 ? `<div class="ins-hist"><span>Thread</span>${st.items.map((it, i) => `<button class="chip ${i === st.sel ? 'violet' : ''}" data-act="ins-pick" data-key="${esc(key)}" data-i="${i}" title="${esc(it.q)}">${i + 1}. ${esc(it.focus || it.q).slice(0, 34)}</button>`).join('')}</div>` : '';
  const res = st.loading
    ? `<div class="card ins-load"><div class="ins-spin"></div><div><b>Searching NICE, CKS, BNF and NHS guidance…</b><p class="muted">Parallel is reading current guidance for this patient.</p></div></div>`
    : st.err ? `<div class="warnbox">${ic('alert')} ${esc(st.err)}</div>` : '';
  const card = r && !st.loading ? `<div class="card ins-res">
        <div class="card-h"><h3>${ic('flask')} ${r.focus ? 'Deep dive: ' + esc(r.focus) : 'Insight'}</h3><span class="spacer"></span><span class="chip ${r.source === 'parallel' ? 'green' : 'amber'}">${r.source === 'parallel' ? 'Live · Parallel Web API' : r.fallback ? 'Demo (live call failed)' : 'Demo data'}</span></div>
        <div class="ins-q">“${esc(r.question)}”</div>
        <div class="ins-head">${esc(r.headline)}</div><p class="ins-ans">${esc(r.answer)}</p>
        ${dx.length ? `<h4>Differentials · click to explore</h4><div class="ins-dx">${dx.map((d) => { const lk = LK[d.likelihood] || LK.possible, o = st.open[d.condition]; return `<div class="ins-d ${d.likelihood === 'must-exclude' ? 'must' : ''} ${o ? 'open' : ''}">
          <button class="ins-dh" data-act="ins-tog" data-key="${esc(key)}" data-c="${esc(d.condition)}"><span class="chip ${lk[1]}">${lk[0]}</span><b>${esc(d.condition)}</b><i>${ic('plus')}</i></button>
          ${o ? `<div class="ins-db"><div><h5>For</h5>${insList(d.for)}</div><div><h5>Against / missing</h5>${insList(d.against)}</div><div><h5>To confirm or exclude</h5>${insList(d.next_steps)}</div>
            <div class="ins-da"><button class="btn btn-sm btn-accent" data-act="ins-run" data-key="${esc(key)}" data-q="${esc('Tell me more about ' + d.condition + ': how to confirm or exclude it in this patient, red flags, management and when to refer')}" data-focus="${esc(d.condition)}">${ic('flask')} Explore this</button><button class="btn btn-sm" data-act="ins-rule" data-key="${esc(key)}" data-c="${esc(d.condition)}">${ic('check')} Rule out</button></div></div>` : ''}</div>`; }).join('')}</div>` : ''}
        ${r.ask_patient?.length ? `<h4 style="margin-top:14px">Ask the patient next · tick when done</h4><div class="ins-ask-l">${r.ask_patient.map((x) => `<label><input type="checkbox" data-act="ins-ask" data-key="${esc(key)}" data-t="${esc(x)}" ${st.asked.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>` : ''}
        <div class="ins-grid" style="margin-top:14px">
          <div><h4>Red flags and risks</h4>${insList(r.considerations)}</div>
          <div><h4>Medication checks</h4>${insList(r.medication_checks, /None identified/i.test((r.medication_checks || [])[0] || '') ? '' : 'warn')}</div>
          <div><h4>Suggested actions</h4>${insList(r.suggested_actions)}</div>
          <div><h4>Tell the patient</h4>${insList(r.patient_information)}</div>
        </div>
        ${r.guidance?.length ? `<h4 style="margin-top:14px">Guidance</h4><div class="ins-guid">${r.guidance.map((g) => `<div><b>${esc(g.topic)}</b><span>${esc(g.point)}</span></div>`).join('')}</div>` : ''}
        ${r.citations?.length ? `<h4 style="margin-top:14px">Sources</h4><div class="ins-src">${r.citations.slice(0, 8).map((c) => `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.title || new URL(c.url).hostname)}</a>`).join('')}</div>` : ''}
        ${r.follow_ups?.length ? `<h4 style="margin-top:14px">Ask next</h4><div class="ins-chips">${r.follow_ups.map((q) => `<button class="chip ins-chip" data-act="ins-run" data-key="${esc(key)}" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
        <p class="ins-disc">${esc(r.disclaimer || 'Decision support only.')}</p>
        <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-sm" data-act="ins-note" data-key="${esc(key)}">${ic('file')} Copy to consultation note</button></div>
      </div>` : '';
  return `<div class="stack" style="max-width:920px"><div class="card ins-ask">
    <div class="card-h"><h3>${ic('flask')} Health insights</h3><span class="spacer"></span><span class="sub">Powered by Parallel Web API</span></div>
    <p class="muted" style="font-size:13px;margin:-4px 0 10px">Ask a clinical question, add what you find on examination, then explore, rule out and refine. Only de-identified clinical details are sent (no name, NHS number or contact data): ${esc(known.join(' · ') || 'no details yet')}.</p>
    <div class="ins-chips">${INS_CHIPS.map(([l, q]) => `<button class="chip ins-chip" data-act="ins-run" data-key="${esc(key)}" data-q="${esc(q)}">${esc(l)}</button>`).join('')}</div>
    <textarea id="ins-q" class="ins-ta" rows="2" placeholder="Ask anything, e.g. What could explain her tiredness and low haemoglobin?" data-key="${esc(key)}" data-fld="q">${esc(st.q)}</textarea>
    <textarea id="ins-f" class="ins-ta" rows="2" style="margin-top:8px" placeholder="Your findings (optional): examination, observations, what the patient told you. Added to every question, so insights update as you learn more." data-key="${esc(key)}" data-fld="f">${esc(st.f)}</textarea>
    <div style="display:flex;gap:8px;margin-top:8px;align-items:center"><span class="dim" style="font-size:12px">${st.items.length ? `${st.items.length} in this thread` : 'Tip: leave the question blank for an overall review'}</span><span class="spacer"></span>${st.items.length ? `<button class="btn btn-sm" data-act="ins-reset" data-key="${esc(key)}">Clear thread</button>` : ''}<button class="btn btn-accent" data-act="ins-run" data-key="${esc(key)}" ${st.loading ? 'disabled' : ''}>${ic('flask')} ${st.items.length ? 'Ask / refine' : 'Get insights'}</button></div>
  </div>${hist}${ruledOut}${res}${card}</div>`;
}
function dInsights(p) { return insightsPanel('p:' + p.id, patientProfile(p), 'patient'); }
function insProfile(key) { const base = key.startsWith('p:') ? (P(key.slice(2)) && patientProfile(P(key.slice(2)))) : (() => { const c = S.live.find((x) => x.id === key.slice(2)); return c && caseProfile(c, S.case?.hist); })(); if (!base) return null; const st = insState(key); return { ...base, gp_findings: st.f, ruled_out_by_gp: st.ruled, already_asked: st.asked }; }
function insRerender(kind) { return kind === 'case' ? (S.case && renderCase()) : (S.drawer && renderDrawer()); }
async function insRun(key, q, focus) {
  const st = insState(key), kind = key.startsWith('c:') ? 'case' : 'patient';
  const question = (q || $('#ins-q')?.value || '').trim(); if (!q) st.q = question; else st.q = '';
  const profile = insProfile(key); if (!profile) return;
  st.loading = true; st.err = ''; insRerender(kind);
  try { const res = await capi('/api/insights', 'POST', { profile, question }); st.items.push({ q: question || 'Overall review', focus: focus || res.focus || '', res }); st.sel = st.items.length - 1; }
  catch (e) { st.err = 'Could not fetch insights: ' + e.message; }
  st.loading = false; insRerender(kind);
}


// ---------------------------------------------------------------- patient drawer
const DTABS = [['summary', 'Summary'], ['results', 'Vitals & results'], ['meds', 'Medications'], ['timeline', 'Timeline'], ['care', 'Care plan'], ['insights', 'Insights'], ['consult', 'Consultation']];
function openPatient(id, tab = 'summary') { S.drawer = { id, tab, lab: null, tlf: 'all' }; renderDrawer(); }
function closeDrawer() { S.drawer = null; $('#drawer-root').innerHTML = ''; }

// Repaint a drawer only when its markup changed; on re-paint keep scroll and skip the entrance animation (stops the flicker on every poll).
function paint(root, html) {
  if (!root) return;
  const had = !!root.firstChild;
  if (had && root._h === html) return;
  const bodyEl = root.querySelector('.dr-body'), sc = bodyEl ? bodyEl.scrollTop : 0;
  root.classList.toggle('no-anim', had);
  root.innerHTML = html; root._h = html;
  if (had && sc) { const b = root.querySelector('.dr-body'); if (b) b.scrollTop = sc; }
}
function renderDrawer() {
  const p = P(S.drawer.id); if (!p) return closeDrawer();
  const tab = S.drawer.tab, inConsult = S.consult?.pid === p.id;
  const counts = { meds: medsOf(p).length, results: p.labs.length, timeline: p.encounters.length + eventsOf(p).length, care: overdue(p).length || '' };
  const body = ({ summary: dSummary, results: dResults, meds: dMeds, timeline: dTimeline, care: dCare, insights: dInsights, consult: dConsult })[tab](p);
  const keep = $('#cn-text')?.value;
  paint($('#drawer-root'), `<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog" aria-label="Patient record">
    <div class="dr-head"><div class="dr-id">${av(p, 84, 26)}<div style="min-width:0"><div class="eyebrow">Patient record${p.today ? ` · appointment ${p.today.time}` : ''}</div><h2>${esc(p.name)}</h2>
      <div class="dr-meta"><span><b>${p.age}</b> ${p.sex === 'F' ? 'female' : 'male'}</span><span>DOB <b>${p.dob}</b></span><span>NHS <span class="nhs" data-act="copy" data-copy="${p.nhs}" title="Click to copy">${p.nhs}</span></span><span>${esc(p.phone)}</span><span>Usual GP <b>${esc(p.usualGp)}</b></span></div>
      <div class="dr-flags">${p.flags.map((f) => `<span class="chip violet">${esc(f)}</span>`).join('')}${p.risk.frailty !== 'Fit' ? `<span class="chip orange">Frailty: ${p.risk.frailty}</span>` : ''}${overdue(p).length ? `<span class="chip amber">${overdue(p).length} overdue recall${overdue(p).length > 1 ? 's' : ''}</span>` : ''}${abnormal(p).length ? `<span class="chip pink">${abnormal(p).length} abnormal result${abnormal(p).length > 1 ? 's' : ''}</span>` : ''}<span class="chip">${esc(p.language)}</span></div></div>
      <div class="dr-actions">${inConsult ? `<span class="timer" data-timer>00:00</span><button class="btn btn-accent" data-act="consult-end" data-pid="${p.id}">${ic('stop')} End & save</button>` : `<button class="btn btn-accent" data-act="consult" data-pid="${p.id}">${ic('play')} Consult</button>`}<button class="btn" data-act="book" data-pid="${p.id}">${ic('cal')} Book</button><button class="btn" data-act="msg" data-pid="${p.id}">${ic('send')} Message</button><button class="btn" data-act="rx" data-pid="${p.id}">${ic('pill')} Prescribe</button><button class="btn" data-act="refer" data-pid="${p.id}">${ic('share')} Refer</button><button class="icon-btn" data-act="close" title="Close (Esc)">${ic('x')}</button></div></div>
      ${p.allergies.length ? `<div class="alert-strip">${ic('alert')} Allergies: ${p.allergies.map((a) => `${esc(a.substance)}, ${esc(a.reaction.toLowerCase())} (${esc(a.severity.toLowerCase())})`).join(' · ')}</div>` : ''}
      <div class="dtabs">${DTABS.map(([k, l]) => `<button class="dtab ${tab === k ? 'on' : ''}" data-dtab="${k}">${l}${counts[k] ? `<span class="n">${counts[k]}</span>` : ''}</button>`).join('')}</div></div>
    <div class="dr-body">${body}</div></aside>`);
  if (keep !== undefined && $('#cn-text')) $('#cn-text').value = keep;
  tick();
}
function dSummary(p) {
  const v = latest(p), vs = p.vitals;
  const tile = (l, val, u, series, color, cls = '') => `<div class="vtile ${cls}"><small>${l}</small><b>${val}<i>${u}</i></b><span class="when">${rel(v.d)}</span>${spark(series, color, 64, 26)}</div>`;
  const R = p.risk;
  return `${p.today ? `<div class="card" style="margin-bottom:16px;display:flex;gap:14px;align-items:center;background:linear-gradient(120deg, var(--accent-soft), var(--violet-soft))"><span class="mode-ic" style="width:40px;height:40px;border-radius:12px;background:var(--panel-solid)">${ic(MODE[p.today.mode][0])}</span><div style="flex:1"><div class="eyebrow">Today ${p.today.time} · ${esc(p.today.type)} · ${MODE[p.today.mode][1]}</div><b style="font-size:16px">“${esc(p.today.reason)}”</b></div><span class="st ${apptStatus(p)}">${ST_LABEL[apptStatus(p)]}</span></div>` : ''}
  <div class="g2"><div class="stack">
    <div class="card"><div class="card-h"><h3>Problems</h3><span class="sub">${p.problems.filter((x) => x.active).length} active</span></div>${p.problems.map((x) => `<div class="prob ${x.active ? '' : 'past'}"><span class="chip ${x.active ? 'teal' : ''}">${x.active ? 'Active' : 'Past'}</span><b>${esc(x.label)}</b><span class="y">since ${x.since}</span></div>`).join('') || '<div class="empty">No problems recorded</div>'}</div>
    <div class="card"><div class="card-h"><h3>Current medication</h3><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-dtab="meds">Manage →</button></div>${medsOf(p).map((m) => `<div class="prob"><span class="mode-ic" style="color:var(--blue)">${ic('pill')}</span><b>${esc(m.name)} <span class="muted" style="font-weight:600">${esc(m.dose)}</span></b><span class="y">${esc(m.freq)}</span></div>`).join('') || '<div class="empty">No medication</div>'}</div>
    <div class="card"><div class="card-h"><h3>Recent activity</h3><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-dtab="timeline">Timeline →</button></div><div class="tl">${timelineItems(p).slice(0, 4).map(tlItem).join('')}</div></div>
  </div><div class="stack">
    <div class="card"><div class="card-h"><h3>Latest vitals</h3><span class="sub">${fmtD(v.d)}</span></div><div class="vit-tiles">
      ${tile('Blood pressure', `${v.sys}/${v.dia}`, 'mmHg', vs.map((x) => x.sys), 'var(--violet)', v.sys >= 140 ? 'warn' : '')}${tile('Heart rate', v.hr, 'bpm', vs.map((x) => x.hr), 'var(--pink)', v.hr > 100 ? 'bad' : '')}${tile('SpO₂', v.spo2, '%', vs.map((x) => x.spo2), 'var(--blue)', v.spo2 < 94 ? 'bad' : '')}
      ${tile('Weight', v.weight, 'kg', vs.map((x) => x.weight), 'var(--accent)')}${tile('BMI', p.bmi ?? '—', '', vs.map((x) => x.weight), 'var(--amber)', p.bmi >= 30 ? 'warn' : '')}${tile('Temp', v.temp, '°C', vs.map((x) => x.temp), 'var(--orange)', v.temp >= 37.8 ? 'warn' : '')}</div></div>
    <div class="card"><div class="card-h"><h3>Risk scores</h3></div>
      ${R.qrisk != null ? `<div class="gauge">${ring(Math.min(100, R.qrisk * 2), R.qrisk >= 10 ? 'var(--orange)' : 'var(--green)', R.qrisk + '%')}<div><b>QRISK3 10-year CVD risk</b><span>${R.qrisk >= 10 ? 'Above 10%: offer statin, review lifestyle' : 'Below treatment threshold'}</span></div></div>` : ''}
      <div class="gauge">${ring(R.admission, riskC(R.admission))}<div><b>Emergency admission risk (12 months)</b><span>${R.admission >= 50 ? 'High: consider care coordinator review' : 'Low to moderate'}</span></div></div>
      ${R.cha2ds2vasc != null ? `<div class="gauge">${ring((R.cha2ds2vasc / 9) * 100, 'var(--violet)', R.cha2ds2vasc)}<div><b>CHA₂DS₂-VASc</b><span>${R.cha2ds2vasc >= 2 ? 'Anticoagulation indicated' : 'Consider anticoagulation'}</span></div></div>` : ''}
      <div class="gauge">${ring({ Fit: 10, Mild: 40, Moderate: 65, Severe: 90 }[R.frailty], { Fit: 'var(--green)', Mild: 'var(--amber)', Moderate: 'var(--orange)', Severe: 'var(--red)' }[R.frailty], R.frailty[0])}<div><b>Electronic frailty index</b><span>${R.frailty}</span></div></div></div>
    <div class="card"><div class="card-h"><h3>About ${esc(p.name.split(' ')[0])}</h3></div><dl class="kv2"><dt>Lives</dt><dd>${esc(p.lives)}</dd><dt>Occupation</dt><dd>${esc(p.occupation)}</dd><dt>Language</dt><dd>${esc(p.language)}</dd><dt>Next of kin</dt><dd>${esc(p.nextOfKin)}</dd><dt>Smoking</dt><dd>${esc(p.smoking)}</dd><dt>Alcohol</dt><dd>${esc(p.alcohol)}</dd><dt>Address</dt><dd>${esc(p.address)}</dd><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Registered</dt><dd>since ${p.registered}</dd></dl></div>
  </div></div>`;
}
function dResults(p) {
  const vs = p.vitals, sel = p.labs.find((l) => l.name === S.drawer.lab) || abnormal(p)[0] || p.labs[0];
  return `<div class="g2"><div class="stack">
    <div class="card"><div class="card-h"><h3>Blood pressure</h3><span class="sub">target under 140/90</span><span class="spacer"></span><div class="legend"><span><i style="background:var(--violet)"></i>Systolic</span><span><i style="background:var(--accent)"></i>Diastolic</span></div></div>${lineChart({ series: [{ name: 'Systolic', color: 'var(--violet)', pts: vs.map((x) => ({ x: x.d, y: x.sys })) }, { name: 'Diastolic', color: 'var(--accent)', pts: vs.map((x) => ({ x: x.d, y: x.dia })) }], unit: ' mmHg', h: 200 })}</div>
    ${sel ? `<div class="card"><div class="card-h"><h3>${esc(sel.name)}</h3><span class="sub">ref ${sel.lo}–${sel.hi} ${esc(sel.unit)}</span>${sel.flag ? `<span class="chip red">${sel.flag === 'H' ? 'High' : 'Low'}</span>` : '<span class="chip green">In range</span>'}</div>${lineChart({ series: [{ name: sel.name, color: sel.flag ? 'var(--red)' : 'var(--accent)', pts: sel.trend.map((t) => ({ x: t.d, y: t.v })) }], band: [sel.lo, Math.min(sel.hi, Math.max(...sel.trend.map((t) => t.v)) * 1.4)], unit: ' ' + sel.unit, h: 190 })}</div>` : ''}
    <div class="card"><div class="card-h"><h3>Weight</h3><span class="sub">${p.bmi ? `BMI ${p.bmi}` : ''}</span></div>${lineChart({ series: [{ name: 'Weight', color: 'var(--amber)', pts: vs.map((x) => ({ x: x.d, y: x.weight })) }], unit: ' kg', h: 160 })}</div>
  </div><div class="stack">
    <div class="card" style="padding:12px"><div class="card-h" style="padding:6px 6px 0"><h3>Blood results</h3><span class="sub">tap a row to chart it</span></div>
      <div class="labrow h"><span>Test</span><span>Result</span><span>Range</span><span>Trend</span><span>Date</span></div>
      ${p.labs.map((l) => { const span = l.hi - l.lo || 1, pos = Math.max(2, Math.min(98, 20 + ((l.value - l.lo) / span) * 60)); return `<div class="labrow" data-lab="${esc(l.name)}" style="${sel?.name === l.name ? 'background:var(--accent-soft)' : ''}"><b>${esc(l.name)}</b><span class="v ${l.flag}">${l.value} <span class="dim" style="font-size:10.5px;font-weight:600">${esc(l.unit)}</span></span><div class="range ${l.flag ? 'out' : ''}" title="${l.lo}–${l.hi}"><i style="left:${pos}%"></i></div><div style="position:relative;height:26px">${spark(l.trend.map((t) => t.v), l.flag ? 'var(--red)' : 'var(--accent)', 80, 26).replace('class="sp"', 'style="width:80px;height:26px"')}</div><span class="dim" style="font-size:12px;font-weight:600">${fmtShort(l.d)}</span></div>`; }).join('') || '<div class="empty">No blood results</div>'}</div>
    <div class="card"><div class="card-h"><h3>Vitals log</h3></div><div style="overflow:auto"><table class="ptable" style="font-size:12.5px"><thead><tr><th>Date</th><th>BP</th><th>HR</th><th>SpO₂</th><th>RR</th><th>Temp</th><th>Wt</th></tr></thead><tbody>${[...vs].reverse().map((x) => `<tr style="cursor:default"><td>${fmtShort(x.d)}</td><td class="mono">${x.sys}/${x.dia}</td><td>${x.hr}</td><td>${x.spo2}%</td><td>${x.rr}</td><td>${x.temp}</td><td>${x.weight}</td></tr>`).join('')}</tbody></table></div></div>
  </div></div>`;
}
function dMeds(p) {
  const meds = medsOf(p);
  return `<div class="card" style="padding:10px 12px"><div class="card-h" style="padding:8px 6px 0"><h3>Medication</h3><span class="sub">${meds.filter((m) => m.repeat).length} repeats · ${meds.filter((m) => !m.repeat).length} acute / as needed</span><span class="spacer"></span><button class="btn btn-sm" data-act="issue-all" data-pid="${p.id}">${ic('check')} Issue all due</button><button class="btn btn-sm btn-accent" data-act="rx" data-pid="${p.id}">${ic('plus')} Add medication</button></div>
    <div class="medrow h"><span>Medicine</span><span>Dose & frequency</span><span>Indication</span><span>Last issued</span><span>Next due</span><span></span></div>
    ${meds.map((m) => { const due = m.nextDue; return `<div class="medrow"><div><b>${esc(m.name)}</b><small>${m.repeat ? 'Repeat' : 'Acute / PRN'} · qty ${esc(m.qty)}${m.added ? ' · added today' : ''}</small></div><div>${esc(m.dose)}<br><small>${esc(m.freq)}</small></div><div>${esc(m.for)}</div><div>${m.justIssued || m.added ? '<span class="chip green">Today</span>' : rel(m.lastIssued)}</div><div>${due <= 0 ? '<span class="chip red">Overdue</span>' : due <= 7 ? `<span class="chip amber">${rel(due)}</span>` : `<span class="dim">${rel(due)}</span>`}</div><div><button class="btn btn-sm" data-act="issue" data-pid="${p.id}" data-med="${esc(m.name)}" ${m.justIssued || m.added ? 'disabled' : ''}>Issue</button></div></div>`; }).join('') || '<div class="empty">No medication on record</div>'}</div>
  <div class="g2" style="margin-top:16px"><div class="card"><div class="card-h"><h3>Allergies & sensitivities</h3></div>${p.allergies.map((a) => `<div class="prob"><span class="chip red">${esc(a.severity)}</span><b>${esc(a.substance)}</b><span class="y">${esc(a.reaction)}</span></div>`).join('') || '<div class="prob"><span class="chip green">NKDA</span><b>No known drug allergies</b></div>'}</div>
  <div class="card"><div class="card-h"><h3>Medicines optimisation</h3></div>${medsOpt(p).map((t) => `<div class="prob"><span class="mode-ic" style="color:var(--violet)">${ic('flask')}</span><b style="font-weight:600">${t}</b></div>`).join('')}</div></div>`;
}
function medsOpt(p) {
  const tips = [], names = medsOf(p).map((m) => m.name);
  if (names.includes('Metformin')) tips.push('Metformin: check eGFR and B12 annually');
  if (names.some((n) => /Ramipril|valsartan/.test(n))) tips.push('ACE inhibitor/ARB: check U&E within 2 weeks of any dose change');
  if (names.includes('Apixaban')) tips.push(`Apixaban: dose check (age ${p.age}, eGFR ${p.labs.find((l) => l.name === 'eGFR')?.value ?? '—'})`);
  if (names.includes('Alendronic acid')) tips.push('Bisphosphonate: review need after 5 years of treatment');
  if (names.includes('Levothyroxine')) tips.push('Levothyroxine: TSH every 12 months once stable');
  if (medsOf(p).length >= 5) tips.push(`Polypharmacy (${medsOf(p).length} items): structured medication review recommended`);
  if (p.age >= 65 && names.some((n) => /Ibuprofen|Naproxen/.test(n))) tips.push('NSAID in over-65: consider gastroprotection');
  return tips.length ? tips : ['No optimisation prompts'];
}
function timelineItems(p) {
  const items = [...eventsOf(p).map((e) => ({ ...e, kind: e.kind || 'note', c: 'var(--accent)', icon: e.icon || 'file' })),
    ...p.encounters.map((e) => ({ d: e.d, title: e.title, note: e.note, by: `${e.clinician} · ${e.type}`, kind: 'consult', c: /Telephone/.test(e.type) ? 'var(--violet)' : /Video/.test(e.type) ? 'var(--blue)' : 'var(--accent)', icon: /Telephone/.test(e.type) ? 'phone' : /Video/.test(e.type) ? 'video' : 'person' })),
    ...p.labs.map((l) => ({ d: l.d, title: `${l.name}: ${l.value} ${l.unit}`, note: l.flag ? `Outside reference range (${l.lo}–${l.hi})` : 'Within normal range', by: 'Homerton Pathology', kind: 'result', c: l.flag ? 'var(--red)' : 'var(--amber)', icon: 'flask' })),
    ...p.immunisations.filter((x) => !x.due).map((x) => ({ d: x.d, title: `${x.name} vaccine given`, note: '', by: 'Practice nurse', kind: 'imm', c: 'var(--green)', icon: 'syringe' }))];
  return items.sort((a, b) => b.d - a.d || (b.at || 0) - (a.at || 0));
}
const tlItem = (e) => `<div class="tl-item" style="--c:${e.c}"><span class="dot">${ic(e.icon, 2.6)}</span><div class="when">${e.d === 0 ? 'Today' : fmtD(e.d)} · ${rel(e.d)}</div><b>${esc(e.title)}</b>${e.note ? `<p>${esc(e.note)}</p>` : ''}<div class="by">${esc(e.by || '')}</div></div>`;
function dTimeline(p) {
  const f = S.drawer.tlf, all = timelineItems(p), list = all.filter((e) => f === 'all' || e.kind === f || (f === 'consult' && e.kind === 'note'));
  return `<div class="card"><div class="card-h"><h3>Timeline</h3><span class="spacer"></span><div class="seg">${[['all', 'All'], ['consult', 'Consultations'], ['result', 'Results'], ['imm', 'Vaccines']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-tlf="${k}">${l}</button>`).join('')}</div></div><div class="tl" style="margin-top:8px">${list.map(tlItem).join('') || '<div class="empty">Nothing here</div>'}</div></div>`;
}
function dCare(p) {
  const rd = L('recallDone');
  return `<div class="g2"><div class="card"><div class="card-h"><h3>Recalls & care gaps</h3><span class="sub">QOF and screening</span></div>${p.recalls.map((r) => { const done = rd[p.id + '|' + r.what]; const st = done ? 'done' : r.status; return `<div class="recall"><div><b>${esc(r.what)}</b><div class="dim" style="font-size:12px;font-weight:600">${done ? 'Completed today' : `Due ${fmtD(r.due)} · ${rel(r.due)}`}</div></div><span class="chip ${st === 'done' ? 'green' : st === 'overdue' ? 'red' : st === 'due' ? 'amber' : ''}">${st === 'done' ? 'Done' : st[0].toUpperCase() + st.slice(1)}</span><div style="display:flex;gap:4px">${done ? '' : `<button class="btn btn-sm" data-act="recall-done" data-pid="${p.id}" data-what="${esc(r.what)}">Done</button><button class="btn btn-sm" data-act="book" data-pid="${p.id}" data-reason="${esc(r.what)}">Book</button>`}</div></div>`; }).join('') || '<div class="empty">No recalls set</div>'}</div>
  <div class="stack"><div class="card"><div class="card-h"><h3>Immunisations</h3></div>${p.immunisations.map((x) => `<div class="prob"><span class="mode-ic" style="color:var(--green)">${ic('syringe')}</span><b>${esc(x.name)}</b><span class="y">${x.due ? '<span class="chip amber">Due now</span>' : fmtD(x.d)}</span></div>`).join('') || '<div class="empty">None recorded</div>'}</div>
  <div class="card"><div class="card-h"><h3>Care team</h3></div><dl class="kv2"><dt>Usual GP</dt><dd>${esc(p.usualGp)}</dd><dt>Practice nurse</dt><dd>Nurse Joy Adebayo</dd><dt>Pharmacist</dt><dd>Omar Haddad</dd>${p.risk.admission >= 50 ? '<dt>Care coordinator</dt><dd>Kelly Brown</dd>' : ''}${/Care home/.test(p.lives) ? '<dt>Care home</dt><dd>Willow Court · weekly ward round</dd>' : ''}</dl></div></div></div>`;
}
function dConsult(p) {
  const heads = ['History', 'Examination', 'Assessment', 'Plan', 'Safety-netting', 'Follow-up'];
  const quick = ['Insert vitals', 'Insert medication', 'Insert problems', 'Insert allergies'];
  const codes = p.today ? [p.today.reason.split(/[;,:]/)[0]] : [];
  return `<div class="g2"><div class="card composer"><div class="card-h"><h3>Consultation note</h3><span class="sub">${S.consult?.pid === p.id ? 'in progress' : 'draft'}</span><span class="spacer"></span><span class="chip violet">${ic('mic')} Dictate with Wispr Flow (hold fn)</span></div>
    <div class="tmpl">${heads.map((h) => `<button data-head="${h}">${h}</button>`).join('')}</div>
    <textarea class="inp" id="cn-text" placeholder="History: …&#10;Examination: …&#10;Assessment: …&#10;Plan: …">${p.today ? `History: ${p.today.reason}.\n` : ''}</textarea>
    <div class="tmpl">${quick.map((q) => `<button data-quick="${q}">${ic('plus')} ${q}</button>`).join('')}</div>
    <div style="display:flex;gap:8px;margin-top:6px"><span class="spacer"></span><button class="btn" data-act="cn-clear">Clear</button><button class="btn btn-accent" data-act="cn-save" data-pid="${p.id}">${ic('check')} Save to record</button></div></div>
  <div class="stack"><div class="card"><div class="card-h"><h3>At a glance</h3></div><dl class="kv2"><dt>Reason</dt><dd>${esc(p.today?.reason || 'Ad hoc')}</dd><dt>Allergies</dt><dd style="color:${p.allergies.length ? 'var(--red)' : 'inherit'}">${p.allergies.map((a) => esc(a.substance)).join(', ') || 'NKDA'}</dd><dt>Problems</dt><dd>${p.problems.filter((x) => x.active).map((x) => esc(x.label)).join(', ') || '—'}</dd><dt>Last BP</dt><dd>${latest(p).sys}/${latest(p).dia}</dd><dt>Abnormal</dt><dd>${abnormal(p).map((l) => `${esc(l.name)} ${l.value}`).join(', ') || 'None'}</dd></dl></div>
    <div class="card"><div class="card-h"><h3>Suggested codes</h3></div><div style="display:flex;gap:6px;flex-wrap:wrap">${[...codes, ...p.problems.filter((x) => x.active).slice(0, 3).map((x) => x.label)].map((c) => `<span class="chip teal">${esc(c)}</span>`).join('')}</div></div>
    <div class="card"><div class="card-h"><h3>Previous note</h3></div>${p.encounters[0] ? `<div class="tl">${tlItem(timelineItems(p).find((e) => e.kind === 'consult'))}</div>` : '<div class="empty">No previous notes</div>'}</div></div></div>`;
}


// ---------------------------------------------------------------- live case view (a Nura Health request, opened in place)
const ROLE_L = { agent: 'Steve', user: 'Patient' };
function openCase(id) { if (S.drawer) closeDrawer(); S.case = { id, tab: S.case?.id === id ? S.case.tab : 'summary', hist: null }; try { history.replaceState(null, '', '#case=' + encodeURIComponent(id)); } catch {} renderCase(); loadCaseHistory(); }
function closeCase() { S.case = null; $('#case-root')?.remove(); try { history.replaceState(null, '', '#' + S.view); } catch {} }
async function loadCaseHistory() {
  const c = S.live.find((x) => x.id === S.case?.id); if (!c?.patientId) return;
  try {
    const [p, a] = await Promise.all([fetch(`/api/patients/${encodeURIComponent(c.patientId)}`).then((r) => r.json()), fetch(`/api/patients/${encodeURIComponent(c.patientId)}/appointments`).then((r) => r.json())]);
    if (S.case?.id === c.id) { S.case.hist = { p, appts: (a.items || []).filter((x) => x.kind === 'booked') }; renderCase(); }
  } catch {}
}
async function capi(url, method = 'GET', body) { const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j; }
async function refreshCase() { await pollLive(); await loadCaseHistory(); renderCase(); }
async function caseStatus(id, st) { try { await capi(`/api/cases/${id}`, 'PATCH', { status: st }); await refreshCase(); toast(st === 'closed' ? 'Request closed' : st === 'in_review' ? 'Marked as in review' : 'Status updated'); } catch (e) { toast(e.message); } }
async function caseReopen(id) { try { await capi(`/api/cases/${id}/reopen`, 'POST', {}); await refreshCase(); toast('Request reopened'); } catch (e) { toast(e.message); } }
async function caseAppt(id, aid, st) { const c = S.live.find((x) => x.id === id); try { await capi(`/api/patients/${encodeURIComponent(c.patientId)}/appointments/${aid}`, 'POST', { status: st }); await refreshCase(); toast(`Appointment ${st}`); } catch (e) { toast(e.message); } }
// ---------- free-slot finder (shared by both booking dialogs)
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function loadGpBusy() {
  try {
    const ps = await capi('/api/patients');
    const lists = await Promise.all(ps.map((p) => capi(`/api/patients/${encodeURIComponent(p.id)}/appointments`).then((j) => (j.items || []).filter((a) => a.kind === 'booked' && a.status !== 'cancelled')).catch(() => [])));
    S.busyLive = lists.flat();
  } catch { S.busyLive = S.busyLive || []; }
}
// What is already in this GP's diary on a given date: today's demo list plus live bookings.
function busyOn(date) {
  const out = [], k = ymd(date);
  if (k === ymd(dayDate(CDAY))) todayList().forEach((p) => { const s = toMin(p.today.time); out.push([s, s + p.today.len]); });
  (S.busyLive || []).forEach((a) => { const d = new Date(a.at); if (ymd(d) === k) { const s = d.getHours() * 60 + d.getMinutes(); out.push([s, s + (a.duration || 10)]); } });
  return out;
}
function freeSlotsOn(date, len = 10, grid) {
  const busy = busyOn(date), now = new Date(), isToday = ymd(date) === ymd(now), from = isToday ? now.getHours() * 60 + now.getMinutes() : 0;
  const times = grid || Array.from({ length: 57 }, (_, i) => 510 + i * 10); // 08:30 to 18:00
  return times.filter((t) => t >= from && !(t >= 750 && t < 820) && t + len <= 1080 && !busy.some(([s, e]) => t < e && t + len > s));
}
function nextFreeFrom(len = 10, days = null, grid) {
  const list = days || Array.from({ length: 10 }, (_, i) => dayDate(i)).filter((d) => d.getDay() % 6).slice(0, 6);
  for (let i = 0; i < list.length; i++) { const f = freeSlotsOn(list[i], len, grid)[0]; if (f !== undefined) return { i, date: list[i], t: f }; }
  return null;
}
const SLOT_UI = '<div class="slotbar"><button type="button" class="btn btn-sm btn-accent" id="bk-next">⚡ Assign to next free slot</button><button type="button" class="btn btn-sm" id="bk-check">Check timetable</button></div><div class="slotgrid" id="bk-slots" style="display:none"></div><div class="slotmsg" id="bk-msg"></div>';
function wireSlots(f, { getDate, getLen, setSlot, grid, nextDays: nd }) {
  const msg = (t) => ($('#bk-msg', f.closest('.modal') || document).textContent = t), box = () => $('#bk-slots');
  const show = () => {
    const date = getDate(), len = getLen(), free = freeSlotsOn(date, len, grid), sel = f.__sel;
    box().innerHTML = free.length ? free.map((t) => `<button type="button" class="slotchip ${sel === t ? 'on' : ''}" data-t="${t}">${hhmm(t)}</button>`).join('') : '<span class="muted">No free slots this day.</span>';
    msg(free.length ? `${free.length} free ${len}-minute slot${free.length === 1 ? '' : 's'} on ${date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}.` : 'Fully booked that day. Try another date.');
  };
  box().onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; f.__sel = +b.dataset.t; setSlot(null, f.__sel); show(); };
  $('#bk-check').onclick = () => { box().style.display = ''; show(); };
  $('#bk-next').onclick = () => {
    const nf = nextFreeFrom(getLen(), nd ? nd() : null, grid);
    if (!nf) return msg('No free slots in the next 6 working days.');
    f.__sel = nf.t; setSlot(nf, nf.t); if (box().style.display !== 'none') show();
    msg(`Next free slot: ${nf.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at ${hhmm(nf.t)}. Press Book to confirm.`);
  };
  return () => { f.__sel = undefined; if (box().style.display !== 'none') show(); };
}
async function caseBook(id) {
  const c = S.live.find((x) => x.id === id); if (!c?.patientId) return toast('This request has no patient record yet');
  await loadGpBusy();
  const d0 = nextDays()[0], iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const f = modal({ title: 'Book appointment', sub: `${esc(c.patient?.name)} · from request ${esc(c.id)}`, ok: 'Book appointment', body: `
    <div class="g2" style="gap:10px"><label class="f">Date<input class="inp" type="date" name="date" value="${iso(d0)}"/></label><label class="f">Time<input class="inp" type="time" name="time" value="09:00" step="300"/></label></div>
    <div class="g2" style="gap:10px"><label class="f">Type<select class="inp" name="mode"><option value="in_person">Face to face</option><option value="phone">Telephone</option><option value="video">Video</option></select></label><label class="f">Length<select class="inp" name="duration">${[10, 15, 20, 30].map((n) => `<option>${n}</option>`).join('')}</select></label></div>
    ${SLOT_UI}
    <label class="f">Reason<input class="inp" name="reason" value="${esc(c.intake?.chief_complaint || '')}"/></label>
    <label class="f">Notes for the patient<textarea class="inp" name="notes" rows="2" placeholder="Optional"></textarea></label>`,
    onOk: (v) => { capi(`/api/patients/${encodeURIComponent(c.patientId)}/appointments`, 'POST', { at: new Date(`${v.date}T${v.time}`).toISOString(), mode: v.mode, duration: +v.duration, reason: v.reason, notes: v.notes, caseId: c.id }).then(() => { refreshCase(); toast('Appointment booked'); }).catch((e) => toast(e.message)); } });
  const refresh = wireSlots(f, { getDate: () => new Date(`${f.date.value || ymd(d0)}T00:00`), getLen: () => +f.duration.value, setSlot: (nf, t) => { if (nf) f.date.value = ymd(nf.date); f.time.value = hhmm(t); } });
  ['date', 'duration'].forEach((n) => f[n].addEventListener('change', refresh));
  f.time.addEventListener('change', () => { f.__sel = toMin(f.time.value); refresh(); f.__sel = toMin(f.time.value); });
}
async function caseRoute(id) {
  const c = S.live.find((x) => x.id === id);
  let st; try { st = await capi('/api/staff'); } catch { return toast('Could not load the care teams'); }
  const sg = c.suggestedRoute, cur = c.assignment?.team || sg?.team || 'gp';
  const f = modal({ title: 'Transfer request', sub: `${esc(c.patient?.name)} · ${esc(c.intake?.chief_complaint || '')}`, ok: 'Transfer', body: `
    <label class="f">Team<select class="inp" name="team">${Object.entries(st.teams).map(([k, t]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${t.icon} ${esc(t.label)}${sg?.team === k ? ' (suggested)' : ''}</option>`).join('')}</select></label>
    <label class="f">Clinician<select class="inp" name="staffId"></select></label>
    <label class="f">Priority<select class="inp" name="priority"><option value="routine">Routine</option><option value="soon">Soon</option><option value="urgent" ${['emergency', 'urgent'].includes(c.triage?.urgency) ? 'selected' : ''}>Urgent</option></select></label>
    <label class="f">Handover note<textarea class="inp" name="note" rows="2" placeholder="What should they know?"></textarea></label>`,
    onOk: (v) => { capi(`/api/cases/${c.id}/assign`, 'POST', { ...v, staffId: v.staffId || null, by: S.doc.name, role: 'gp' }).then(() => { refreshCase(); toast(`Transferred to ${st.teams[v.team].label}`); }).catch((e) => toast(e.message)); } });
  const fill = () => { const t = f.team.value; f.staffId.innerHTML = `<option value="auto">Least busy in team</option><option value="">Team queue</option>` + st.staff.filter((s) => s.active !== false && s.team === (t === 'urgent_care' ? 'duty_gp' : t)).map((s) => `<option value="${s.id}">${esc(s.name)} · ${st.loads[s.id] || 0} open</option>`).join(''); };
  f.team.onchange = fill; fill();
}
function renderCase() {
  const c = S.live.find((x) => x.id === S.case?.id);
  let root = $('#case-root'); if (!root) { root = document.createElement('div'); root.id = 'case-root'; document.body.insertBefore(root, $('#modal-root')); }
  if (!c) { root.innerHTML = `<div class="scrim" data-act="case-close"></div><aside class="drawer"><div class="dr-body"><div class="card empty" style="margin-top:60px">${S.liveErr ? 'Start the Nura Health server to open live requests.' : 'Loading request…'}</div></div></aside>`; return; }
  const ug = c.emergencyFlag ? 'emergency' : c.triage?.urgency, u = URG[ug], it = c.intake || {}, tr = c.triage || {}, pr = tr.probabilities || {};
  const tab = S.case.tab, h = S.case.hist, open = !['replied', 'closed'].includes(c.status);
  const transcript = (c.transcript || []).filter((m) => m.role !== 'tool' || /Case file/.test(m.text));
  const ev = [...(tr.citations || []), ...(c.evidence?.results || [])].filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i);
  const others = (h?.p?.cases || []).filter((x) => x.id !== c.id);
  const ST = { intake: ['On call with Steve', 'var(--blue)'], new: ['New', 'var(--violet)'], triaged: ['Triaged', 'var(--accent)'], in_review: ['In review', 'var(--orange)'], replied: ['Replied', 'var(--green)'], closed: ['Closed', 'var(--dim)'] }[c.status] || [c.status, 'var(--dim)'];
  const chip = (t, col) => `<span class="chip" style="color:${col};background:color-mix(in srgb, ${col} 13%, transparent)">${t}</span>`;
  const tabs = [['summary', 'Summary'], ['conversation', 'Conversation', transcript.filter((m) => m.role !== 'tool').length], ['photos', 'Photos', c.media?.length], ['evidence', 'Guidance', ev.length], ['history', 'History', (h?.appts?.length || 0) + others.length], ['insights', 'Insights']];
  const kv = (rows) => `<dl class="kv2">${rows.filter((r) => r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('') || '<dt>Status</dt><dd>Waiting for the patient</dd>'}</dl>`;
  let body = '';
  if (tab === 'summary') body = `<div class="g2"><div class="stack">
      <div class="card"><div class="card-h"><h3>Presenting problem</h3><span class="spacer"></span>${u ? chip(u[0], u[1]) : chip('Awaiting triage', 'var(--dim)')}</div><b style="font-size:16px">${esc(it.chief_complaint || (c.status === 'intake' ? 'Steve is talking to the patient now' : 'No complaint recorded'))}</b><p class="muted" style="font-size:13.5px;line-height:1.65;margin:8px 0 0">${esc(it.summary || '')}</p></div>
      <div class="card"><div class="card-h"><h3>History</h3></div>${kv([['Onset', it.onset], ['Duration', it.duration], ['Severity', it.severity ? `${it.severity} / 10` : ''], ['Site', it.site], ['Character', it.character], ['Associated', it.associated_symptoms], ['Better / worse', it.aggravating_relieving], ['Past history', it.medical_history], ['Medication', it.medications], ['Concerns', it.patient_concerns]])}</div></div>
    <div class="stack">
      ${it.allergies && !/^(none|no|nkda)/i.test(it.allergies) ? `<div class="alert-strip" style="border-radius:14px">${ic('alert')} Allergies: ${esc(it.allergies)}</div>` : ''}
      <div class="card"><div class="card-h"><h3>Triage</h3><span class="sub">${tr.source ? esc(tr.source) : ''}</span></div>${Object.keys(pr).length ? `<div class="probbar" style="height:12px">${['emergency', 'urgent', 'routine', 'self_care'].map((k) => `<i style="width:${(pr[k] || 0) * 100}%;background:${URG[k][1]}" title="${URG[k][0]}"></i>`).join('')}</div><div class="legend" style="margin-bottom:10px">${['emergency', 'urgent', 'routine', 'self_care'].map((k) => `<span><i style="background:${URG[k][1]}"></i>${URG[k][0]} ${Math.round((pr[k] || 0) * 100)}%</span>`).join('')}</div>` : ''}
        ${kv([['Red flags', it.red_flags], ['Red-flag risk', tr.redFlagProbability != null ? `${Math.round(tr.redFlagProbability * 100)}%` : ''], ['Confidence', tr.confidence != null ? `${Math.round(tr.confidence * 100)}%` : ''], ['Body system', tr.specialty ? tr.specialtyLabels?.[tr.specialty] || tr.specialty.replace(/_/g, ' ') : '']])}
        ${c.emergencyFlag ? `<div class="warnbox" style="margin-top:10px">${ic('alert')} Emergency flag: ${esc(typeof c.emergencyFlag === 'string' ? c.emergencyFlag : c.emergencyFlag.reason || 'patient told to call 999')}</div>` : ''}</div>
      <div class="card"><div class="card-h"><h3>Routing</h3><span class="spacer"></span>${open ? `<button class="btn btn-sm" data-act="case-route" data-cid="${c.id}">Transfer</button>` : ''}</div>${c.assignment ? `<b>${esc(c.assignment.teamLabel)}${c.assignment.staffName ? ' · ' + esc(c.assignment.staffName) : ''}</b><div class="muted" style="font-size:12.5px;margin-top:3px">${c.assignment.auto ? 'Auto-routed' : 'Routed'} by ${esc(c.assignment.by)} · ${timeAgo(c.assignment.at)}${c.assignment.note ? ` · “${esc(c.assignment.note)}”` : ''}</div>` : c.suggestedRoute ? `<span class="muted" style="font-size:13px">Suggested: <b style="color:var(--text)">${esc(c.suggestedRoute.staffName || c.suggestedRoute.team)}</b> · ${esc(c.suggestedRoute.why || '')}</span>` : '<span class="muted" style="font-size:13px">Not routed yet</span>'}</div>
      <div class="card"><div class="card-h"><h3>Appointment</h3><span class="spacer"></span><button class="btn btn-sm btn-accent" data-act="case-book" data-cid="${c.id}">${ic('cal')} Book</button></div>${c.booked ? `<b>${new Date(c.booked.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b> <span class="muted" style="font-size:12.5px">· ${esc(MODE[c.booked.mode]?.[1] || c.booked.mode)} · ${esc(c.booked.status)}</span>` : `<span class="muted" style="font-size:13px">Patient asked for: ${esc(c.patient?.appointment || 'no slot given')}</span>`}</div>
      <div class="card"><div class="card-h"><h3>Contact</h3></div>${kv([['Phone', c.patient?.phone || h?.p?.admin?.phone], ['Email', c.patient?.email || h?.p?.admin?.email], ['Location', c.patient?.location], ['Language', c.patient?.languageName]])}</div></div></div>`;
  if (tab === 'insights') body = insightsPanel('c:' + c.id, caseProfile(c, h), 'case');
  if (tab === 'conversation') body = `<div class="card" style="max-width:820px">${transcript.length ? `<div style="display:grid;gap:10px">${transcript.map((m) => m.role === 'tool' ? `<div class="dim" style="font-size:11.5px;font-weight:700;text-align:center">${esc(m.text)}</div>` : `<div style="display:flex;${m.role === 'user' ? 'justify-content:flex-end' : ''}"><div style="max-width:78%;padding:10px 14px;border-radius:${m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px'};background:${m.role === 'user' ? 'var(--accent-soft)' : 'var(--panel-2)'};font-size:14px;line-height:1.55"><div class="dim" style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;margin-bottom:3px">${ROLE_L[m.role] || m.role}${m.t ? ' · ' + new Date(m.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</div>${esc(m.text)}</div></div>`).join('')}</div>` : `<div class="empty">${it.summary && /self-service form/.test(it.summary) ? 'The patient used the form, so there is no voice conversation.' : 'No conversation recorded yet.'}</div>`}</div>`;
  if (tab === 'photos') body = c.media?.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px">${c.media.map((m) => `<a class="card" href="${esc(m.url)}" target="_blank" style="padding:8px"><img src="${esc(m.url)}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:var(--panel-2)"/><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(m.bodyPart || 'Photo')}</div><div class="dim" style="font-size:11.5px">${timeAgo(m.createdAt)}${m.note ? ' · ' + esc(m.note) : ''}</div></a>`).join('')}</div>` : '<div class="card empty">No photos uploaded</div>';
  if (tab === 'evidence') body = `<div class="g2"><div class="card"><div class="card-h"><h3>Guidance used for triage</h3></div>${ev.map((x) => `<a href="${esc(x.url)}" target="_blank" style="display:block;padding:10px 0;border-bottom:1px solid var(--line)"><b style="font-size:13.5px">${esc(x.title)}</b><div class="muted" style="font-size:12.5px">${esc(x.excerpt || '')}</div><div class="dim mono" style="font-size:11px">${esc(x.url.replace(/^https?:\/\//, '').slice(0, 60))}</div></a>`).join('') || '<div class="empty">No sources yet</div>'}</div>
    <div class="card"><div class="card-h"><h3>Nearby services</h3><span class="sub">${esc(c.nearby?.location || '')}</span></div>${(c.nearby?.results || []).map((n) => `<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line);font-size:13px"><span><b>${esc(n.name)}</b><br><span class="muted">${esc(n.address || '')}</span></span><span class="muted">${n.distanceKm != null ? n.distanceKm + ' km' : ''}${n.openNow ? ' · open' : ''}</span></div>`).join('') || '<div class="empty">None found</div>'}</div></div>`;
  if (tab === 'history') body = `<div class="g2"><div class="stack"><div class="card"><div class="card-h"><h3>Appointments</h3><span class="spacer"></span><button class="btn btn-sm" data-act="case-book" data-cid="${c.id}">${ic('plus')} Book</button></div>${!h ? '<div class="empty">Loading…</div>' : h.appts.length ? h.appts.map((a) => `<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);font-size:13px"><div style="flex:1"><b>${new Date(a.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><div class="muted" style="font-size:12px">${esc(MODE[a.mode]?.[1] || a.mode)} · ${a.duration} min${a.reason ? ' · ' + esc(a.reason) : ''}</div></div><span class="chip">${esc(a.status)}</span>${a.status === 'booked' ? `<button class="btn btn-sm" data-act="case-appt" data-cid="${c.id}" data-aid="${a.id}" data-st="completed">Done</button><button class="btn btn-sm" data-act="case-appt" data-cid="${c.id}" data-aid="${a.id}" data-st="cancelled">Cancel</button>` : ''}</div>`).join('') : '<div class="empty">Nothing booked</div>'}</div>
      <div class="card"><div class="card-h"><h3>Other requests from ${esc((c.patient?.name || '').split(' ')[0])}</h3><span class="sub">${others.length}</span></div>${others.map((x) => { const xu = URG[x.emergencyFlag ? 'emergency' : x.triage?.urgency]; return `<div class="li" data-ocase="${esc(x.id)}" style="grid-template-columns:1fr auto"><div class="t"><b>${esc(x.intake?.chief_complaint || 'Intake in progress')}</b><span>${esc(x.id)} · ${timeAgo(x.createdAt)}</span></div><div class="r">${xu ? chip(xu[0], xu[1]) : ''}</div></div>`; }).join('') || '<div class="empty">This is their first request</div>'}</div></div>
    <div class="card"><div class="card-h"><h3>Event log</h3></div><div style="display:grid">${(c.events || []).slice().reverse().map((e) => `<div style="display:grid;grid-template-columns:1fr auto;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:13px"><span>${esc(e.text)}</span><span class="dim" style="font-size:11.5px;white-space:nowrap">${timeAgo(e.t)}</span></div>`).join('') || '<div class="empty">No events</div>'}</div></div></div>`;
  const initials = (c.patient?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  paint(root, `<div class="scrim" data-act="case-close"></div><aside class="drawer" role="dialog" aria-label="Request">
    <div class="dr-head"><div class="dr-id"><span class="av" style="width:84px;height:84px;border-radius:26px;display:grid;place-items:center;font-size:28px;font-weight:800;color:#fff;background:linear-gradient(135deg,${u?.[1] || 'var(--accent)'},var(--violet))">${esc(initials)}</span><div style="min-width:0"><div class="eyebrow">Nura Health request ${esc(c.id)} · ${timeAgo(c.createdAt)}</div><h2>${esc(c.patient?.name || 'Patient')}</h2>
      <div class="dr-meta"><span><b>${esc(c.patient?.age || '—')}</b> ${esc(c.patient?.sex || '')}</span><span>${esc(c.patient?.location || '')}</span>${c.patient?.phone ? `<span>${esc(c.patient.phone)}</span>` : ''}<span>${chip(ST[0], ST[1])}</span></div>
      <div class="dr-flags">${u ? chip(u[0], u[1]) : ''}${c.status === 'intake' ? '<span class="chip live red"><span class="d"></span>On call with Steve</span>' : ''}${tr.specialty ? `<span class="chip violet">${esc(tr.specialtyLabels?.[tr.specialty] || tr.specialty)}</span>` : ''}${c.media?.length ? `<span class="chip blue">${c.media.length} photo${c.media.length > 1 ? 's' : ''}</span>` : ''}${h?.p ? `<span class="chip">${h.p.visits} request${h.p.visits > 1 ? 's' : ''} in total</span>` : ''}</div></div>
      <div class="dr-actions">${open ? `${c.status !== 'in_review' ? `<button class="btn" data-act="case-status" data-st="in_review" data-cid="${c.id}">Mark in review</button>` : ''}<button class="btn" data-act="case-status" data-st="closed" data-cid="${c.id}">Close request</button>` : `<button class="btn" data-act="case-reopen" data-cid="${c.id}">Reopen</button>`}<button class="btn btn-accent" data-act="case-book" data-cid="${c.id}">${ic('cal')} Book</button><button class="btn" data-act="case-route" data-cid="${c.id}">${ic('share')} Transfer</button><a class="btn" href="/doctor.html#${esc(c.id)}" target="_blank" title="Record a video reply">${ic('video')} Video reply</a><button class="icon-btn" data-act="case-close" title="Close (Esc)">${ic('x')}</button></div></div>
      <div class="dtabs">${tabs.map(([k, l, n]) => `<button class="dtab ${tab === k ? 'on' : ''}" data-ctab="${k}">${l}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div></div>
    <div class="dr-body">${body}</div></aside>`);
}

// ---------------------------------------------------------------- modals
function modal({ title, sub = '', body, ok = 'Save', onOk, danger }) {
  $('#modal-root').innerHTML = `<div class="modal-bg" data-act="modal-close"><div class="modal" role="dialog"><h2>${esc(title)}</h2>${sub ? `<div class="muted" style="font-size:13px">${sub}</div>` : ''}<form class="fields" id="mform">${body}</form><div class="foot"><button class="btn btn-ghost" data-act="modal-x">Cancel</button><button class="btn ${danger ? '' : 'btn-accent'}" id="mok">${esc(ok)}</button></div></div></div>`;
  const f = $('#mform'); f.onsubmit = (e) => e.preventDefault();
  $('#mok').onclick = () => { if (onOk(Object.fromEntries(new FormData(f)), f) !== false) closeModal(); };
  setTimeout(() => f.querySelector('input,select,textarea')?.focus(), 50);
  return f;
}
const closeModal = () => ($('#modal-root').innerHTML = '');
const nextDays = () => Array.from({ length: 10 }, (_, i) => i + 1).map((d) => dayDate(d)).filter((d) => d.getDay() % 6).slice(0, 6);
async function mBook(p, reason = '') {
  await loadGpBusy();
  const f = modal({ title: `Book appointment`, sub: `${esc(p.name)} · NHS ${p.nhs}`, ok: 'Book appointment', body: `
    <label class="f">Reason<input class="inp" name="reason" value="${esc(reason || (p.today?.reason ? 'Follow-up: ' + p.today.reason : ''))}" placeholder="e.g. Blood pressure review"/></label>
    <div class="row2"><label class="f">Day<select class="inp" name="day">${nextDays().map((d) => `<option>${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</option>`).join('')}</select></label>
    <label class="f">Time<select class="inp" name="time">${['08:30', '09:10', '09:50', '10:40', '11:20', '14:20', '15:30', '16:40'].map((t) => `<option>${t}</option>`).join('')}</select></label></div>
    <div class="row2"><label class="f">Type<select class="inp" name="mode"><option>Face to face</option><option>Telephone</option><option>Video</option><option>Home visit</option></select></label>
    <label class="f">With<select class="inp" name="with">${S.panel.practice.clinicians.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label></div>
    ${SLOT_UI}
    <label class="f"><span><input type="checkbox" name="sms" checked style="width:auto;vertical-align:-2px"/> Send confirmation by SMS to ${esc(p.phone)}</span></label>`,
    onOk: (v) => { addEvent(p.id, { title: `Appointment booked: ${v.day} ${v.time}`, note: `${v.mode} with ${v.with}. ${v.reason}`, icon: 'cal' }); toast(`Booked ${p.name.split(' ')[0]} for ${v.day} at ${v.time}`); rerender(); } });
  const grid = ['08:30', '09:10', '09:50', '10:40', '11:20', '14:20', '15:30', '16:40'].map(toMin), days = nextDays(), dsel = f.day, tsel = f.time;
  const refresh = wireSlots(f, { grid, nextDays: () => days, getDate: () => days[dsel.selectedIndex], getLen: () => 10, setSlot: (nf, t) => { if (nf) dsel.selectedIndex = nf.i; tsel.value = hhmm(t); } });
  dsel.addEventListener('change', refresh);
  tsel.addEventListener('change', () => { refresh(); f.__sel = toMin(tsel.value); });
}
const MSG_T = { 'Results normal': (p) => `Dear ${p.name.split(' ')[0]}, your recent blood test results are normal and no action is needed. Best wishes, Dr Khan`, 'Please book a review': (p) => `Dear ${p.name.split(' ')[0]}, please book a routine appointment with the practice to review your recent results. You can book in the NHS App or call us. Dr Khan`, 'Medication change': (p) => `Dear ${p.name.split(' ')[0]}, we have made a change to your medication. Your new prescription has been sent to your pharmacy. Dr Khan`, Custom: (p) => `Dear ${p.name.split(' ')[0]}, ` };
function mMsg(p, ibid) {
  const f = modal({ title: 'Message patient', sub: `${esc(p.name)} · ${esc(p.phone)}`, ok: 'Send message', body: `
    <div class="row2"><label class="f">Template<select class="inp" name="tpl" id="tpl">${Object.keys(MSG_T).map((k) => `<option>${k}</option>`).join('')}</select></label><label class="f">Channel<select class="inp" name="ch"><option>NHS App</option><option>SMS</option><option>Email</option></select></label></div>
    <label class="f">Message<textarea class="inp" name="text" id="mtext" rows="5">${esc(MSG_T['Results normal'](p))}</textarea></label>`,
    onOk: (v) => { if (!v.text.trim()) return false; addEvent(p.id, { title: `Message sent (${v.ch})`, note: v.text, icon: 'send' }); if (ibid) L('done')[ibid] = 1; persist(); toast(`Message sent to ${p.name.split(' ')[0]} via ${v.ch}`); rerender(); } });
  $('#tpl', f).onchange = (e) => ($('#mtext', f).value = MSG_T[e.target.value](p));
}
const DRUGS = [['Amoxicillin', '500 mg', 'Three times daily for 5 days', 'Penicillin'], ['Clarithromycin', '500 mg', 'Twice daily for 5 days', ''], ['Doxycycline', '100 mg', 'Once daily for 5 days', ''], ['Nitrofurantoin', '100 mg MR', 'Twice daily for 3 days', ''], ['Trimethoprim', '200 mg', 'Twice daily for 3 days', 'Trimethoprim'], ['Ibuprofen', '400 mg', 'Three times daily with food', 'NSAIDs'], ['Naproxen', '500 mg', 'Twice daily with food', 'NSAIDs'], ['Co-codamol', '30/500', 'Two tablets up to four times daily', 'Codeine'], ['Prednisolone', '30 mg', 'Once daily for 5 days', ''], ['Colchicine', '500 mcg', 'Two to four times daily', ''], ['Sertraline', '50 mg', 'Once daily', ''], ['Atorvastatin', '20 mg', 'At night', ''], ['Amlodipine', '5 mg', 'Once daily', ''], ['Salbutamol inhaler', '100 mcg', 'As needed', ''], ['Co-trimoxazole', '960 mg', 'Twice daily', 'Sulfonamides']];
function interactions(p, drug) {
  const w = [], names = medsOf(p).map((m) => m.name);
  const al = p.allergies.find((a) => a.substance === drug[3]); if (al) w.push(`ALLERGY: ${p.name.split(' ')[0]} has a recorded ${al.substance} allergy (${al.reaction.toLowerCase()}, ${al.severity.toLowerCase()}).`);
  if (/Ibuprofen|Naproxen/.test(drug[0]) && names.includes('Apixaban')) w.push('Interaction: NSAID with apixaban increases bleeding risk.');
  if (/Ibuprofen|Naproxen/.test(drug[0]) && p.problems.some((x) => /kidney|Heart failure/.test(x.label))) w.push('Caution: NSAIDs can worsen CKD and heart failure.');
  if (drug[0] === 'Clarithromycin' && names.some((n) => /Atorvastatin/.test(n))) w.push('Interaction: clarithromycin raises statin levels. Pause atorvastatin during the course.');
  if (drug[0] === 'Trimethoprim' && names.some((n) => /Ramipril|valsartan/.test(n))) w.push('Interaction: trimethoprim with ACE inhibitor/ARB raises hyperkalaemia risk.');
  if (drug[0] === 'Nitrofurantoin' && (p.labs.find((l) => l.name === 'eGFR')?.value ?? 90) < 45) w.push('Avoid nitrofurantoin when eGFR is under 45.');
  if (drug[0] === 'Doxycycline' && p.problems.some((x) => /Pregnancy/.test(x.label))) w.push('Contraindicated in pregnancy.');
  if (names.includes(drug[0])) w.push(`${drug[0]} is already on the repeat list.`);
  return w;
}
function mRx(p) {
  const f = modal({ title: 'Prescribe', sub: `${esc(p.name)} · ${p.allergies.length ? `<span style="color:var(--red);font-weight:700">Allergies: ${p.allergies.map((a) => esc(a.substance)).join(', ')}</span>` : 'No known drug allergies'}`, ok: 'Sign & send to pharmacy', body: `
    <label class="f">Medicine<select class="inp" name="drug" id="drug">${DRUGS.map((d, i) => `<option value="${i}">${d[0]} ${d[1]}</option>`).join('')}</select></label>
    <div class="row2"><label class="f">Directions<input class="inp" name="freq" id="dfreq" value="${esc(DRUGS[0][2])}"/></label><label class="f">Type<select class="inp" name="kind"><option>Acute</option><option>Repeat</option></select></label></div>
    <div id="rxwarn"></div>
    <label class="f">Pharmacy<select class="inp" name="pharm"><option>Boots, ${esc(p.area)}</option><option>Well Pharmacy, ${esc(p.area)}</option><option>Superdrug, Mare St</option></select></label>`,
    onOk: (v) => { const d = DRUGS[+v.drug]; const w = interactions(p, d); if (w.some((x) => x.startsWith('ALLERGY')) && !f.dataset.override) { f.dataset.override = 1; $('#mok').textContent = 'Override allergy & sign'; return false; }
      (L('meds')[p.id] ||= []).push({ name: d[0], dose: d[1], freq: v.freq, for: p.today?.reason?.split(/[;,:]/)[0] || 'Acute', repeat: v.kind === 'Repeat', lastIssued: 0, nextDue: v.kind === 'Repeat' ? 28 : 999, qty: v.kind === 'Repeat' ? '28' : 'course', added: true });
      addEvent(p.id, { title: `Prescribed ${d[0]} ${d[1]}`, note: `${v.freq}. Sent to ${v.pharm} via EPS.${w.length ? ' Warnings acknowledged: ' + w.join(' ') : ''}`, icon: 'pill' }); toast(`${d[0]} sent to ${v.pharm}`); rerender(); } });
  const upd = () => { const d = DRUGS[+$('#drug', f).value]; $('#dfreq', f).value = d[2]; const w = interactions(p, d); $('#rxwarn', f).innerHTML = w.map((x) => `<div class="warnbox" style="margin-bottom:6px;${x.startsWith('ALLERGY') ? '' : 'background:var(--orange-soft);color:var(--orange)'}">${ic('alert')}<span>${esc(x)}</span></div>`).join(''); delete f.dataset.override; $('#mok').textContent = 'Sign & send to pharmacy'; };
  $('#drug', f).onchange = upd; upd();
}
function mRefer(p) {
  modal({ title: 'Refer', sub: `${esc(p.name)} · e-Referral Service`, ok: 'Send referral', body: `
    <div class="row2"><label class="f">Service<select class="inp" name="svc">${['Cardiology', 'Respiratory', 'Diabetes & endocrine', 'Dermatology', 'Falls clinic', 'Gynaecology', 'MSK physiotherapy', 'Talking therapies', 'Urology', 'Neurology', 'Social prescribing'].map((s) => `<option>${s}</option>`).join('')}</select></label>
    <label class="f">Priority<select class="inp" name="pri"><option>Routine</option><option>Urgent</option><option>Suspected cancer (2WW)</option></select></label></div>
    <label class="f">Reason for referral<textarea class="inp" name="why" rows="4">${esc(p.today?.reason || '')}</textarea></label>
    <label class="f"><span><input type="checkbox" name="att" checked style="width:auto;vertical-align:-2px"/> Attach summary: problems, medication, allergies, latest results</span></label>`,
    onOk: (v) => { addEvent(p.id, { title: `Referred to ${v.svc} (${v.pri})`, note: v.why, icon: 'share' }); toast(`Referral to ${v.svc} sent`); rerender(); } });
}
function mTask(p, ibid) {
  modal({ title: 'Create task', sub: esc(p.name), ok: 'Create task', body: `<label class="f">Task<input class="inp" name="t" placeholder="e.g. Repeat U&E in 2 weeks"/></label><label class="f">Assign to<select class="inp" name="to"><option>Reception</option><option>Admin team</option><option>Nurse Joy Adebayo</option><option>Pharmacist Omar Haddad</option></select></label>`,
    onOk: (v) => { if (!v.t.trim()) return false; addEvent(p.id, { title: `Task: ${v.t}`, note: `Assigned to ${v.to}`, icon: 'task' }); if (ibid) L('done')[ibid] = 1; persist(); toast('Task created'); rerender(); } });
}

// ---------------------------------------------------------------- palette
function openPal() { S.pal = { q: '', i: 0 }; renderPal(); }
function palItems(q) {
  const ps = S.panel.patients.filter((p) => searchHit(p, q)).slice(0, q ? 8 : 5).map((p) => ({ kind: 'p', p, run: () => openPatient(p.id) }));
  const vs = VIEWS.filter(([, l]) => !q || l.toLowerCase().includes(q.toLowerCase())).map(([k, l, i]) => ({ kind: 'v', label: `Go to ${l}`, icon: i, run: () => go(k) }));
  const acts = [{ label: 'Toggle dark mode', icon: 'moon', run: toggleTheme }].filter((a) => !q || a.label.toLowerCase().includes(q.toLowerCase())).map((a) => ({ kind: 'a', ...a }));
  return [...ps, ...vs, ...acts];
}
function renderPal() {
  if (!S.pal) return ($('#pal-root')?.remove());
  let root = $('#pal-root'); if (!root) { root = document.createElement('div'); root.id = 'pal-root'; document.body.appendChild(root); root.innerHTML = `<div class="pal-bg" data-act="pal-close"><div class="pal"><input id="pal-in" placeholder="Search patients by name, NHS number, condition or medicine…" autocomplete="off"/><div class="pal-list" id="pal-list"></div></div></div>`; $('#pal-in').oninput = (e) => { S.pal.q = e.target.value; S.pal.i = 0; renderPal(); }; $('#pal-in').focus(); }
  const items = palItems(S.pal.q); S.pal.items = items;
  let html = '', last = '';
  items.forEach((it, i) => { const sec = { p: 'Patients', v: 'Navigate', a: 'Actions' }[it.kind]; if (sec !== last) { html += `<div class="pal-sec">${sec}</div>`; last = sec; }
    html += it.kind === 'p' ? `<div class="pal-item ${i === S.pal.i ? 'on' : ''}" data-pi="${i}">${av(it.p, 32)}<div><b>${esc(it.p.name)} <em class="ag" style="font-style:normal">${it.p.age}${sexL(it.p.sex)}</em></b><span>${it.p.nhs} · ${it.p.problems.filter((x) => x.active).map((x) => esc(x.label)).slice(0, 3).join(', ') || 'No active problems'}</span></div>${it.p.today ? `<span class="chip teal k">Today ${it.p.today.time}</span>` : ''}</div>`
      : `<div class="pal-item ${i === S.pal.i ? 'on' : ''}" data-pi="${i}"><span class="mode-ic" style="width:32px;height:32px;border-radius:10px">${ic(it.icon)}</span><div><b>${esc(it.label)}</b></div></div>`; });
  $('#pal-list').innerHTML = html || '<div class="empty">No matches</div>';
  $('.pal-item.on')?.scrollIntoView({ block: 'nearest' });
}
function closePal() { S.pal = null; $('#pal-root')?.remove(); }

// ---------------------------------------------------------------- actions
function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `${ic('check', 2.6).replace('<svg', '<svg width="16" height="16"')}<span>${esc(msg)}</span>`; $('#toasts').appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3200); }
function rerender() { render(); }
function toggleTheme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('fl-gp-theme', t); } catch {} render(); }
function insertAtCursor(ta, text) { const s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + text + ta.value.slice(ta.selectionEnd ?? s); ta.focus(); ta.selectionStart = ta.selectionEnd = s + text.length; }

function act(a, el) {
  const pid = el.dataset.pid, p = pid && P(pid), ibid = el.dataset.ibid;
  switch (a) {
    case 'close': return closeDrawer();
    case 'case': return openCase(el.dataset.cid);
    case 'tri-clear': { const ids = (el.dataset.cids || el.dataset.cid || '').split(',').filter(Boolean); S.triArm = false; return triClear(ids); }
    case 'tri-clear-all': { if (!S.triArm) { S.triArm = true; render(); clearTimeout(S.triArmT); S.triArmT = setTimeout(() => { S.triArm = false; if (S.view === 'triage') render(); }, 4000); return; } S.triArm = false; return triClear(triList().map((c) => c.id), 'Board cleared'); }
    case 'tri-restore': return triRestore((el.dataset.cids || el.dataset.cid || '').split(',').filter(Boolean));
    case 'tri-undo': { const ids = S.lastCleared || []; S.lastCleared = null; el.closest('.toast')?.remove(); return ids.length ? triRestore(ids) : null; }
    case 'tri-group': { const c = S.live.find((x) => x.id === el.closest('[data-live]')?.dataset.live); T().mode = 'patient'; if (c) T().q = c.patient?.name || ''; persist(); return render(); }
    case 'case-close': return closeCase();
    case 'case-status': return caseStatus(el.dataset.cid, el.dataset.st);
    case 'case-reopen': return caseReopen(el.dataset.cid);
    case 'case-book': return caseBook(el.dataset.cid);
    case 'case-route': return caseRoute(el.dataset.cid);
    case 'case-appt': return caseAppt(el.dataset.cid, el.dataset.aid, el.dataset.st);
    case 'pal': return openPal();
    case 'pal-close': return closePal();
    case 'modal-close': case 'modal-x': return closeModal();
    case 'ins-run': return insRun(el.dataset.key, el.dataset.q, el.dataset.focus);
    case 'ins-tog': { const st = insState(el.dataset.key); st.open[el.dataset.c] = !st.open[el.dataset.c]; return insRerender(el.dataset.key.startsWith('c:') ? 'case' : 'patient'); }
    case 'ins-rule': { const st = insState(el.dataset.key); if (!st.ruled.includes(el.dataset.c)) st.ruled.push(el.dataset.c); toast('Ruled out. It will be left out of future answers'); return insRerender(el.dataset.key.startsWith('c:') ? 'case' : 'patient'); }
    case 'ins-unrule': { const st = insState(el.dataset.key); st.ruled = st.ruled.filter((x) => x !== el.dataset.c); return insRerender(el.dataset.key.startsWith('c:') ? 'case' : 'patient'); }
    case 'ins-pick': { const st = insState(el.dataset.key); st.sel = +el.dataset.i; return insRerender(el.dataset.key.startsWith('c:') ? 'case' : 'patient'); }
    case 'ins-reset': { const st = insState(el.dataset.key); st.items = []; st.sel = -1; st.ruled = []; st.asked = []; st.open = {}; return insRerender(el.dataset.key.startsWith('c:') ? 'case' : 'patient'); }
    case 'ins-note': { const st = S.ins[el.dataset.key]; const r = st?.items?.[st.sel]?.res; if (!r) return; const txt = `Decision support (${r.source === 'parallel' ? 'Parallel' : 'demo'}): ${r.headline}\nDifferentials: ${(r.differentials || []).filter((d) => !st.ruled.includes(d.condition)).map((d) => d.condition).join('; ')}${st.ruled.length ? '\nRuled out: ' + st.ruled.join('; ') : ''}\nConsider: ${(r.considerations || []).join('; ')}\nActions: ${(r.suggested_actions || []).join('; ')}`; navigator.clipboard?.writeText(txt); return toast('Copied. Paste it into the consultation note'); }
    case 'copy': navigator.clipboard?.writeText(el.dataset.copy); return toast('NHS number copied');
    case 'consult': S.consult = { pid, start: Date.now() }; L('status')[pid] = 'in'; persist(); openPatient(pid, 'consult'); render(); return toast(`Consultation started with ${p.name.split(' ')[0]}`);
    case 'consult-end': { const txt = $('#cn-text')?.value?.trim(); const secs = Math.round((Date.now() - (S.consult?.start || Date.now())) / 1000); addEvent(pid, { title: `Consultation (${p.today ? MODE[p.today.mode][1] : 'Face to face'}, ${Math.max(1, Math.round(secs / 60))} min)`, note: txt || p.today?.reason || 'Consultation completed', icon: 'person' }); L('status')[pid] = 'done'; S.consult = null; persist(); render(); return toast('Consultation saved to record'); }
    case 'arrive': L('status')[pid] = 'arrived'; persist(); render(); return toast(`${p.name} marked as arrived`);
    case 'dna': L('status')[pid] = 'dna'; persist(); addEvent(pid, { title: 'Did not attend', note: `Missed ${p.today.time} appointment`, icon: 'alert' }); render(); return toast('Marked as did not attend');
    case 'book': return mBook(p, el.dataset.reason);
    case 'msg': return mMsg(p, ibid);
    case 'rx': return mRx(p);
    case 'refer': return mRefer(p);
    case 'task': return mTask(p, ibid);
    case 'issue': L('issued')[pid + '|' + el.dataset.med] = 1; persist(); addEvent(pid, { title: `Repeat issued: ${el.dataset.med}`, note: 'Sent to nominated pharmacy via EPS', icon: 'pill' }); render(); return toast(`${el.dataset.med} issued`);
    case 'issue-all': { const due = medsOf(p).filter((m) => m.repeat && !m.justIssued && !m.added && m.nextDue <= 14); due.forEach((m) => (L('issued')[pid + '|' + m.name] = 1)); persist(); if (due.length) addEvent(pid, { title: `Repeats issued: ${due.map((m) => m.name).join(', ')}`, note: 'Sent to nominated pharmacy via EPS', icon: 'pill' }); render(); return toast(due.length ? `${due.length} item(s) issued` : 'Nothing due in the next 14 days'); }
    case 'ib-done': L('done')[ibid] = 1; persist(); S.ibSel = null; render(); return toast('Filed');
    case 'ib-approve': { const it = S.panel.inbox.find((x) => x.id === ibid); medsOf(p).filter((m) => it.title.includes(m.name)).forEach((m) => (L('issued')[pid + '|' + m.name] = 1)); L('done')[ibid] = 1; persist(); addEvent(pid, { title: 'Repeat prescription approved', note: it.title, icon: 'pill' }); S.ibSel = null; render(); return toast('Signed and sent to pharmacy'); }
    case 'recall-done': L('recallDone')[pid + '|' + el.dataset.what] = 1; persist(); addEvent(pid, { title: `${el.dataset.what} completed`, note: '', icon: 'check' }); render(); return toast(`${el.dataset.what} marked done`);
    case 'cn-clear': $('#cn-text').value = ''; return;
    case 'cn-save': { const txt = $('#cn-text').value.trim(); if (!txt) return toast('Write or dictate a note first'); addEvent(pid, { title: 'Consultation note', note: txt, icon: 'file' }); $('#cn-text').value = ''; render(); return toast('Note saved to record'); }
  }
}

document.addEventListener('input', (e) => { const t = e.target; if (t.dataset?.fld && S.ins?.[t.dataset.key]) S.ins[t.dataset.key][t.dataset.fld] = t.value; });
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset?.act === 'ins-ask') { const st = insState(t.dataset.key); st.asked = t.checked ? [...new Set([...st.asked, t.dataset.t])] : st.asked.filter((x) => x !== t.dataset.t); } });
document.addEventListener('click', (e) => {
  const t = e.target;
  const a = t.closest('[data-act]');
  if (a && (a.dataset.act !== 'pal-close' || t === a) && (a.dataset.act !== 'modal-close' || t === a) ) { if (a.tagName === 'BUTTON') e.preventDefault(); return act(a.dataset.act, a); }
  let el;
  if ((el = t.closest('[data-pi]'))) { const it = S.pal.items[+el.dataset.pi]; closePal(); return it.run(); }
  if ((el = t.closest('[data-view]'))) return go(el.dataset.view);
  if ((el = t.closest('[data-dtab]'))) { S.drawer.tab = el.dataset.dtab; return renderDrawer(); }
  if ((el = t.closest('[data-open]'))) return openPatient(el.dataset.open);
  if ((el = t.closest('[data-appt]'))) { S.selAppt = el.dataset.appt; return render(); }
  if ((el = t.closest('[data-pf]'))) { S.pf = el.dataset.pf; return render(); }
  if ((el = t.closest('[data-psort]'))) { S.psort = el.dataset.psort; return render(); }
  if ((el = t.closest('[data-pmode]'))) { S.pmode = el.dataset.pmode; return render(); }
  if ((el = t.closest('[data-ibtab]'))) { S.ibTab = el.dataset.ibtab; S.ibSel = null; return render(); }
  if ((el = t.closest('[data-ib]'))) { S.ibSel = el.dataset.ib; if (S.view !== 'inbox') S.view = 'inbox'; return render(); }
  if ((el = t.closest('[data-tri]'))) { const [k, v] = el.dataset.tri.split(':'); T()[k] = v; S.triArm = false; persist(); return render(); }
  if ((el = t.closest('[data-live]'))) return openCase(el.dataset.live);
  if ((el = t.closest('[data-ctab]'))) { S.case.tab = el.dataset.ctab; return renderCase(); }
  if ((el = t.closest('[data-ocase]'))) return openCase(el.dataset.ocase);
  if ((el = t.closest('[data-lab]'))) { S.drawer.lab = el.dataset.lab; return renderDrawer(); }
  if ((el = t.closest('[data-tlf]'))) { S.drawer.tlf = el.dataset.tlf; return renderDrawer(); }
  if ((el = t.closest('[data-day]'))) { if (+el.dataset.day !== CDAY) toast('The demo panel includes today’s list only'); return; }
  if ((el = t.closest('[data-head]'))) return insertAtCursor($('#cn-text'), `${$('#cn-text').value && !$('#cn-text').value.endsWith('\n') ? '\n' : ''}${el.dataset.head}: `);
  if ((el = t.closest('[data-quick]'))) { const p = P(S.drawer.id), v = latest(p); const q = el.dataset.quick; const txt = q === 'Insert vitals' ? `BP ${v.sys}/${v.dia}, HR ${v.hr}, SpO2 ${v.spo2}%, T ${v.temp}°C, RR ${v.rr}` : q === 'Insert medication' ? medsOf(p).map((m) => `${m.name} ${m.dose} ${m.freq.toLowerCase()}`).join('; ') : q === 'Insert problems' ? p.problems.filter((x) => x.active).map((x) => x.label).join(', ') : p.allergies.map((a) => `${a.substance} (${a.reaction})`).join(', ') || 'NKDA'; return insertAtCursor($('#cn-text'), txt + ' '); }
});
$('#open-pal').onclick = openPal;
$('#theme').onclick = toggleTheme;
$('#bell').onclick = () => go('inbox');
document.addEventListener('input', (e) => { if (e.target.id === 'triq') { T().q = e.target.value; persist(); const pos = e.target.selectionStart; render(); const n = $('#triq'); n?.focus(); n?.setSelectionRange(pos, pos); return; } if (e.target.id === 'pq') { S.pq = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#pq'); n.focus(); n.setSelectionRange(pos, pos); } });
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return S.pal ? closePal() : openPal(); }
  if (S.pal) { const n = S.pal.items?.length || 0; if (e.key === 'ArrowDown') { e.preventDefault(); S.pal.i = (S.pal.i + 1) % n; renderPal(); } else if (e.key === 'ArrowUp') { e.preventDefault(); S.pal.i = (S.pal.i - 1 + n) % n; renderPal(); } else if (e.key === 'Enter' && n) { const it = S.pal.items[S.pal.i]; closePal(); it.run(); } else if (e.key === 'Escape') closePal(); return; }
  if (e.key === 'Escape') { if ($('#modal-root').innerHTML) return closeModal(); if (S.drawer) return closeDrawer(); if (S.case) return closeCase(); }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === '/') { e.preventDefault(); openPal(); }
  const n = +e.key; if (n >= 1 && n <= VIEWS.length && !e.metaKey && !e.ctrlKey) go(VIEWS[n - 1][0]);
});

// consultation timer
function tick() { if (!S.consult) return; const s = Math.round((Date.now() - S.consult.start) / 1000); $$('[data-timer]').forEach((el) => (el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`)); }
setInterval(tick, 1000);

// ---------------------------------------------------------------- live data
async function pollLive() {
  let changed = false;
  try {
    const r = await fetch('/api/cases', { cache: 'no-store' }); if (!r.ok) throw 0;
    const raw = await r.text(); const list = JSON.parse(raw);
    changed = raw !== S._liveSig || S.liveErr; S._liveSig = raw;
    S.live = list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); S.liveErr = false;
  } catch { changed = !S.liveErr; S.liveErr = true; }
  if (!changed) return; // nothing new: leave the page alone, no redraw, no flash
  const keepScroll = $('#content').scrollTop;
  $('#content').classList.add('no-anim');
  if (S.case && !$('#modal-root').innerHTML && !document.activeElement?.matches?.('#case-root textarea, #case-root input')) renderCase();
  if (['overview', 'triage'].includes(S.view) && !S.pal && !$('#modal-root').innerHTML && !document.activeElement.closest?.('.content input')) { render(); $('#content').scrollTop = keepScroll; } else renderNav();
}

// signed-in GP (from the home-page sign-in) replaces the demo name
async function loadDoctor() {
  let name = '', title = '';
  try { const d = await (await fetch('/api/doctor', { cache: 'no-store' })).json(); name = d.name || ''; title = d.title || ''; } catch {}
  try { name = name || localStorage.getItem('fl_gp_name') || ''; } catch {}
  if (!name) return;
  const clean = name.replace(/^Dr\.?\s*/i, '').trim();
  S.doc = { name: `Dr ${clean}`, last: `Dr ${clean.split(/\s+/).pop()}` };
  $('#me-name').textContent = S.doc.name;
  $('#me-av').textContent = clean.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  if (title) $('#me-title').textContent = title;
}

// ---------------------------------------------------------------- boot
(async function boot() {
  try {
    S.panel = await (await fetch('/demo/panel.json', { cache: 'no-store' })).json();
    S.panel.patients.forEach((p) => S.P.set(p.id, p));
    const hv = location.hash.slice(1); if (VIEWS.some((v) => v[0] === hv)) S.view = hv;
    const hc = /^case=(.+)$/.exec(hv); if (hc) { S.view = 'triage'; S.pendingCase = decodeURIComponent(hc[1]); }
    await loadDoctor();
    render();
    await pollLive(); setInterval(pollLive, 5000);
    if (S.pendingCase) openCase(S.pendingCase);
    setInterval(renderNav, 30000);
    const nl = $('#nowline'); if (nl) $('#gd')?.scrollTo({ top: nl.offsetTop - 160 });
  } catch (err) { $('#content').innerHTML = `<div class="card empty">Could not load the patient panel: ${esc(err.message)}</div>`; console.error(err); }
})();
