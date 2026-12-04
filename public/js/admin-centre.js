// Nura Health Practice Operations: admin dashboard.
// Live data: /api/cases (requests), /api/staff (teams, staff, loads), /api/patients (+ appointments).
// Demo data: /demo/panel.json supplies a full clinic day of fictional appointments so the rota looks real.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------- icons
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.6.2 4.4 2 5 5.4"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  team: '<circle cx="12" cy="7" r="3.2"/><circle cx="5" cy="9.5" r="2.4"/><circle cx="19" cy="9.5" r="2.4"/><path d="M6.5 20c.6-3.6 2.8-6 5.5-6s4.9 2.4 5.5 6M1.5 19c.3-2.4 1.6-4 3.5-4.3M22.5 19c-.3-2.4-1.6-4-3.5-4.3"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  phone: '<path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  person: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21c1-4.5 4.3-7 8-7s7 2.5 8 7"/>',
  house: '<path d="M3 11 12 4l9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.2v.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  rows: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  cols: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L3 9M4 13a8 8 0 0 0 14.6 4.5L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>',
};
const ic = (n, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>`;

// ---------------------------------------------------------------- constants
const URG = { emergency: ['Emergency', 'var(--red)'], urgent: ['Urgent', 'var(--orange)'], routine: ['Routine', 'var(--amber)'], self_care: ['Self-care', 'var(--green)'] };
const STATUS = { intake: ['On call with Steve', 'var(--blue)'], new: ['New', 'var(--violet)'], triaged: ['Triaged', 'var(--accent)'], in_review: ['In review', 'var(--orange)'], replied: ['Replied', 'var(--green)'], closed: ['Closed', 'var(--dim)'] };
const PRIO = { urgent: ['Urgent', 'var(--red)'], soon: ['Soon', 'var(--orange)'], routine: ['Routine', 'var(--accent)'] };
const SLA_H = { duty_gp: 2, gp: 48, nurse: 168, pharmacist: 48, physio: 168, mental_health: 168, skin: 336, social: 336, reception: 24, urgent_care: 0.25 };
const SLA_U = { emergency: 0.25, urgent: 2, routine: 48, self_care: 72 };
const TEAM_C = { duty_gp: '#e5484d', gp: '#0f9b8e', nurse: '#3b82f6', pharmacist: '#8b5cf6', physio: '#f59e0b', mental_health: '#ec4899', skin: '#f97316', social: '#22c55e', reception: '#64748b', urgent_care: '#b91c1c' };
const MODE = { in_person: ['person', 'Face to face'], phone: ['phone', 'Telephone'], video: ['video', 'Video'], home: ['house', 'Home visit'] };
const AST = { booked: ['Booked', 'var(--accent)'], arrived: ['Arrived', 'var(--blue)'], in: ['In consultation', 'var(--violet)'], done: ['Completed', 'var(--green)'], dna: ['Did not attend', 'var(--red)'], cancelled: ['Cancelled', 'var(--dim)'] };
const TYPE_C = { 'Chronic disease review': 'var(--violet)', 'Long appointment': 'var(--blue)', Urgent: 'var(--red)', Results: 'var(--amber)', Antenatal: 'var(--pink)', Child: 'var(--orange)', 'Home visit': 'var(--green)', 'Minor illness': 'var(--orange)', Routine: 'var(--accent)', Medication: 'var(--violet)', Physio: 'var(--amber)', 'Mental health': 'var(--pink)', Social: 'var(--green)', Skin: 'var(--orange)', 'Nura Health': 'var(--accent)' };
const DAY_START = 8 * 60, DAY_END = 18 * 60 + 30, PX = 1.6; // px per minute

// ---------------------------------------------------------------- state
const S = {
  cases: [], staff: [], teams: {}, loads: {}, panel: null, P: new Map(), realPatients: [], realAppts: [], liveErr: false,
  view: 'overview', admin: { name: 'Practice manager', role: 'Operations' },
  tq: '', tf: { status: 'open', team: 'all', urg: 'all', assign: 'all' }, tmode: 'table', tsort: 'sla', sel: new Set(),
  day: 0, apSel: null, apFilter: 'all', pq: '', aq: '', af: 'all', drawer: null, drag: null,
  local: load(),
};
function load() { try { return JSON.parse(localStorage.getItem('fl-admin-local')) || {}; } catch { return {}; } }
function persist() { try { localStorage.setItem('fl-admin-local', JSON.stringify(S.local)); } catch {} }
const L = (k) => (S.local[k] ||= {});

// ---------------------------------------------------------------- time
const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
const CDAY = ({ 0: 1, 6: 2 })[TODAY.getDay()] || 0;
const dayDate = (d) => new Date(TODAY.getTime() + d * 86400000);
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const agoMins = (m) => (m < 1 ? 'now' : m < 60 ? `${Math.round(m)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);
const ago = (iso) => { const m = (Date.now() - new Date(iso)) / 60000; return m < 1 ? 'just now' : agoMins(m) + ' ago'; };
function clinicNow() {
  const n = new Date(), m = n.getHours() * 60 + n.getMinutes();
  const real = !CDAY && m >= 480 && m < 1110;
  return { m: real ? m : 622, demo: !real };
}
const workDays = () => { const out = []; for (let d = 0; out.length < 6; d++) { const dt = dayDate(d); if (dt.getDay() % 6) out.push(d); } return out; };
const fmtDay = (d) => dayDate(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------------------------------------------------------------- helpers: cases
const urg = (c) => (c.emergencyFlag ? 'emergency' : c.triage?.urgency || null);
const isOpen = (c) => !['replied', 'closed'].includes(c.status);
const teamOf = (c) => c.assignment?.team || null;
const T = (k) => S.teams[k] || { label: k || 'Unassigned', short: k || '—', icon: '•', sla: '' };
const staffById = (id) => S.staff.find((s) => s.id === id);
const initials = (n) => String(n || '?').replace(/^Dr\.?\s*/i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const hue = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avI = (name, size = 32, r = 10) => `<span class="av ini" style="width:${size}px;height:${size}px;border-radius:${r}px;background:linear-gradient(135deg,hsl(${hue(name)} 62% 52%),hsl(${(hue(name) + 40) % 360} 62% 44%));font-size:${Math.round(size * 0.36)}px">${esc(initials(name))}</span>`;
const avP = (p, size = 32, r = 10) => (p?.photo ? `<span class="av" style="width:${size}px;height:${size}px;border-radius:${r}px"><img src="${esc(p.photo)}" alt="" loading="lazy"/></span>` : avI(p?.name, size, r));
function slaOf(c) {
  if (!isOpen(c)) return { state: 'met', label: c.status === 'closed' ? 'Closed' : 'Replied', mins: 0 };
  if (c.status === 'intake') return { state: 'none', label: 'In call', mins: Infinity };
  const h = teamOf(c) ? SLA_H[teamOf(c)] : SLA_U[urg(c)] ?? 48;
  const due = new Date(c.createdAt).getTime() + h * 3600000, left = (due - Date.now()) / 60000;
  const state = left < 0 ? 'bad' : left < h * 60 * 0.25 ? 'warn' : 'ok';
  return { state, mins: left, due, label: left < 0 ? `${agoMins(-left)} over` : `${agoMins(left)} left` };
}
const slaChip = (c) => { const s = slaOf(c); return `<span class="sla ${s.state === 'none' ? '' : s.state === 'met' ? 'ok' : s.state}" title="${s.due ? 'Due ' + new Date(s.due).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''}">${s.label}</span>`; };
const urgChip = (c) => { const u = URG[urg(c)]; return u ? `<span class="chip" style="color:${u[1]};background:color-mix(in srgb, ${u[1]} 13%, transparent)"><span class="d"></span>${u[0]}</span>` : '<span class="chip">Awaiting triage</span>'; };
const stChip = (s) => { const x = STATUS[s] || [s, 'var(--dim)']; return `<span class="chip" style="color:${x[1]};background:color-mix(in srgb, ${x[1]} 12%, transparent)">${x[0]}</span>`; };
const teamChip = (k) => (k ? `<span class="chip" style="color:${TEAM_C[k]};background:color-mix(in srgb, ${TEAM_C[k]} 12%, transparent)">${T(k).icon} ${esc(T(k).short)}</span>` : '<span class="chip amber">Unassigned</span>');
const openCases = () => S.cases.filter(isOpen);
const unassigned = () => S.cases.filter((c) => isOpen(c) && c.status !== 'intake' && !c.assignment);
const activeStaff = () => S.staff.filter((s) => s.active !== false);

// ---------------------------------------------------------------- appointments model
// Demo appointments: today's panel list spread across clinicians by type, plus clinics for the wider team.
const PREF = { 'Chronic disease review': ['st_mensah', 'st_patel_gp', 'st_khan'], Antenatal: ['st_khan', 'st_patel_gp'], Child: ['st_patel_gp', 'st_khan', 'st_hughes'], Urgent: ['st_okafor', 'st_hughes'], 'Minor illness': ['st_hughes', 'st_okafor', 'st_patel_gp'], Results: ['st_khan', 'st_patel_gp'], 'Long appointment': ['st_khan', 'st_patel_gp'], 'Home visit': ['st_okafor', 'st_hughes'], Routine: ['st_patel_gp', 'st_khan', 'st_okafor'] };
const EXTRA = [
  ['st_rahman', 'Medication', ['Medication review: polypharmacy', 'Statin side effects', 'Inhaler technique check', 'New anticoagulant counselling', 'Repeat review after discharge', 'Pharmacy First: sinusitis'], 'phone'],
  ['st_carter', 'Physio', ['Lower back pain, 3 weeks', 'Knee pain on stairs', 'Shoulder stiffness after fall', 'Neck pain at desk', 'Ankle sprain follow-up'], 'in_person'],
  ['st_price', 'Mental health', ['Low mood, first contact', 'Anxiety follow-up', 'Sleep problems and stress', 'Work-related stress review'], 'video'],
  ['st_ali', 'Social', ['Isolation after bereavement', 'Housing letter support', 'Carer support referral', 'Walking group introduction'], 'in_person'],
  ['st_rossi', 'Skin', ['Changing mole on back', 'Eczema flare', 'Psoriasis review', 'Rash on forearms', 'Acne treatment review'], 'in_person'],
];
function buildDemoAppts() {
  const out = [], busy = {};
  const free = (sid, a, b) => !(busy[sid] || []).some(([x, y]) => a < y && b > x);
  const take = (sid, a, b) => (busy[sid] ||= []).push([a, b]);
  const list = S.panel.patients.filter((p) => p.today).sort((a, b) => toMin(a.today.time) - toMin(b.today.time));
  for (const p of list) {
    const t = p.today, a = toMin(t.time), b = a + (t.len || 10);
    const sid = (PREF[t.type] || PREF.Routine).find((s) => free(s, a, b)) || 'st_khan';
    take(sid, a, b);
    out.push({ id: 'd-' + p.id, demo: true, pid: p.id, staffId: sid, day: CDAY, start: a, len: t.len || 10, type: t.type, reason: t.reason, mode: t.mode });
  }
  const others = S.panel.patients.filter((p) => !p.today);
  let k = 0;
  EXTRA.forEach(([sid, type, reasons, mode], gi) => {
    let at = 8 * 60 + 40 + gi * 10;
    reasons.forEach((r, i) => {
      const len = type === 'Medication' ? 15 : type === 'Physio' ? 30 : type === 'Mental health' ? 40 : type === 'Social' ? 30 : 15;
      if (at >= 12 * 60 + 20 && at < 13 * 60 + 40) at = 13 * 60 + 40;
      const p = others[k++ % others.length];
      out.push({ id: `d-x${gi}-${i}`, demo: true, pid: p.id, staffId: sid, day: CDAY, start: at, len, type, reason: r, mode: i % 3 === 2 && mode === 'in_person' ? 'phone' : mode });
      at += len + (i % 2 ? 25 : 15);
    });
  });
  return out;
}
function demoStatus(a) {
  const o = L('ap')[a.id]; if (o?.status) return o.status;
  if (a.day !== CDAY) return 'booked';
  const { m } = clinicNow(), end = a.start + a.len;
  if (end <= m) return hue(a.id) % 11 === 0 ? 'dna' : 'done';
  if (a.start <= m && end > m) return 'in';
  if (a.start - m <= 15) return 'arrived';
  return 'booked';
}
const REAL_ST = { booked: 'booked', completed: 'done', cancelled: 'cancelled', missed: 'dna' };
function clinicianFromNotes(n) { const m = /^Clinician: (.+)$/m.exec(n || ''); if (!m) return null; return S.staff.find((s) => s.name === m[1].trim())?.id || null; }
function allAppts() {
  const demo = (S.demoAppts || []).map((a) => { const o = L('ap')[a.id] || {}; return { ...a, ...o, status: demoStatus(a) }; });
  const extra = Object.values(L('newAp')).map((a) => ({ ...a, ...(L('ap')[a.id] || {}), status: L('ap')[a.id]?.status || 'booked' }));
  const real = S.realAppts.map((a) => {
    const d = new Date(a.at), o = L('ap')[a.id] || {};
    const day = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - TODAY) / 86400000);
    const st = a.status === 'booked' && o.status && ['arrived', 'in'].includes(o.status) ? o.status : REAL_ST[a.status] || 'booked';
    return { id: a.id, real: true, raw: a, pid: a.patientId, staffId: o.staffId || clinicianFromNotes(a.notes) || 'st_khan', day, start: d.getHours() * 60 + d.getMinutes(), len: a.duration || 10, type: 'Nura Health', reason: a.reason || 'Booked from Nura Health request', mode: a.mode, status: st, caseId: a.caseId, by: a.by };
  });
  return [...demo, ...extra, ...real];
}
const apptsOn = (d) => allAppts().filter((a) => a.day === d);
function patientOf(a) {
  if (a.real) { const rp = S.realPatients.find((p) => p.id === a.pid); return { name: rp?.name || a.pid, age: rp?.age, sex: rp?.sex, real: true, id: a.pid }; }
  return S.P.get(a.pid);
}
const COLS = () => activeStaff().filter((s) => s.team !== 'reception');
function util(sid, d) { const mins = apptsOn(d).filter((a) => a.staffId === sid && a.status !== 'cancelled').reduce((n, a) => n + a.len, 0); return Math.min(100, Math.round((mins / ((DAY_END - DAY_START) - 80)) * 100)); }

// ---------------------------------------------------------------- charts
function spark(vals, color = 'var(--accent)', w = 74, h = 30) {
  if (!vals.length) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => [(i / Math.max(1, vals.length - 1)) * (w - 4) + 2, h - 3 - ((v - mn) / r) * (h - 8)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  return `<svg class="sp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d}L${w - 2},${h}L2,${h}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="2.6" fill="${color}"/></svg>`;
}
function stackedBars(rows, keys, colors, h = 200) {
  const W = 640, padL = 34, padB = 22, padT = 8, bw = (W - padL - 10) / rows.length;
  const mx = Math.max(1, ...rows.map((r) => keys.reduce((s, k) => s + (r[k] || 0), 0))) * 1.12;
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = (mx * i) / 4, y = padT + (1 - i / 4) * (h - padT - padB); g += `<line x1="${padL}" x2="${W - 10}" y1="${y}" y2="${y}" stroke="var(--line)"/><text class="chart-tip" x="${padL - 6}" y="${y + 3}" text-anchor="end">${Math.round(v)}</text>`; }
  rows.forEach((r, i) => {
    let acc = 0; const x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    keys.forEach((k, j) => { const hh = ((r[k] || 0) / mx) * (h - padT - padB); const y = h - padB - acc - hh; acc += hh; if (hh > 0) g += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0, hh - 1.5)}" rx="3" fill="${colors[j]}"><title>${r.label} · ${k}: ${r[k]}</title></rect>`; });
    g += `<text class="chart-tip" x="${x + w / 2}" y="${h - 6}" text-anchor="middle">${esc(r.label)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${h}" style="width:100%;height:auto;display:block">${g}</svg>`;
}
function bars(vals, labels, color = 'var(--accent)', h = 130, hi = -1) {
  const W = 420, padB = 20, bw = W / vals.length, mx = Math.max(1, ...vals) * 1.1;
  return `<svg viewBox="0 0 ${W} ${h}" style="width:100%;height:auto;display:block">${vals.map((v, i) => { const hh = (v / mx) * (h - padB - 6); return `<rect x="${i * bw + bw * 0.16}" y="${h - padB - hh}" width="${bw * 0.68}" height="${Math.max(hh, 1)}" rx="4" fill="${color}" opacity="${hi < 0 || i === hi ? 0.9 : 0.35}"><title>${labels[i]}: ${v}</title></rect>${i % 2 === 0 ? `<text class="chart-tip" x="${i * bw + bw / 2}" y="${h - 5}" text-anchor="middle">${labels[i]}</text>` : ''}`; }).join('')}</svg>`;
}
function donut(segs, size = 132, label = '') {
  const tot = segs.reduce((s, x) => s + x.v, 0), R = 50, C = 2 * Math.PI * R; let off = 0;
  const arcs = segs.filter((s) => s.v).map((s) => { const len = (s.v / (tot || 1)) * C; const a = `<circle r="${R}" cx="66" cy="66" fill="none" stroke="${s.c}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 66 66)"><title>${esc(s.n)}: ${s.v}</title></circle>`; off += len; return a; }).join('');
  return `<svg viewBox="0 0 132 132" width="${size}" height="${size}"><circle r="${R}" cx="66" cy="66" fill="none" stroke="var(--panel-2)" stroke-width="16"/>${arcs}<text x="66" y="64" text-anchor="middle" font-size="24" font-weight="800" fill="var(--text)">${tot}</text><text x="66" y="82" text-anchor="middle" font-size="10" font-weight="700" fill="var(--dim)">${esc(label)}</text></svg>`;
}
function ring(pct, color = 'var(--accent)', txt) {
  const R = 34, C = 2 * Math.PI * R;
  return `<svg viewBox="0 0 84 84" width="96" height="96"><circle r="${R}" cx="42" cy="42" fill="none" stroke="var(--panel-2)" stroke-width="9"/><circle r="${R}" cx="42" cy="42" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(pct / 100) * C} ${C}" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle" font-size="16" font-weight="800" fill="var(--text)">${txt ?? Math.round(pct) + '%'}</text></svg>`;
}
const legend = (segs) => `<div class="legend" style="display:grid;gap:5px">${segs.map((s) => `<span><i style="background:${s.c}"></i>${esc(s.n)} · ${s.v}</span>`).join('')}</div>`;

// ---------------------------------------------------------------- shell
const VIEWS = [
  ['overview', 'Overview', 'home'], ['tickets', 'Requests', 'ticket'], ['appointments', 'Appointments', 'cal'],
  ['patients', 'Patients', 'users'], ['team', 'Team & rota', 'team'], ['analytics', 'Analytics', 'chart'], ['audit', 'Audit log', 'shield'],
];
const EXT = {}, XACT = {}; // views and actions registered by /js/admin-extras.js
function renderNav() {
  const un = unassigned().length, br = openCases().filter((c) => slaOf(c).state === 'bad').length;
  const badge = { tickets: openCases().length ? `<span class="badge ${br ? 'red' : ''}">${openCases().length}</span>` : '', overview: un ? `<span class="badge live">${un}</span>` : '', appointments: `<span class="badge">${apptsOn(S.day).filter((a) => a.status !== 'cancelled').length}</span>` };
  $('#nav').innerHTML = VIEWS.map(([k, label, icon, grp]) => (grp ? `<div class="nav-label nav-grp">${grp}</div>` : '') + `<button class="nav-btn ${S.view === k ? 'on' : ''}" data-view="${k}" title="${label}">${ic(icon)}<span>${label}</span>${badge[k] || (EXT[k]?.badge?.() ?? '')}</button>`).join('');
  const all = apptsOn(CDAY).filter((a) => a.status !== 'cancelled'), done = all.filter((a) => ['done', 'dna'].includes(a.status)).length;
  $('#session').innerHTML = `<b>Practice today</b>${done} of ${all.length} appointments complete · ${un} unrouted<div class="bar"><i style="width:${all.length ? (done / all.length) * 100 : 0}%"></i></div>`;
  const { m, demo } = clinicNow();
  const c = $('#clock'); c.textContent = `${fmtDay(CDAY)} · ${hhmm(m)}${demo ? ' demo' : ''}`; c.classList.toggle('demo', demo);
  c.title = demo ? 'Outside surgery hours, so the rota runs on a demo clock (10:22)' : 'Live clock';
  $('#theme').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  $('#live-dot').className = 'chip ' + (S.liveErr ? 'red' : 'green'); $('#live-dot').innerHTML = `<span class="d"></span>${S.liveErr ? 'Offline' : 'Live'}`;
}
function go(view) { $('#content').classList.remove('no-anim'); S.view = view; S.sel.clear(); try { history.replaceState(null, '', '#' + view); } catch {} render(); $('#content').scrollTop = 0; }
function render() {
  renderNav();
  const v = VIEWS.find((x) => x[0] === S.view);
  $('#view-title').textContent = v[1];
  const subs = { overview: `${S.panel.practice.name} · operations at a glance`, tickets: `${openCases().length} open · ${unassigned().length} waiting to be routed`, appointments: `${fmtDay(S.day)} · ${COLS().length} clinicians on the rota`, patients: `${S.realPatients.length} Nura Health patients · ${S.panel.patients.length} in demo panel`, team: `${activeStaff().length} of ${S.staff.length} staff active · ${Object.keys(S.teams).length} care teams`, analytics: 'Demand, routing and capacity', audit: 'Every action on every request, newest first' };
  $('#view-sub').textContent = subs[S.view] ?? EXT[S.view]?.sub?.() ?? '';
  $('#content').innerHTML = (EXT[S.view]?.render || { overview: vOverview, tickets: vTickets, appointments: vAppts, patients: vPatients, team: vTeam, analytics: vAnalytics, audit: vAudit }[S.view])();
  EXT[S.view]?.after?.();
  if (S.view === 'appointments') { const nl = $('#agnow'); if (nl && !S._scrolled) { $('.ag-scroll')?.scrollTo({ top: Math.max(0, nl.offsetTop - 200) }); S._scrolled = true; } }
  if (S.drawer) renderDrawer();
}

// ---------------------------------------------------------------- overview
function vOverview() {
  const open = openCases(), un = unassigned(), br = open.filter((c) => slaOf(c).state === 'bad'), risk = open.filter((c) => slaOf(c).state === 'warn');
  const urgentN = open.filter((c) => ['emergency', 'urgent'].includes(urg(c))).length;
  const today = apptsOn(CDAY).filter((a) => a.status !== 'cancelled'), arrived = today.filter((a) => a.status === 'arrived').length, dna = today.filter((a) => a.status === 'dna').length;
  const cols = COLS(), avgU = cols.length ? Math.round(cols.reduce((n, s) => n + util(s.id, CDAY), 0) / cols.length) : 0;
  const kpi = (icon, c, v, label, delta, sp, view) => `<div class="card kpi fade-in" data-view="${view}" style="--c:${c};--c-soft:color-mix(in srgb, ${c} 14%, transparent)"><div class="ic">${ic(icon)}</div>${sp ? spark(sp, c) : ''}<b>${v}</b><span>${label}</span>${delta ? `<span class="delta">${delta}</span>` : ''}</div>`;
  const hr = Math.floor(clinicNow().m / 60);
  const teamCounts = Object.keys(S.teams).map((k) => ({ k, n: open.filter((c) => teamOf(c) === k).length })).filter((x) => x.n || ['gp', 'duty_gp', 'nurse', 'pharmacist'].includes(x.k));
  const mx = Math.max(1, ...teamCounts.map((x) => x.n), un.length);
  const feed = S.cases.flatMap((c) => (c.events || []).map((e) => ({ ...e, c }))).sort((a, b) => new Date(b.t) - new Date(a.t)).slice(0, 9);
  const pipe = ['intake', 'new', 'triaged', 'in_review', 'replied', 'closed'].map((s) => ({ s, n: S.cases.filter((c) => c.status === s).length }));
  return `
  <div class="greet"><div><h2>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, <em>${esc(S.admin.name.split(' ')[0])}</em></h2><p>${un.length} requests waiting to be routed · ${br.length} past their response time · ${arrived} patients in the waiting room</p></div><span class="spacer"></span>
    <button class="btn" data-act="book-new">${ic('plus')} Book appointment</button>${un.length ? `<button class="btn btn-accent" data-act="auto-route">${ic('zap')} Auto-route ${un.length}</button>` : `<button class="btn btn-accent" data-view="tickets">${ic('ticket')} Open requests</button>`}</div>
  <div class="kpis">
    ${kpi('ticket', 'var(--accent)', open.length, 'Open requests', `${S.cases.length} total`, [9, 12, 10, 14, 13, 16, open.length], 'tickets')}
    ${kpi('route', 'var(--violet)', un.length, 'Waiting to be routed', un.length ? 'action' : 'clear', [6, 8, 5, 9, 7, 6, un.length], 'tickets')}
    ${kpi('clock', 'var(--red)', br.length, 'Past response time', risk.length ? `${risk.length} at risk` : '', [2, 3, 1, 4, 3, 2, br.length], 'tickets')}
    ${kpi('alert', 'var(--orange)', urgentN, 'Urgent or emergency', '', [1, 2, 2, 3, 1, 2, urgentN], 'tickets')}
    ${kpi('cal', 'var(--blue)', today.length, `Appointments ${CDAY ? fmtDay(CDAY).split(' ')[0] : 'today'}`, dna ? `${dna} DNA` : '', [61, 64, 58, 66, 63, 65, today.length], 'appointments')}
    ${kpi('team', 'var(--green)', avgU + '%', 'Clinician utilisation', '', [72, 78, 74, 81, 77, 79, avgU], 'team')}
  </div>
  <div class="ov-grid">
    <div class="ov-col">
      <div class="card fade-in"><div class="card-h"><h3>Waiting to be routed</h3><span class="sub">${un.length} requests</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="tickets">All →</button></div>
        <div class="list">${un.sort((a, b) => slaOf(a).mins - slaOf(b).mins).slice(0, 6).map((c) => `<div class="li" data-ticket="${c.id}" style="grid-template-columns:auto 1fr auto">${avI(c.patient?.name, 34)}<div class="t"><b>${esc(c.patient?.name)} <em class="ag" style="font-style:normal">${esc(c.patient?.age || '')}</em></b><span>${esc(c.intake?.chief_complaint || 'No complaint yet')}</span>${c.suggestedRoute ? `<div class="sugg" style="margin-top:4px">${ic('route').replace('<svg', '<svg width="12" height="12"')} ${esc(T(c.suggestedRoute.team).short)}${c.suggestedRoute.staffName ? ' · ' + esc(c.suggestedRoute.staffName) : ''}<button data-act="accept" data-id="${c.id}">Accept</button></div>` : ''}</div><div class="r">${urgChip(c)}<br>${slaChip(c)}</div></div>`).join('') || '<div class="empty">Everything is routed 🎉</div>'}</div></div>
      <div class="card fade-in"><div class="card-h"><h3>Request pipeline</h3></div>
        <div class="teamrows">${pipe.map((x) => `<div class="teamrow" style="grid-template-columns:120px 1fr 40px"><span>${STATUS[x.s][0]}</span><span class="b"><i style="width:${(x.n / Math.max(1, S.cases.length)) * 100}%;background:${STATUS[x.s][1]}"></i></span><span class="n">${x.n}</span></div>`).join('')}</div></div>
    </div>
    <div class="ov-col">
      <div class="card fade-in"><div class="card-h"><h3>Team workload</h3><span class="sub">open requests by team</span></div>
        ${un.length ? `<div class="teamrow"><span class="ti">📥</span><span>Unassigned</span><span class="b"><i style="width:${(un.length / mx) * 100}%;background:var(--amber)"></i></span><span class="n">${un.length}</span></div>` : ''}
        ${teamCounts.map((x) => `<div class="teamrow" data-tteam="${x.k}" style="cursor:pointer"><span class="ti">${T(x.k).icon}</span><span>${esc(T(x.k).short)}</span><span class="b"><i style="width:${(x.n / mx) * 100}%;background:${TEAM_C[x.k]}"></i></span><span class="n">${x.n}</span></div>`).join('')}</div>
      <div class="card fade-in"><div class="card-h"><h3>Clinicians ${CDAY ? fmtDay(CDAY) : 'today'}</h3><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="appointments">Rota →</button></div>
        <div class="list">${cols.map((s) => { const u = util(s.id, CDAY), n = apptsOn(CDAY).filter((a) => a.staffId === s.id && a.status !== 'cancelled').length; return `<div class="li" data-staff="${s.id}" style="grid-template-columns:auto 1fr 110px">${avI(s.name, 32)}<div class="t"><b>${esc(s.name)}</b><span>${esc(s.role)} · ${n} appts · ${S.loads[s.id] || 0} requests</span></div><div class="meter2"><span>${u}%</span><span></span><span class="b"><i style="width:${u}%;background:${u > 90 ? 'var(--red)' : u > 70 ? 'var(--orange)' : 'var(--accent)'}"></i></span></div></div>`; }).join('')}</div></div>
    </div>
    <div class="ov-col">
      <div class="card fade-in"><div class="card-h"><h3>At risk of breach</h3><span class="sub">response time</span></div>
        <div class="list">${[...br, ...risk].sort((a, b) => slaOf(a).mins - slaOf(b).mins).slice(0, 5).map((c) => `<div class="li" data-ticket="${c.id}" style="grid-template-columns:auto 1fr auto">${avI(c.patient?.name, 32)}<div class="t"><b>${esc(c.patient?.name)}</b><span>${esc(c.intake?.chief_complaint || '')}</span></div><div class="r">${slaChip(c)}<br>${teamChip(teamOf(c))}</div></div>`).join('') || '<div class="empty">Nothing at risk</div>'}</div></div>
      <div class="card fade-in"><div class="card-h"><h3>Live activity</h3><span id="live-dot2" class="chip live ${S.liveErr ? 'red' : 'green'}"><span class="d"></span>${S.liveErr ? 'Offline' : 'Streaming'}</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-view="audit">Audit →</button></div>
        <div class="feed">${feed.map(feedRow).join('') || `<div class="empty">${S.liveErr ? 'Start the Nura Health server to see live activity' : 'No activity yet'}</div>`}</div></div>
    </div>
  </div>`;
}
const EV_IC = { call: 'mic', media: 'img', submit: 'file', triage: 'pulse', reply: 'video', transfer: 'route', appointment: 'cal', clinical: 'check', outcome: 'check', status: 'ticket' };
const feedRow = (e) => `<div class="feed-row" data-ticket="${e.c.id}" style="cursor:pointer"><span class="fi">${ic(EV_IC[e.type] || 'ticket')}</span><div><b>${esc(e.c.patient?.name || '')}</b> <span class="tx">${esc(e.text)}</span></div><time>${ago(e.t)}</time></div>`;

// ---------------------------------------------------------------- tickets
function filteredCases() {
  const f = S.tf, q = S.tq.toLowerCase();
  let list = S.cases.filter((c) => {
    if (f.status === 'open' && !isOpen(c)) return false;
    if (!['open', 'all'].includes(f.status) && c.status !== f.status) return false;
    if (f.team !== 'all' && (f.team === 'none' ? c.assignment : teamOf(c) !== f.team)) return false;
    if (f.urg !== 'all' && urg(c) !== f.urg) return false;
    if (f.assign === 'unassigned' && c.assignment) return false;
    if (f.assign === 'breach' && slaOf(c).state !== 'bad') return false;
    if (q && ![c.id, c.patient?.name, c.intake?.chief_complaint, c.intake?.summary, c.assignment?.staffName, c.patient?.location].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  const urgRank = { emergency: 0, urgent: 1, routine: 2, self_care: 3 };
  const sorters = { sla: (a, b) => slaOf(a).mins - slaOf(b).mins, newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt), urgency: (a, b) => (urgRank[urg(a)] ?? 9) - (urgRank[urg(b)] ?? 9), patient: (a, b) => (a.patient?.name || '').localeCompare(b.patient?.name || '') };
  return list.sort(sorters[S.tsort]);
}
function vTickets() {
  const list = filteredCases(), f = S.tf;
  const cnt = (fn) => S.cases.filter(fn).length;
  const chips = [['open', 'Open', isOpen], ['all', 'All', () => true], ...['intake', 'new', 'triaged', 'in_review', 'replied', 'closed'].map((s) => [s, STATUS[s][0], (c) => c.status === s])];
  const sel = [...S.sel].filter((id) => S.cases.some((c) => c.id === id));
  return `<div class="toolbar"><input class="inp" id="tq" placeholder="Search patient, complaint, request ID, clinician…" value="${esc(S.tq)}"/>
    <select class="inp" data-tf="team" style="max-width:190px"><option value="all">All teams</option><option value="none" ${f.team === 'none' ? 'selected' : ''}>Unassigned</option>${Object.entries(S.teams).map(([k, t]) => `<option value="${k}" ${f.team === k ? 'selected' : ''}>${t.icon} ${esc(t.short)}</option>`).join('')}</select>
    <select class="inp" data-tf="urg" style="max-width:160px"><option value="all">Any urgency</option>${Object.entries(URG).map(([k, u]) => `<option value="${k}" ${f.urg === k ? 'selected' : ''}>${u[0]}</option>`).join('')}</select>
    <div class="seg">${[['all', 'Everything'], ['unassigned', 'Unrouted'], ['breach', 'Breaching']].map(([k, l]) => `<button class="${f.assign === k ? 'on' : ''}" data-tfa="${k}">${l}</button>`).join('')}</div>
    <span class="spacer"></span><button class="btn" data-act="auto-route" ${unassigned().length ? '' : 'disabled'}>${ic('zap')} Auto-route</button>
    <div class="seg"><button class="${S.tmode === 'table' ? 'on' : ''}" data-tmode="table" title="Table">${ic('rows')}</button><button class="${S.tmode === 'board' ? 'on' : ''}" data-tmode="board" title="Board by team">${ic('cols')}</button></div></div>
  <div class="fchips">${chips.map(([k, l, fn]) => `<button class="${f.status === k ? 'on' : ''}" data-tfs="${k}">${l}<span class="n">${cnt(fn)}</span></button>`).join('')}<span class="spacer"></span><span class="muted" style="font-size:12px;font-weight:700;align-self:center">Sort</span><div class="seg">${[['sla', 'Due'], ['urgency', 'Urgency'], ['newest', 'Newest'], ['patient', 'A–Z']].map(([k, l]) => `<button class="${S.tsort === k ? 'on' : ''}" data-tsort="${k}">${l}</button>`).join('')}</div></div>
  ${sel.length ? `<div class="bulk"><b>${sel.length} selected</b>
    <select id="bk-team"><option value="">Assign to team…</option>${Object.entries(S.teams).map(([k, t]) => `<option value="${k}">${t.icon} ${esc(t.short)}</option>`).join('')}</select>
    <select id="bk-prio"><option value="">Priority…</option>${Object.entries(PRIO).map(([k, p]) => `<option value="${k}">${p[0]}</option>`).join('')}</select>
    <button class="btn btn-sm" data-act="bulk-assign">${ic('route')} Apply</button><button class="btn btn-sm" data-act="bulk-accept">${ic('check')} Accept suggestions</button><button class="btn btn-sm" data-act="bulk-review">Mark in review</button><button class="btn btn-sm" data-act="bulk-close">${ic('archive')} Close</button><span class="spacer"></span><button class="btn btn-sm" data-act="bulk-clear">${ic('x')} Clear</button></div>` : ''}
  ${S.tmode === 'board' ? board(list) : ticketTable(list)}`;
}
function ticketTable(list) {
  if (!list.length) return `<div class="card empty">${S.liveErr && !S.cases.length ? 'Start the Nura Health server (<span class="mono">npm start</span>) to load live requests' : 'No requests match these filters'}</div>`;
  const all = list.length && list.every((c) => S.sel.has(c.id));
  return `<div class="card" style="padding:0;overflow:auto"><table class="ptable tk-table"><thead><tr><th style="width:32px"><input type="checkbox" data-selall ${all ? 'checked' : ''}/></th><th>Request</th><th>Patient</th><th>Presenting problem</th><th>Urgency</th><th>Status</th><th>Routed to</th><th>Response due</th><th>Received</th></tr></thead><tbody>
  ${list.map((c) => { const a = c.assignment, sg = c.suggestedRoute; return `<tr data-ticket="${c.id}" class="${S.sel.has(c.id) ? 'sel' : ''}"><td data-nosel><input type="checkbox" data-selrow="${c.id}" ${S.sel.has(c.id) ? 'checked' : ''}/></td>
    <td class="mono" style="font-size:12px;font-weight:700">${esc(c.id)}${a?.priority ? `<br><span class="chip" style="margin-top:3px;color:${PRIO[a.priority][1]};background:color-mix(in srgb, ${PRIO[a.priority][1]} 12%, transparent)">${PRIO[a.priority][0]}</span>` : ''}</td>
    <td><div class="who-cell">${avI(c.patient?.name, 30)}<div><b>${esc(c.patient?.name || 'Unknown')}</b><div class="dim" style="font-size:11.5px">${esc(c.patient?.age || '')}${c.patient?.sex ? ' · ' + esc(c.patient.sex) : ''}</div></div></div></td>
    <td class="cc"><b>${esc(c.intake?.chief_complaint || (c.status === 'intake' ? 'Call in progress' : '—'))}</b><span>${esc(c.intake?.summary || '')}</span></td>
    <td>${urgChip(c)}</td><td>${stChip(c.status)}</td>
    <td>${a ? `${teamChip(a.team)}<div class="dim" style="font-size:11.5px;margin-top:3px">${esc(a.staffName || 'Team queue')}${a.auto ? ' · auto' : ''}</div>` : sg && isOpen(c) && c.status !== 'intake' ? `<div class="sugg">${T(sg.team).icon} ${esc(T(sg.team).short)}<button data-act="accept" data-id="${c.id}">Accept</button></div>` : '<span class="dim">—</span>'}</td>
    <td>${slaChip(c)}</td><td class="dim" style="font-size:12px">${ago(c.createdAt)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function board(list) {
  const lanes = [['_none', 'Unassigned', '📥', 'var(--amber)'], ...Object.entries(S.teams).map(([k, t]) => [k, t.short, t.icon, TEAM_C[k]])];
  return `<div class="board">${lanes.map(([k, label, icon, c]) => { const items = list.filter((x) => (k === '_none' ? !x.assignment : teamOf(x) === k)); if (!items.length && !['_none', 'duty_gp', 'gp', 'nurse', 'pharmacist'].includes(k)) return ''; return `<div class="lane" data-lane="${k}"><div class="lane-h"><span>${icon}</span><div>${esc(label)}${k !== '_none' ? `<small>${esc(T(k).sla)}</small>` : '<small>Drag onto a team to route</small>'}</div><span class="n">${items.length}</span></div>
    ${items.map((x) => `<div class="kcard" draggable="true" data-kid="${x.id}" data-ticket="${x.id}" style="--c:${URG[urg(x)]?.[1] || 'var(--line-2)'}"><b>${esc(x.patient?.name || '')}</b><p>${esc(x.intake?.chief_complaint || 'Call in progress')}</p><div class="row">${urgChip(x)}${slaChip(x)}<span class="spacer"></span><span class="dim" style="font-size:11px;font-weight:700">${esc(x.assignment?.staffName?.replace(/^Dr /, '') || '')}</span></div></div>`).join('')}</div>`; }).join('')}</div>`;
}

// ---------------------------------------------------------------- ticket drawer
function openTicket(id, tab = 'overview') { S.drawer = { kind: 'ticket', id, tab }; renderDrawer(); }
function openPatientD(pid, real) { S.drawer = { kind: 'patient', id: pid, real }; renderDrawer(); }
function openAppt(id) { S.drawer = { kind: 'appt', id }; renderDrawer(); }
function closeDrawer() { S.drawer = null; $('#drawer-root').innerHTML = ''; }
function renderDrawer() {
  const d = S.drawer; if (!d) return;
  const html = d.kind === 'ticket' ? ticketDrawer(d) : d.kind === 'patient' ? patientDrawer(d) : apptDrawer(d);
  if (!html) return closeDrawer();
  const keep = $('#tr-note')?.value;
  { const r = $('#drawer-root'), h = `<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog">${html}</aside>`, had = !!r.firstChild;
    if (!(had && r._h === h)) { const b = r.querySelector('.dr-body'), sc = b ? b.scrollTop : 0; r.classList.toggle('no-anim', had); r.innerHTML = h; r._h = h; if (had && sc) { const nb = r.querySelector('.dr-body'); if (nb) nb.scrollTop = sc; } } }
  if (keep && $('#tr-note')) $('#tr-note').value = keep;
}
function ticketDrawer(d) {
  const c = S.cases.find((x) => x.id === d.id); if (!c) return '';
  const a = c.assignment, sg = c.suggestedRoute, u = URG[urg(c)], pr = c.triage?.probabilities || {};
  const tabs = [['overview', 'Overview'], ['route', 'Route & transfer'], ['appointments', 'Appointments'], ['history', 'History']];
  const appts = allAppts().filter((x) => x.caseId === c.id || (x.real && x.pid === c.patientId));
  let body = '';
  if (d.tab === 'overview') body = `<div class="g2"><div class="stack">
      <div class="card"><div class="card-h"><h3>Presenting problem</h3>${urgChip(c)}</div><b style="font-size:15px">${esc(c.intake?.chief_complaint || 'Intake in progress')}</b><p class="muted" style="font-size:13.5px;line-height:1.6">${esc(c.intake?.summary || 'Steve is still talking to the patient.')}</p>
        ${Object.keys(pr).length ? `<div class="probbar">${['emergency', 'urgent', 'routine', 'self_care'].map((k) => `<i style="width:${(pr[k] || 0) * 100}%;background:${URG[k][1]}" title="${URG[k][0]} ${Math.round((pr[k] || 0) * 100)}%"></i>`).join('')}</div><div class="legend" style="margin-top:6px">${['emergency', 'urgent', 'routine', 'self_care'].map((k) => `<span><i style="background:${URG[k][1]}"></i>${URG[k][0]} ${Math.round((pr[k] || 0) * 100)}%</span>`).join('')}</div>` : ''}</div>
      <div class="card"><div class="card-h"><h3>Intake details</h3></div><dl class="kv2">${[['Onset', c.intake?.onset], ['Severity', c.intake?.severity], ['Allergies', c.intake?.allergies], ['Medication', c.intake?.medications], ['History', c.intake?.medical_history], ['Photos', c.media?.length ? `${c.media.length} uploaded` : ''], ['Language', c.patient?.languageName]].filter((x) => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('') || '<dt>Status</dt><dd>Waiting for intake</dd>'}</dl></div></div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Routing</h3></div>${a ? `<div style="display:flex;gap:10px;align-items:center">${avI(a.staffName || a.teamLabel, 40, 12)}<div><b>${esc(a.staffName || 'Team queue')}</b><div class="muted" style="font-size:12.5px">${esc(a.teamLabel)}${a.staffRole ? ' · ' + esc(a.staffRole) : ''}</div><div class="dim" style="font-size:11.5px">${a.auto ? 'Auto-routed' : 'Routed'} by ${esc(a.by)} · ${ago(a.at)}</div></div></div>${a.note ? `<div class="warnbox" style="margin-top:10px;background:var(--panel-2);color:var(--text)">“${esc(a.note)}”</div>` : ''}` : sg ? `<div class="route-card"><span class="eyebrow">Suggested route · ${Math.round((sg.confidence || 0.7) * 100)}% confidence</span><b>${T(sg.team).icon} ${esc(T(sg.team).label)}${sg.staffName ? ' · ' + esc(sg.staffName) : ''}</b><span class="muted" style="font-size:12.5px">${esc(sg.why || '')}</span><div><button class="btn btn-accent btn-sm" data-act="accept" data-id="${c.id}">${ic('check')} Accept</button> <button class="btn btn-sm" data-dtab="route">Choose another</button></div></div>` : '<div class="empty">No suggestion yet. Triage must finish first.</div>'}
        <div style="display:flex;justify-content:space-between;margin-top:12px;font-size:12.5px;font-weight:700"><span class="muted">Response due</span>${slaChip(c)}</div></div>
      <div class="card"><div class="card-h"><h3>Patient</h3><span class="spacer"></span>${c.patientId ? `<button class="btn btn-ghost btn-sm" data-ppat="${esc(c.patientId)}">Record →</button>` : ''}</div><dl class="kv2"><dt>Name</dt><dd>${esc(c.patient?.name)}</dd><dt>Age / sex</dt><dd>${esc(c.patient?.age || '—')} ${esc(c.patient?.sex || '')}</dd><dt>Location</dt><dd>${esc(c.patient?.location || '—')}</dd><dt>Slot asked</dt><dd>${esc(c.patient?.appointment || '—')}</dd>${c.booked ? `<dt>Booked</dt><dd>${new Date(c.booked.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(c.booked.status)}</dd>` : ''}</dl></div></div></div>`;
  if (d.tab === 'route') {
    const sel = d.team || a?.team || sg?.team || 'gp', loads = S.loads;
    const staff = activeStaff().filter((s) => s.team === (sel === 'urgent_care' ? 'duty_gp' : sel));
    const cur = d.staff ?? (a?.team === sel ? a.staffId : sg?.team === sel ? sg.staffId : 'auto');
    body = `<div class="g2"><div class="card"><div class="card-h"><h3>1 · Team</h3><span class="sub">${esc(T(sel).desc || '')}</span></div><div class="teams-pick">${Object.entries(S.teams).map(([k, t]) => `<button class="${k === sel ? 'on' : ''} ${sg?.team === k ? 'sg' : ''}" data-pickteam="${k}"><span>${t.icon}</span>${esc(t.short)}</button>`).join('')}</div><div class="dim" style="font-size:12px;margin-top:10px;font-weight:600">Target response: ${esc(T(sel).sla)}</div></div>
      <div class="stack"><div class="card"><div class="card-h"><h3>2 · Clinician</h3><span class="sub">open caseload shown</span></div><div class="staff-pick">
        <label><input type="radio" name="tr-staff" value="auto" ${cur === 'auto' || !cur ? 'checked' : ''}/> ${ic('zap').replace('<svg', '<svg width="16" height="16"')} Least busy in team<small>auto</small></label>
        <label><input type="radio" name="tr-staff" value="" ${cur === '' ? 'checked' : ''}/> ${ic('users').replace('<svg', '<svg width="16" height="16"')} Team queue (anyone)<small></small></label>
        ${staff.map((s) => `<label><input type="radio" name="tr-staff" value="${s.id}" ${cur === s.id ? 'checked' : ''}/> ${avI(s.name, 26, 8)} ${esc(s.name)}<small>${loads[s.id] || 0} open</small></label>`).join('') || '<div class="dim" style="font-size:12.5px">No active staff in this team</div>'}</div></div>
      <div class="card"><div class="card-h"><h3>3 · Priority & handover note</h3></div><div class="seg" id="tr-prio">${Object.entries(PRIO).map(([k, p]) => `<button class="${(d.prio ?? a?.priority ?? (['emergency', 'urgent'].includes(urg(c)) ? 'urgent' : 'routine')) === k ? 'on' : ''}" data-prio="${k}">${p[0]}</button>`).join('')}</div>
        <textarea class="inp" id="tr-note" rows="3" style="margin-top:10px" placeholder="Why this team? Anything the clinician should know…"></textarea>
        <button class="btn btn-accent" style="margin-top:10px;width:100%;justify-content:center" data-act="transfer" data-id="${c.id}">${ic('route')} ${a ? 'Transfer request' : 'Route request'}</button></div></div></div>`;
  }
  if (d.tab === 'appointments') body = `<div class="card"><div class="card-h"><h3>Appointments for this patient</h3><span class="spacer"></span><button class="btn btn-accent btn-sm" data-act="book-case" data-id="${c.id}">${ic('plus')} Book appointment</button></div>
    ${appts.length ? appts.sort((x, y) => x.day - y.day || x.start - y.start).map(apRow).join('') : '<div class="empty">Nothing booked yet</div>'}</div>`;
  if (d.tab === 'history') body = `<div class="g2"><div class="card"><div class="card-h"><h3>Event log</h3><span class="sub">${(c.events || []).length} events</span></div><div class="feed">${(c.events || []).slice().reverse().map((e) => `<div class="feed-row"><span class="fi">${ic(EV_IC[e.type] || 'ticket')}</span><div><span class="ev-type">${esc(e.type)}</span> <span class="tx">${esc(e.text)}</span></div><time>${new Date(e.t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></div>`).join('') || '<div class="empty">No events</div>'}</div></div>
    <div class="card"><div class="card-h"><h3>Routing history</h3></div><div class="feed">${(c.routing || []).slice().reverse().map((r) => `<div class="feed-row"><span class="fi">${ic('route')}</span><div>${r.from ? `${esc(T(r.from.team).short)}${r.from.staffName ? ' · ' + esc(r.from.staffName) : ''} → ` : ''}<b>${esc(T(r.to.team).short)}${r.to.staffName ? ' · ' + esc(r.to.staffName) : ''}</b><div class="tx" style="font-size:12px">${esc(r.by)}${r.auto ? ' (auto)' : ''}${r.note ? ` · “${esc(r.note)}”` : ''}</div></div><time>${ago(r.at)}</time></div>`).join('') || '<div class="empty">Not routed yet</div>'}</div></div></div>`;
  const stBtns = isOpen(c) ? `${c.status !== 'in_review' ? `<button class="btn" data-act="status" data-st="in_review" data-id="${c.id}">Mark in review</button>` : ''}<button class="btn" data-act="status" data-st="closed" data-id="${c.id}">${ic('archive')} Close</button>` : `<button class="btn" data-act="reopen" data-id="${c.id}">${ic('undo')} Reopen</button>`;
  return `<div class="dr-head"><div class="dr-id">${avI(c.patient?.name, 72, 22)}<div style="min-width:0"><div class="eyebrow">Request ${esc(c.id)} · received ${ago(c.createdAt)}</div><h2>${esc(c.patient?.name || 'Patient')}</h2>
      <div class="dr-meta"><span><b>${esc(c.patient?.age || '—')}</b> ${esc(c.patient?.sex || '')}</span><span>${esc(c.patient?.location || '')}</span><span>${stChip(c.status)}</span><span>${teamChip(a?.team)}</span><span>${slaChip(c)}</span></div>
      <div class="dr-flags">${urgChip(c)}${c.emergencyFlag ? '<span class="chip red">Red flag</span>' : ''}${c.media?.length ? `<span class="chip blue">${c.media.length} photo${c.media.length > 1 ? 's' : ''}</span>` : ''}${c.replies?.length ? `<span class="chip green">${c.replies.length} video repl${c.replies.length > 1 ? 'ies' : 'y'}</span>` : ''}</div></div>
      <div class="dr-actions">${stBtns}<button class="btn" data-act="book-case" data-id="${c.id}">${ic('cal')} Book</button><a class="btn" href="/gp.html#case=${encodeURIComponent(c.id)}" target="_blank">${ic('share')} Open in GP view</a><button class="icon-btn" data-act="close" title="Close (Esc)">${ic('x')}</button></div></div>
    ${u && urg(c) === 'emergency' ? `<div class="alert-strip">${ic('alert')} Emergency: confirm the patient has been told to call 999 or go to A&amp;E</div>` : ''}
    <div class="dtabs">${tabs.map(([k, l]) => `<button class="dtab ${d.tab === k ? 'on' : ''}" data-dtab="${k}">${l}${k === 'appointments' && appts.length ? `<span class="n">${appts.length}</span>` : ''}</button>`).join('')}</div></div>
    <div class="dr-body">${body}</div>`;
}
const apRow = (a) => { const s = staffById(a.staffId), st = AST[a.status]; return `<div class="apl" data-appt="${a.id}"><time>${hhmm(a.start)}</time><div><b>${fmtDay(a.day)} · ${esc(s?.name || 'Clinician')}</b><span>${MODE[a.mode]?.[1] || ''} · ${a.len} min · ${esc(a.reason)}</span></div><span class="chip" style="color:${st[1]};background:color-mix(in srgb, ${st[1]} 12%, transparent)">${st[0]}</span></div>`; };

// ---------------------------------------------------------------- appointments
function vAppts() {
  const days = workDays(), cols = COLS(), list = apptsOn(S.day), { m } = clinicNow();
  const H = (DAY_END - DAY_START) * PX, cw = 'minmax(150px, 1fr)';
  const grid = `56px repeat(${cols.length}, ${cw})`;
  const sel = list.find((a) => a.id === S.apSel);
  const counts = Object.fromEntries(Object.keys(AST).map((k) => [k, list.filter((a) => a.status === k).length]));
  const vis = (a) => S.apFilter === 'all' || a.status === S.apFilter;
  let times = ''; for (let t = DAY_START; t <= DAY_END; t += 30) times += `<span style="top:${(t - DAY_START) * PX}px">${t % 60 ? '' : hhmm(t)}</span>`;
  let lines = ''; for (let t = DAY_START; t <= DAY_END; t += 30) lines += `<div class="hl ${t % 60 ? 'half' : ''}" style="top:${(t - DAY_START) * PX}px"></div>`;
  lines += `<div class="blk" style="top:${(12 * 60 + 30 - DAY_START) * PX}px;height:${70 * PX}px" title="Lunch / admin"></div>`;
  const showNow = S.day === CDAY;
  return `<div class="toolbar"><div class="days" style="display:flex;gap:6px">${days.map((d) => { const n = apptsOn(d).filter((a) => a.status !== 'cancelled').length; return `<button class="day ${S.day === d ? 'on' : ''}" data-day="${d}"><small>${dayDate(d).toLocaleDateString('en-GB', { weekday: 'short' })}</small><b>${dayDate(d).getDate()}</b><small>${n} appts</small></button>`; }).join('')}</div>
    <span class="spacer"></span><div class="seg">${[['all', 'All'], ...Object.entries(AST).map(([k, v]) => [k, v[0]])].map(([k, l]) => `<button class="${S.apFilter === k ? 'on' : ''}" data-apf="${k}">${l}${k !== 'all' && counts[k] ? `<span class="n">${counts[k]}</span>` : ''}</button>`).join('')}</div>
    <button class="btn btn-accent" data-act="book-new">${ic('plus')} Book</button></div>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start">
    <div class="card ag-wrap"><div class="ag-scroll">
      <div class="ag-head" style="grid-template-columns:${grid}"><div></div>${cols.map((s) => { const u = util(s.id, S.day); return `<div title="${esc(s.role)}"><b>${esc(s.name)}</b><span>${T(s.team).icon} ${esc(T(s.team).short)} · ${list.filter((a) => a.staffId === s.id && a.status !== 'cancelled').length}</span><div class="util"><i style="width:${u}%;background:${u > 90 ? 'var(--red)' : u > 70 ? 'var(--orange)' : 'var(--accent)'}"></i></div></div>`; }).join('')}</div>
      <div class="ag" style="grid-template-columns:${grid};height:${H}px">
        <div class="ag-times" style="height:${H}px">${times}</div>
        ${cols.map((s) => `<div class="ag-col" data-col="${s.id}" style="height:${H}px">${lines}${list.filter((a) => a.staffId === s.id).map((a) => { const p = patientOf(a); const top = (a.start - DAY_START) * PX, h = Math.max(a.len * PX - 2, 20); const c = a.real ? 'var(--accent)' : TYPE_C[a.type] || 'var(--accent)'; return `<div class="ag-ap ${a.real ? 'real' : ''} ${a.id === S.apSel ? 'on' : ''} ${a.status === 'cancelled' ? 'cx' : ''} ${vis(a) ? '' : 'muted'} ${['done', 'dna'].includes(a.status) && vis(a) ? 'muted' : ''}" data-ap="${a.id}" style="top:${top}px;height:${h}px;--c:${c}" title="${hhmm(a.start)} ${esc(p?.name || '')} · ${esc(a.reason)}">${h >= 30 ? avP(p, 20, 6) : ''}<div style="min-width:0"><b>${hhmm(a.start)} ${esc(p?.name || '')}</b>${h >= 34 ? `<span>${esc(a.reason)}</span>` : ''}</div><span class="dotst" style="background:${AST[a.status][1]}" title="${AST[a.status][0]}"></span></div>`; }).join('')}</div>`).join('')}
        ${showNow ? `<div class="ag-now" id="agnow" style="top:${(m - DAY_START) * PX}px;left:56px"></div>` : ''}
      </div></div></div>
    <div class="ap-side">${sel ? apDetailCard(sel) : `<div class="card"><div class="card-h"><h3>Day summary</h3></div><div style="display:flex;gap:14px;align-items:center">${donut(Object.entries(AST).map(([k, v]) => ({ n: v[0], v: counts[k], c: v[1] })), 120, 'appts')}${legend(Object.entries(AST).map(([k, v]) => ({ n: v[0], v: counts[k], c: v[1] })))}</div><div class="dim" style="font-size:12px;margin-top:10px;font-weight:600">Click an empty slot to book. Click an appointment to manage it.</div></div>`}
      <div class="card"><div class="card-h"><h3>Waiting room</h3><span class="sub">${list.filter((a) => a.status === 'arrived').length} arrived</span></div>${list.filter((a) => ['arrived', 'in'].includes(a.status)).sort((a, b) => a.start - b.start).map((a) => { const p = patientOf(a); return `<div class="apl" data-ap="${a.id}"><time>${hhmm(a.start)}</time><div><b>${esc(p?.name || '')}</b><span>${esc(staffById(a.staffId)?.name || '')}</span></div><span class="chip" style="color:${AST[a.status][1]};background:color-mix(in srgb, ${AST[a.status][1]} 12%, transparent)">${AST[a.status][0]}</span></div>`; }).join('') || '<div class="empty">Nobody waiting</div>'}</div>
      <div class="card"><div class="card-h"><h3>Booked from Nura Health</h3><span class="chip live green"><span class="d"></span>live</span></div>${allAppts().filter((a) => a.real && a.status !== 'cancelled').sort((a, b) => a.day - b.day || a.start - b.start).slice(0, 6).map(apRow).join('') || '<div class="empty">No live bookings yet</div>'}</div>
    </div></div>`;
}
function apDetailCard(a) {
  const p = patientOf(a), s = staffById(a.staffId), st = AST[a.status];
  const btn = (act, label, cls = '') => `<button class="btn btn-sm ${cls}" data-act="${act}" data-ap="${a.id}">${label}</button>`;
  return `<div class="card fade-in"><div style="display:flex;gap:12px;align-items:center">${avP(p, 52, 16)}<div style="min-width:0"><span class="eyebrow">${a.real ? 'Nura Health booking' : esc(a.type)}</span><h3 style="margin:2px 0">${esc(p?.name || '')}</h3><span class="muted" style="font-size:12.5px">${p?.age ? `${esc(p.age)} · ` : ''}${p?.nhs ? `NHS ${p.nhs}` : esc(a.pid)}</span></div><button class="icon-btn" data-act="ap-desel" style="margin-left:auto">${ic('x')}</button></div>
    <dl class="kv2" style="margin-top:12px"><dt>When</dt><dd>${fmtDay(a.day)} · ${hhmm(a.start)}–${hhmm(a.start + a.len)}</dd><dt>With</dt><dd>${esc(s?.name || '—')}</dd><dt>Type</dt><dd>${ic(MODE[a.mode]?.[0] || 'person').replace('<svg', '<svg width="13" height="13" style="vertical-align:-2px"')} ${MODE[a.mode]?.[1] || ''}</dd><dt>Reason</dt><dd>${esc(a.reason)}</dd><dt>Status</dt><dd><span class="chip" style="color:${st[1]};background:color-mix(in srgb, ${st[1]} 12%, transparent)">${st[0]}</span></dd>${a.caseId ? `<dt>Request</dt><dd><a href="#" data-ticket="${esc(a.caseId)}">${esc(a.caseId)}</a></dd>` : ''}</dl>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px">${a.status === 'booked' ? btn('ap-arrive', 'Check in', 'btn-accent') : ''}${a.status === 'arrived' ? btn('ap-in', 'Send in', 'btn-accent') : ''}${['arrived', 'in', 'booked'].includes(a.status) ? btn('ap-done', 'Complete') : ''}${['booked', 'arrived'].includes(a.status) ? btn('ap-dna', 'DNA') : ''}${a.status !== 'cancelled' && !['done', 'dna'].includes(a.status) ? btn('ap-move', 'Reschedule') + btn('ap-cancel', 'Cancel', 'btn-danger') : btn('ap-restore', 'Restore')}${p && !a.real ? `<a class="btn btn-sm" href="/gp.html#patients" target="_blank">GP record</a>` : ''}</div></div>`;
}
function apptDrawer() { return ''; }

// ---------------------------------------------------------------- patients
function vPatients() {
  const q = S.pq.toLowerCase();
  const real = S.realPatients.filter((p) => !q || [p.name, p.id, p.lastComplaint, p.location].join(' ').toLowerCase().includes(q));
  const demo = S.panel.patients.filter((p) => !q || [p.name, p.nhs, p.area, ...p.problems.map((x) => x.label)].join(' ').toLowerCase().includes(q));
  const all = allAppts();
  const nextAp = (pid) => all.filter((a) => a.pid === pid && a.status === 'booked' && (a.day > CDAY || (a.day === CDAY && a.start >= clinicNow().m))).sort((a, b) => a.day - b.day || a.start - b.start)[0];
  const openN = (pid) => S.cases.filter((c) => c.patientId === pid && isOpen(c)).length;
  return `<div class="toolbar"><input class="inp" id="pq" placeholder="Search name, NHS no., complaint, area…" value="${esc(S.pq)}"/><span class="spacer"></span><button class="btn btn-accent" data-act="book-new">${ic('plus')} Book appointment</button></div>
  <div class="card-h" style="margin:4px 2px 10px"><h3>Nura Health patients</h3><span class="chip live green"><span class="d"></span>live</span><span class="sub">${real.length} people who checked in with Steve</span></div>
  <div class="card" style="padding:0;overflow:auto;margin-bottom:22px"><table class="ptable"><thead><tr><th>Patient</th><th>Age</th><th>Location</th><th>Last request</th><th>Urgency</th><th>Visits</th><th>Open</th><th>Next appointment</th><th>Contact</th><th>Last seen</th></tr></thead><tbody>${real.map((p) => { const n = nextAp(p.id); return `<tr data-ppat="${esc(p.id)}"><td><div class="who">${avI(p.name, 32)}<b>${esc(p.name)}</b></div></td><td>${esc(p.age || '—')}</td><td>${esc(p.location || '—')}</td><td style="max-width:240px">${esc(p.lastComplaint || '—')}</td><td>${p.lastUrgency ? `<span class="chip" style="color:${URG[p.lastUrgency]?.[1]};background:color-mix(in srgb, ${URG[p.lastUrgency]?.[1]} 13%, transparent)">${URG[p.lastUrgency]?.[0]}</span>` : '—'}</td><td>${p.visits}</td><td>${openN(p.id) ? `<span class="chip amber">${openN(p.id)}</span>` : '<span class="dim">0</span>'}</td><td>${n ? `${fmtDay(n.day)} ${hhmm(n.start)}` : '<span class="dim">—</span>'}</td><td class="dim" style="font-size:12px">${esc(p.admin?.phone || '')}</td><td class="dim">${ago(p.lastSeen)}</td></tr>`; }).join('') || `<tr><td colspan="10" class="empty">${S.liveErr ? 'Start the Nura Health server to load patients' : 'No Nura Health patients yet'}</td></tr>`}</tbody></table></div>
  <div class="card-h" style="margin:4px 2px 10px"><h3>Practice list (demo)</h3><span class="sub">${demo.length} fictional patients</span></div>
  <div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Patient</th><th>NHS no.</th><th>Age</th><th>Area</th><th>Usual GP</th><th>Flags</th><th>Next appointment</th><th>Phone</th></tr></thead><tbody>${demo.map((p) => { const n = nextAp(p.id); return `<tr data-dpat="${p.id}"><td><div class="who">${avP(p, 32)}<b>${esc(p.name)}</b></div></td><td class="mono" style="font-size:12px">${p.nhs}</td><td>${p.age}${p.sex}</td><td>${esc(p.area)}</td><td>${esc(p.usualGp)}</td><td>${p.flags.slice(0, 2).map((f) => `<span class="chip violet">${esc(f)}</span>`).join(' ') || '<span class="dim">—</span>'}</td><td>${n ? `${fmtDay(n.day)} ${hhmm(n.start)}` : '<span class="dim">—</span>'}</td><td class="dim" style="font-size:12px">${esc(p.phone)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function patientDrawer(d) {
  const all = allAppts().filter((a) => a.pid === d.id);
  if (d.real) {
    const p = S.realPatients.find((x) => x.id === d.id); if (!p) return '';
    const cases = S.cases.filter((c) => c.patientId === d.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return `<div class="dr-head"><div class="dr-id">${avI(p.name, 72, 22)}<div><div class="eyebrow">Nura Health patient · first seen ${ago(p.firstSeen)}</div><h2>${esc(p.name)}</h2><div class="dr-meta"><span><b>${esc(p.age || '—')}</b> ${esc(p.sex || '')}</span><span>${esc(p.location || '')}</span><span>${esc(p.admin?.phone || '')}</span><span>${esc(p.admin?.email || '')}</span></div></div>
      <div class="dr-actions"><button class="btn btn-accent" data-act="book-pat" data-pid="${esc(p.id)}" data-real="1">${ic('cal')} Book</button>${cases[0] ? `<a class="btn" href="/gp.html#case=${encodeURIComponent(cases[0].id)}" target="_blank">${ic('share')} Latest request in GP view</a>` : ''}<button class="icon-btn" data-act="close">${ic('x')}</button></div></div></div>
      <div class="dr-body"><div class="g2"><div class="card"><div class="card-h"><h3>Requests</h3><span class="sub">${cases.length}</span></div><div class="list">${cases.map((c) => `<div class="li" data-ticket="${c.id}" style="grid-template-columns:1fr auto"><div class="t"><b>${esc(c.intake?.chief_complaint || 'Intake')}</b><span>${esc(c.id)} · ${ago(c.createdAt)}</span></div><div class="r">${urgChip(c)}<br>${stChip(c.status)}</div></div>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h3>Appointments</h3></div>${all.map(apRow).join('') || '<div class="empty">None booked</div>'}</div></div></div>`;
  }
  const p = S.P.get(d.id); if (!p) return '';
  return `<div class="dr-head"><div class="dr-id">${avP(p, 72, 22)}<div><div class="eyebrow">Practice list · demo patient</div><h2>${esc(p.name)}</h2><div class="dr-meta"><span><b>${p.age}</b> ${p.sex === 'F' ? 'female' : 'male'}</span><span>NHS <b>${p.nhs}</b></span><span>DOB ${p.dob}</span><span>${esc(p.phone)}</span><span>Usual GP <b>${esc(p.usualGp)}</b></span></div><div class="dr-flags">${p.flags.map((f) => `<span class="chip violet">${esc(f)}</span>`).join('')}<span class="chip">${esc(p.language)}</span></div></div>
    <div class="dr-actions"><button class="btn btn-accent" data-act="book-pat" data-pid="${p.id}">${ic('cal')} Book</button><a class="btn" href="/gp.html#patients" target="_blank">${ic('share')} GP record</a><button class="icon-btn" data-act="close">${ic('x')}</button></div></div></div>
    <div class="dr-body"><div class="g2"><div class="card"><div class="card-h"><h3>Contact & admin</h3></div><dl class="kv2"><dt>Address</dt><dd>${esc(p.address)}</dd><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Occupation</dt><dd>${esc(p.occupation)}</dd><dt>Lives</dt><dd>${esc(p.lives)}</dd><dt>Recalls due</dt><dd>${p.recalls.filter((r) => r.status !== 'done').map((r) => esc(r.what)).join(', ') || 'None'}</dd></dl></div>
    <div class="card"><div class="card-h"><h3>Appointments</h3></div>${all.map(apRow).join('') || '<div class="empty">None booked</div>'}</div></div></div>`;
}

// ---------------------------------------------------------------- team
function vTeam() {
  const teams = Object.entries(S.teams).filter(([k]) => k !== 'urgent_care');
  return `<div class="toolbar"><span class="muted" style="font-weight:700;font-size:13px">Toggle availability, move people between teams, or add staff. Changes apply to routing immediately.</span><span class="spacer"></span><button class="btn btn-accent" data-act="add-staff">${ic('plus')} Add staff member</button></div>
  <div class="tgrid" style="margin-bottom:22px">${S.staff.map((s) => { const u = util(s.id, CDAY), n = apptsOn(CDAY).filter((a) => a.staffId === s.id && a.status !== 'cancelled').length, ld = S.loads[s.id] || 0; return `<div class="card tcard2 fade-in ${s.active === false ? 'inactive' : ''}"><div class="tc-top">${avI(s.name, 46, 15)}<div style="min-width:0"><b>${esc(s.name)}</b><span>${esc(s.role)}</span></div><button class="switch ${s.active !== false ? 'on' : ''}" data-act="toggle-staff" data-sid="${s.id}" title="${s.active !== false ? 'Available for routing' : 'Away'}"></button></div>
    <select class="inp" data-staffteam="${s.id}">${Object.entries(S.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => `<option value="${k}" ${s.team === k ? 'selected' : ''}>${t.icon} ${esc(t.label)}</option>`).join('')}</select>
    <div class="meter2"><span>Rota ${CDAY ? fmtDay(CDAY).split(' ')[0] : 'today'}: ${n} appts</span><span>${u}%</span><span class="b"><i style="width:${u}%;background:${u > 90 ? 'var(--red)' : u > 70 ? 'var(--orange)' : 'var(--accent)'}"></i></span></div>
    <div class="meter2"><span>Open requests</span><span>${ld}</span><span class="b"><i style="width:${Math.min(100, ld * 12)}%;background:var(--violet)"></i></span></div></div>`; }).join('')}</div>
  <div class="card"><div class="card-h"><h3>Care teams</h3><span class="sub">response targets used for the SLA timers</span></div><table class="ptable"><thead><tr><th>Team</th><th>Handles</th><th>Target</th><th>Staff active</th><th>Open requests</th><th>Breaching</th></tr></thead><tbody>${teams.map(([k, t]) => { const o = openCases().filter((c) => teamOf(c) === k); return `<tr data-tteam="${k}"><td><b>${t.icon} ${esc(t.label)}</b></td><td class="muted" style="font-size:12.5px;max-width:320px;white-space:normal">${esc(t.desc)}</td><td>${esc(t.sla)}</td><td>${activeStaff().filter((s) => s.team === k).length} / ${S.staff.filter((s) => s.team === k).length}</td><td>${o.length}</td><td>${o.filter((c) => slaOf(c).state === 'bad').length ? `<span class="chip red">${o.filter((c) => slaOf(c).state === 'bad').length}</span>` : '<span class="chip green">0</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
}

// ---------------------------------------------------------------- analytics
function vAnalytics() {
  const cs = S.cases, keys = ['emergency', 'urgent', 'routine', 'self_care', 'pending'], colors = [URG.emergency[1], URG.urgent[1], URG.routine[1], URG.self_care[1], 'var(--line-2)'];
  const byTeam = [{ k: null, label: 'None' }, ...Object.keys(S.teams).map((k) => ({ k, label: T(k).short.split(' ')[0] }))].map(({ k, label }) => { const r = { label }; const sub = cs.filter((c) => (k ? teamOf(c) === k : !c.assignment)); keys.forEach((u) => (r[u] = sub.filter((c) => (urg(c) || 'pending') === u).length)); return r; }).filter((r) => keys.some((k) => r[k]));
  const routed = cs.filter((c) => c.assignment), auto = routed.filter((c) => c.assignment.auto).length;
  const closedOrReplied = cs.filter((c) => !isOpen(c)), withSla = cs.filter((c) => c.status !== 'intake');
  const breaching = withSla.filter((c) => slaOf(c).state === 'bad').length, slaPct = withSla.length ? Math.round(((withSla.length - breaching) / withSla.length) * 100) : 100;
  const hours = Array.from({ length: 24 }, (_, h) => cs.filter((c) => new Date(c.createdAt).getHours() === h).length);
  const ap = allAppts().filter((a) => a.day === CDAY), modes = Object.entries(MODE).map(([k, v], i) => ({ n: v[1], v: ap.filter((a) => a.mode === k).length, c: ['var(--accent)', 'var(--violet)', 'var(--blue)', 'var(--green)'][i] }));
  const dna = ap.filter((a) => a.status === 'dna').length, past = ap.filter((a) => ['done', 'dna'].includes(a.status)).length;
  const urgSegs = Object.entries(URG).map(([k, u]) => ({ n: u[0], v: cs.filter((c) => urg(c) === k).length, c: u[1] }));
  const cols = COLS();
  const wk = S.panel.analytics?.weeks || [];
  return `<div class="kpis" style="grid-template-columns:repeat(4,1fr)">
    <div class="card" style="display:flex;gap:14px;align-items:center">${ring(slaPct, slaPct > 85 ? 'var(--green)' : slaPct > 60 ? 'var(--orange)' : 'var(--red)')}<div><b style="font-size:15px">Within response time</b><div class="muted" style="font-size:12.5px">${breaching} of ${withSla.length} past target</div></div></div>
    <div class="card" style="display:flex;gap:14px;align-items:center">${ring(routed.length ? (auto / routed.length) * 100 : 0, 'var(--violet)')}<div><b style="font-size:15px">Auto-routed</b><div class="muted" style="font-size:12.5px">${auto} auto · ${routed.length - auto} manual</div></div></div>
    <div class="card" style="display:flex;gap:14px;align-items:center">${ring(cs.length ? (closedOrReplied.length / cs.length) * 100 : 0, 'var(--accent)')}<div><b style="font-size:15px">Resolved</b><div class="muted" style="font-size:12.5px">${closedOrReplied.length} replied or closed</div></div></div>
    <div class="card" style="display:flex;gap:14px;align-items:center">${ring(past ? (dna / past) * 100 : 0, 'var(--red)')}<div><b style="font-size:15px">DNA rate</b><div class="muted" style="font-size:12.5px">${dna} of ${past} past appointments</div></div></div></div>
  <div class="g2" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>Requests by team and urgency</h3></div>${byTeam.length ? stackedBars(byTeam, keys, colors, 220) : '<div class="empty">No data</div>'}<div class="legend" style="margin-top:8px">${keys.map((k, i) => `<span><i style="background:${colors[i]}"></i>${URG[k]?.[0] || 'Pending'}</span>`).join('')}</div></div>
    <div class="card"><div class="card-h"><h3>When requests arrive</h3><span class="sub">by hour of day</span></div>${bars(hours, hours.map((_, h) => String(h).padStart(2, '0')), 'var(--violet)', 200, new Date().getHours())}</div></div>
  <div class="g3" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>Urgency mix</h3></div><div style="display:flex;gap:14px;align-items:center">${donut(urgSegs, 124, 'requests')}${legend(urgSegs)}</div></div>
    <div class="card"><div class="card-h"><h3>Appointment types</h3><span class="sub">${fmtDay(CDAY)}</span></div><div style="display:flex;gap:14px;align-items:center">${donut(modes, 124, 'appts')}${legend(modes)}</div></div>
    <div class="card"><div class="card-h"><h3>Clinician utilisation</h3></div>${cols.map((s) => { const u = util(s.id, CDAY); return `<div class="teamrow" style="grid-template-columns:1fr 100px 44px"><span style="font-size:12.5px">${esc(s.name)}</span><span class="b"><i style="width:${u}%"></i></span><span class="n">${u}%</span></div>`; }).join('')}</div></div>
  ${wk.length ? `<div class="card"><div class="card-h"><h3>Practice demand by channel</h3><span class="sub">last ${wk.length} weeks · demo panel</span></div>${stackedBars(wk.map((w) => ({ label: w.w === 0 ? 'Now' : w.w + 'w', 'Face to face': w.f2f, Phone: w.phone, Video: w.video, Online: w.online })), ['Face to face', 'Phone', 'Video', 'Online'], ['var(--accent)', 'var(--violet)', 'var(--blue)', 'var(--amber)'], 200)}<div class="legend" style="margin-top:8px"><span><i style="background:var(--accent)"></i>Face to face</span><span><i style="background:var(--violet)"></i>Phone</span><span><i style="background:var(--blue)"></i>Video</span><span><i style="background:var(--amber)"></i>Online</span></div></div>` : ''}`;
}

// ---------------------------------------------------------------- audit
function vAudit() {
  const q = S.aq.toLowerCase();
  const ev = S.cases.flatMap((c) => (c.events || []).map((e) => ({ ...e, c }))).filter((e) => (S.af === 'all' || e.type === S.af) && (!q || [e.text, e.c.patient?.name, e.c.id].join(' ').toLowerCase().includes(q))).sort((a, b) => new Date(b.t) - new Date(a.t));
  const types = [...new Set(S.cases.flatMap((c) => (c.events || []).map((e) => e.type)))];
  return `<div class="toolbar"><input class="inp" id="aq" placeholder="Search events, patients, request IDs…" value="${esc(S.aq)}"/><span class="spacer"></span><span class="muted" style="font-weight:700;font-size:12.5px">${ev.length} events</span><button class="btn" data-act="export">${ic('file')} Export CSV</button></div>
  <div class="fchips"><button class="${S.af === 'all' ? 'on' : ''}" data-af="all">All</button>${types.map((t) => `<button class="${S.af === t ? 'on' : ''}" data-af="${t}">${esc(t)}<span class="n">${S.cases.reduce((n, c) => n + (c.events || []).filter((e) => e.type === t).length, 0)}</span></button>`).join('')}</div>
  <div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Time</th><th>Type</th><th>Request</th><th>Patient</th><th>Event</th></tr></thead><tbody>${ev.slice(0, 400).map((e) => `<tr data-ticket="${e.c.id}"><td class="mono" style="font-size:12px;white-space:nowrap">${new Date(e.t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td><span class="ev-type">${esc(e.type)}</span></td><td class="mono" style="font-size:12px">${esc(e.c.id)}</td><td>${esc(e.c.patient?.name || '')}</td><td style="white-space:normal">${esc(e.text)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No events</td></tr>'}</tbody></table></div>`;
}

// ---------------------------------------------------------------- modals
function modal({ title, sub = '', body, ok = 'Save', onOk }) {
  $('#modal-root').innerHTML = `<div class="modal-bg" data-act="modal-close"><div class="modal" role="dialog"><h2>${esc(title)}</h2>${sub ? `<div class="muted" style="font-size:13px">${sub}</div>` : ''}<form class="fields" id="mform">${body}</form><div class="foot"><button class="btn btn-ghost" data-act="modal-x">Cancel</button><button class="btn btn-accent" id="mok">${esc(ok)}</button></div></div></div>`;
  const f = $('#mform'); f.onsubmit = (e) => e.preventDefault();
  $('#mok').onclick = async () => { const r = await onOk(Object.fromEntries(new FormData(f)), f); if (r !== false) closeModal(); };
  setTimeout(() => f.querySelector('input,select,textarea')?.focus(), 50);
  return f;
}
const closeModal = () => ($('#modal-root').innerHTML = '');
const staffOpts = (sel) => COLS().map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)} · ${esc(T(s.team).short)}</option>`).join('');
const dayOpts = (sel) => workDays().map((d) => `<option value="${d}" ${d === sel ? 'selected' : ''}>${fmtDay(d)}</option>`).join('');
const timeOpts = (sel) => { let o = ''; for (let t = DAY_START; t < DAY_END; t += 10) o += `<option value="${t}" ${t === sel ? 'selected' : ''}>${hhmm(t)}</option>`; return o; };
function freeSlot(sid, day, len = 10, from = DAY_START) { const busy = apptsOn(day).filter((a) => a.staffId === sid && a.status !== 'cancelled'); for (let t = Math.ceil(from / 10) * 10; t + len <= DAY_END; t += 10) { if (t >= 750 && t < 820) continue; if (!busy.some((a) => t < a.start + a.len && t + len > a.start)) return t; } return DAY_START; }
const lunch = (t) => t >= 750 && t < 820;
// Free start times (10-min grid, lunch excluded, nothing in the past) for one clinician on one day.
function freeSlots(sid, day, len = 10) {
  const busy = apptsOn(day).filter((a) => a.staffId === sid && a.status !== 'cancelled');
  const from = day === CDAY ? Math.ceil(clinicNow().m / 10) * 10 : DAY_START, out = [];
  for (let t = Math.max(DAY_START, from); t + len <= DAY_END; t += 10) { if (lunch(t)) continue; if (!busy.some((a) => t < a.start + a.len && t + len > a.start)) out.push(t); }
  return out;
}
// Earliest free slot: one clinician, or (sid === 'auto') whoever is free soonest.
function nextFree(sid, len = 10) {
  const ids = sid === 'auto' ? COLS().map((s) => s.id) : [sid];
  for (const day of workDays()) {
    let best = null;
    for (const id of ids) { const t = freeSlots(id, day, len)[0]; if (t !== undefined && (!best || t < best.t)) best = { sid: id, day, t }; }
    if (best) return best;
  }
  return null;
}
function mBook({ pid = '', real = false, caseId = null, staffId, day = S.day, start, reason = '' } = {}) {
  const pats = [...S.realPatients.map((p) => [`r:${p.id}`, `${p.name} · Nura Health`]), ...S.panel.patients.map((p) => [`d:${p.id}`, `${p.name} · ${p.nhs}`])];
  const pv = pid ? `${real ? 'r' : 'd'}:${pid}` : '';
  staffId ||= COLS()[0]?.id; start ??= freeSlot(staffId, day, 10, day === CDAY ? clinicNow().m : DAY_START);
  const f = modal({ title: 'Book appointment', sub: caseId ? `From request ${esc(caseId)}` : 'Live Nura Health patients are saved to the server; demo patients are kept in this browser', ok: 'Book', body: `
    <label class="f">Patient<select class="inp" name="pat" ${pid ? 'disabled' : ''}>${pv ? '' : '<option value="">Choose a patient…</option>'}${pats.map(([v, l]) => `<option value="${esc(v)}" ${v === pv ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <label class="f">Clinician<select class="inp" name="staff"><option value="auto">Any clinician (first free)</option>${staffOpts(staffId)}</select></label>
    <div class="g2" style="gap:10px"><label class="f">Day<select class="inp" name="day">${dayOpts(day)}</select></label><label class="f">Time<select class="inp" name="start">${timeOpts(start)}</select></label></div>
    <div class="slotbar"><button type="button" class="btn btn-sm btn-accent" id="bk-next">⚡ Assign to next free slot</button><button type="button" class="btn btn-sm" id="bk-check">Check timetable</button></div>
    <div class="slotgrid" id="bk-slots" style="display:none"></div><div class="slotmsg" id="bk-msg"></div>
    <div class="g2" style="gap:10px"><label class="f">Type<select class="inp" name="mode">${['in_person', 'phone', 'video'].map((k) => `<option value="${k}">${MODE[k][1]}</option>`).join('')}</select></label><label class="f">Length<select class="inp" name="len">${[10, 15, 20, 30, 40].map((n) => `<option value="${n}">${n} min</option>`).join('')}</select></label></div>
    <label class="f">Reason<input class="inp" name="reason" value="${esc(reason)}" placeholder="e.g. Follow-up of chest pain"/></label>`,
    onOk: async (v) => {
      const pk = pv || v.pat; if (!pk) { toast('Choose a patient'); return false; }
      const [kind, id] = [pk.slice(0, 1), pk.slice(2)], len = +v.len;
      let sid = v.staff, d = +v.day, st = +v.start;
      if (sid === 'auto') { const nf = nextFree('auto', len); if (!nf) { toast('No free slots in the next 6 working days'); return false; } ({ sid, day: d, t: st } = nf); }
      const clash = apptsOn(d).find((a) => a.staffId === sid && a.status !== 'cancelled' && st < a.start + a.len && st + len > a.start);
      if (clash && !confirm(`${staffById(sid)?.name} already has ${hhmm(clash.start)} booked. Double-book?`)) return false;
      if (kind === 'r') {
        const at = new Date(dayDate(d).getTime() + st * 60000);
        try { const r = await api(`/api/patients/${encodeURIComponent(id)}/appointments`, 'POST', { at: at.toISOString(), mode: v.mode, duration: len, reason: v.reason, notes: `Clinician: ${staffById(sid)?.name}\nBooked by ${S.admin.name} (admin)`, caseId }); L('ap')[r.appointment.id] = { staffId: sid }; persist(); await loadAppts(); }
        catch (e) { toast('Could not book: ' + e.message); return false; }
      } else { const nid = 'n-' + Date.now().toString(36); L('newAp')[nid] = { id: nid, demo: true, pid: id, staffId: sid, day: d, start: st, len, type: 'Routine', reason: v.reason || 'Booked by reception', mode: v.mode }; persist(); }
      S.day = d; S.apSel = null; render(); toast(`Booked ${hhmm(st)} ${fmtDay(d)} with ${staffById(sid)?.name}`);
    } });
  const msg = (t) => ($('#bk-msg').textContent = t);
  const setSel = (sid, d, t) => { if (sid) f.staff.value = sid; f.day.value = d; f.start.value = t; };
  const render_ = () => {
    const box = $('#bk-slots'), len = +f.len.value, sid = f.staff.value;
    if (sid === 'auto') { box.style.display = 'none'; return; }
    const free = freeSlots(sid, +f.day.value, len), n = staffById(sid)?.name || 'Clinician';
    box.innerHTML = free.length ? free.map((t) => `<button type="button" class="slotchip ${+f.start.value === t ? 'on' : ''}" data-t="${t}">${hhmm(t)}</button>`).join('') : '<span class="muted">No free slots this day.</span>';
    msg(free.length ? `${n} has ${free.length} free ${len}-minute slot${free.length === 1 ? '' : 's'} on ${fmtDay(+f.day.value)}.` : `${n} is fully booked on ${fmtDay(+f.day.value)}.`);
  };
  $('#bk-slots').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; f.start.value = b.dataset.t; render_(); };
  $('#bk-check').onclick = () => { if (f.staff.value === 'auto') { f.staff.value = staffId; } const box = $('#bk-slots'); box.style.display = ''; render_(); };
  $('#bk-next').onclick = () => {
    const len = +f.len.value, nf = nextFree(f.staff.value, len);
    if (!nf) return msg('No free slots in the next 6 working days.');
    setSel(nf.sid, nf.day, nf.t); const who = staffById(nf.sid)?.name;
    if ($('#bk-slots').style.display !== 'none') render_();
    msg(`Next free slot: ${who}, ${fmtDay(nf.day)} at ${hhmm(nf.t)}. Press Book to confirm.`);
  };
  ['staff', 'day', 'len'].forEach((n) => f[n].addEventListener('change', () => { if ($('#bk-slots').style.display !== 'none') render_(); }));
  f.start.addEventListener('change', () => { if ($('#bk-slots').style.display !== 'none') render_(); });
}
function mMove(a) {
  modal({ title: 'Reschedule appointment', sub: `${esc(patientOf(a)?.name || '')} · currently ${fmtDay(a.day)} ${hhmm(a.start)}`, ok: 'Move', body: `
    <label class="f">Clinician<select class="inp" name="staff">${staffOpts(a.staffId)}</select></label>
    <div class="g2" style="gap:10px"><label class="f">Day<select class="inp" name="day">${dayOpts(a.day)}</select></label><label class="f">Time<select class="inp" name="start">${timeOpts(Math.round(a.start / 10) * 10)}</select></label></div>
    <label class="f">Reason for change<input class="inp" name="why" placeholder="Optional, e.g. clinician on leave"/></label>`,
    onOk: async (v) => {
      const sid = v.staff, d = +v.day, st = +v.start;
      if (a.real) {
        try {
          const at = new Date(dayDate(d).getTime() + st * 60000);
          await api(`/api/patients/${encodeURIComponent(a.pid)}/appointments/${a.id}`, 'POST', { status: 'cancelled' });
          const r = await api(`/api/patients/${encodeURIComponent(a.pid)}/appointments`, 'POST', { at: at.toISOString(), mode: a.mode, duration: a.len, reason: a.raw.reason, notes: `Clinician: ${staffById(sid)?.name}\nRescheduled by ${S.admin.name}${v.why ? ': ' + v.why : ''}`, caseId: a.caseId });
          L('ap')[r.appointment.id] = { staffId: sid }; persist(); await loadAppts(); S.apSel = r.appointment.id;
        } catch (e) { toast('Could not move: ' + e.message); return false; }
      } else { L('ap')[a.id] = { ...(L('ap')[a.id] || {}), staffId: sid, day: d, start: st, status: 'booked' }; persist(); }
      S.day = d; render(); toast(`Moved to ${fmtDay(d)} ${hhmm(st)}`);
    } });
}
function mAddStaff() {
  modal({ title: 'Add staff member', ok: 'Add', body: `<label class="f">Name<input class="inp" name="name" placeholder="e.g. Dr Leila Hussain"/></label><label class="f">Role<input class="inp" name="role" placeholder="e.g. Salaried GP"/></label><label class="f">Team<select class="inp" name="team">${Object.entries(S.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => `<option value="${k}">${t.icon} ${esc(t.label)}</option>`).join('')}</select></label>`,
    onOk: async (v) => { if (!v.name.trim()) { toast('Enter a name'); return false; } try { await api('/api/staff', 'POST', v); await loadStaff(); render(); toast(`${v.name} added`); } catch (e) { toast(e.message); return false; } } });
}

// ---------------------------------------------------------------- api
async function api(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
const BY = () => ({ by: S.admin.name, role: 'admin' });
async function assign(id, team, staffId, priority, note) { await api(`/api/cases/${id}/assign`, 'POST', { team, staffId, priority, note, ...BY() }); }
async function acceptSuggestion(c) { const s = c.suggestedRoute; if (!s) return false; await assign(c.id, s.team, s.staffId || 'auto', ['emergency', 'urgent'].includes(urg(c)) ? 'urgent' : 'routine', s.why || ''); return true; }

// ---------------------------------------------------------------- actions
async function act(a, el) {
  const id = el.dataset.id, c = id && S.cases.find((x) => x.id === id);
  const apA = el.dataset.ap && allAppts().find((x) => x.id === el.dataset.ap);
  const setAp = (status) => { L('ap')[apA.id] = { ...(L('ap')[apA.id] || {}), status }; persist(); };
  const realAp = async (status) => { await api(`/api/patients/${encodeURIComponent(apA.pid)}/appointments/${apA.id}`, 'POST', { status }); delete L('ap')[apA.id]?.status; persist(); await loadAppts(); };
  try {
    switch (a) {
      case 'close': return closeDrawer();
      case 'modal-close': case 'modal-x': return closeModal();
      case 'auto-route': { const n = unassigned().length; const r = await api('/api/admin/auto-route', 'POST', BY()); await refresh(); return toast(`Auto-routed ${r.routed ?? n} request${(r.routed ?? n) === 1 ? '' : 's'}`); }
      case 'accept': if (await acceptSuggestion(c)) { await refresh(); toast(`${c.patient?.name} → ${T(c.suggestedRoute.team).short}`); } return;
      case 'transfer': {
        const d = S.drawer, team = d.team || c.assignment?.team || c.suggestedRoute?.team || 'gp';
        const staffId = $('input[name=tr-staff]:checked')?.value ?? 'auto', prio = $('#tr-prio .on')?.dataset.prio || 'routine', note = $('#tr-note').value.trim();
        await assign(c.id, team, staffId || null, prio, note); $('#tr-note').value = ''; S.drawer = { kind: 'ticket', id: c.id, tab: 'overview' }; await refresh();
        return toast(`${c.assignment ? 'Transferred' : 'Routed'} to ${T(team).short}`);
      }
      case 'status': await api(`/api/cases/${id}`, 'PATCH', { status: el.dataset.st }); await refresh(); return toast(el.dataset.st === 'closed' ? 'Request closed' : 'Marked in review');
      case 'reopen': await api(`/api/cases/${id}/reopen`, 'POST', BY()); await refresh(); return toast('Request reopened');
      case 'bulk-clear': S.sel.clear(); return render();
      case 'bulk-assign': { const team = $('#bk-team').value, prio = $('#bk-prio').value; if (!team && !prio) return toast('Pick a team or priority'); const ids = [...S.sel]; for (const x of ids) { const cc = S.cases.find((y) => y.id === x); await assign(x, team || cc.assignment?.team || cc.suggestedRoute?.team || 'gp', team ? 'auto' : cc.assignment?.staffId || 'auto', prio || cc.assignment?.priority || 'routine', `Bulk update by ${S.admin.name}`); } S.sel.clear(); await refresh(); return toast(`Updated ${ids.length} requests`); }
      case 'bulk-accept': { let n = 0; for (const x of S.sel) { const cc = S.cases.find((y) => y.id === x); if (cc && !cc.assignment && (await acceptSuggestion(cc))) n++; } S.sel.clear(); await refresh(); return toast(`Accepted ${n} suggestion${n === 1 ? '' : 's'}`); }
      case 'bulk-review': case 'bulk-close': { const st = a === 'bulk-close' ? 'closed' : 'in_review'; const ids = [...S.sel]; for (const x of ids) await api(`/api/cases/${x}`, 'PATCH', { status: st }); S.sel.clear(); await refresh(); return toast(`${ids.length} requests ${st === 'closed' ? 'closed' : 'in review'}`); }
      case 'book-new': return mBook({});
      case 'book-case': return mBook({ pid: c.patientId, real: true, caseId: c.id, reason: c.intake?.chief_complaint || '', staffId: c.assignment?.staffId && COLS().some((s) => s.id === c.assignment.staffId) ? c.assignment.staffId : undefined, day: CDAY });
      case 'book-pat': return mBook({ pid: el.dataset.pid, real: !!el.dataset.real });
      case 'ap-desel': S.apSel = null; return render();
      case 'ap-arrive': apA.real ? (setAp('arrived')) : setAp('arrived'); render(); return toast(`${patientOf(apA)?.name} checked in`);
      case 'ap-in': setAp('in'); render(); return toast('Sent in to clinician');
      case 'ap-done': apA.real ? await realAp('completed') : setAp('done'); render(); return toast('Appointment completed');
      case 'ap-dna': apA.real ? await realAp('missed') : setAp('dna'); render(); return toast('Marked as did not attend');
      case 'ap-cancel': if (!confirm(`Cancel ${patientOf(apA)?.name}'s ${hhmm(apA.start)} appointment?`)) return; apA.real ? await realAp('cancelled') : setAp('cancelled'); render(); return toast('Appointment cancelled');
      case 'ap-restore': apA.real ? await realAp('booked') : setAp(null); if (!apA.real) { delete L('ap')[apA.id].status; persist(); } render(); return toast('Appointment restored');
      case 'ap-move': return mMove(apA);
      case 'add-staff': return mAddStaff();
      case 'toggle-staff': { const s = staffById(el.dataset.sid); await api(`/api/staff/${s.id}`, 'PATCH', { active: s.active === false }); await loadStaff(); render(); return toast(`${s.name} is ${s.active === false ? 'away' : 'available'}`); }
      case 'export': { const rows = [['time', 'type', 'request', 'patient', 'event']]; S.cases.forEach((cc) => (cc.events || []).forEach((e) => rows.push([e.t, e.type, cc.id, cc.patient?.name || '', e.text]))); const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); const an = document.createElement('a'); an.href = url; an.download = `nura-health-audit-${new Date().toISOString().slice(0, 10)}.csv`; an.click(); return toast('Audit log exported'); }
      case 'signout': try { localStorage.removeItem('fl_admin'); } catch {} location.href = '/'; return;
      default: if (XACT[a]) return XACT[a](el);
    }
  } catch (e) { toast('Something went wrong: ' + e.message); console.error(e); }
}

document.addEventListener('click', (e) => {
  const t = e.target; let el;
  if (t.matches('input[type=checkbox]')) {
    if (t.dataset.selrow) { t.checked ? S.sel.add(t.dataset.selrow) : S.sel.delete(t.dataset.selrow); return render(); }
    if (t.hasAttribute('data-selall')) { const l = filteredCases(); t.checked ? l.forEach((c) => S.sel.add(c.id)) : S.sel.clear(); return render(); }
  }
  if (t.closest('[data-nosel]')) return;
  const a = t.closest('[data-act]');
  if (a && (a.dataset.act !== 'modal-close' || t === a)) { if (a.tagName === 'BUTTON' || a.tagName === 'A') e.preventDefault(); return act(a.dataset.act, a); }
  if ((el = t.closest('[data-view]'))) return go(el.dataset.view);
  if ((el = t.closest('[data-dtab]'))) { S.drawer.tab = el.dataset.dtab; return renderDrawer(); }
  if ((el = t.closest('[data-pickteam]'))) { S.drawer.team = el.dataset.pickteam; S.drawer.staff = undefined; return renderDrawer(); }
  if ((el = t.closest('[data-prio]'))) { S.drawer.prio = el.dataset.prio; $$('#tr-prio button').forEach((b) => b.classList.toggle('on', b === el)); return; }
  if ((el = t.closest('[data-ticket]'))) { e.preventDefault(); return openTicket(el.dataset.ticket); }
  if ((el = t.closest('[data-ppat]'))) return openPatientD(el.dataset.ppat, true);
  if ((el = t.closest('[data-dpat]'))) return openPatientD(el.dataset.dpat, false);
  if ((el = t.closest('[data-tfs]'))) { S.tf.status = el.dataset.tfs; return render(); }
  if ((el = t.closest('[data-tfa]'))) { S.tf.assign = el.dataset.tfa; return render(); }
  if ((el = t.closest('[data-tsort]'))) { S.tsort = el.dataset.tsort; return render(); }
  if ((el = t.closest('[data-tmode]'))) { S.tmode = el.dataset.tmode; return render(); }
  if ((el = t.closest('[data-tteam]'))) { S.tf = { ...S.tf, team: el.dataset.tteam, status: 'open' }; return go('tickets'); }
  if ((el = t.closest('[data-staff]'))) { S.day = CDAY; return go('appointments'); }
  if ((el = t.closest('[data-day]'))) { S.day = +el.dataset.day; S.apSel = null; S._scrolled = false; return render(); }
  if ((el = t.closest('[data-apf]'))) { S.apFilter = el.dataset.apf; return render(); }
  if ((el = t.closest('[data-af]'))) { S.af = el.dataset.af; return render(); }
  if ((el = t.closest('[data-ap]'))) { S.apSel = el.dataset.ap; if (S.drawer) closeDrawer(); if (S.view !== 'appointments') { const ap = allAppts().find((x) => x.id === S.apSel); if (ap) S.day = ap.day; return go('appointments'); } return render(); }
  if ((el = t.closest('[data-appt]'))) { const ap = allAppts().find((x) => x.id === el.dataset.appt); if (ap) { S.day = ap.day; S.apSel = ap.id; closeDrawer(); go('appointments'); } return; }
  if ((el = t.closest('.ag-col'))) { const rect = el.getBoundingClientRect(); const mins = Math.floor(((e.clientY - rect.top) / PX + DAY_START) / 10) * 10; return mBook({ staffId: el.dataset.col, day: S.day, start: Math.max(DAY_START, Math.min(DAY_END - 10, mins)) }); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.tf) { S.tf[t.dataset.tf] = t.value; return render(); }
  if (t.dataset.staffteam) { try { await api(`/api/staff/${t.dataset.staffteam}`, 'PATCH', { team: t.value }); await loadStaff(); render(); toast(`${staffById(t.dataset.staffteam)?.name} moved to ${T(t.value).short}`); } catch (er) { toast(er.message); } }
});
document.addEventListener('input', (e) => {
  const k = { tq: 'tq', pq: 'pq', aq: 'aq' }[e.target.id]; if (!k) return;
  S[k] = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#' + e.target.id); n.focus(); n.setSelectionRange(pos, pos);
});
// kanban drag to route
document.addEventListener('dragstart', (e) => { const k = e.target.closest?.('[data-kid]'); if (!k) return; S.drag = k.dataset.kid; k.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
document.addEventListener('dragend', () => { $$('.kcard.drag').forEach((x) => x.classList.remove('drag')); $$('.lane.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('dragover', (e) => { const l = e.target.closest?.('[data-lane]'); if (!l || !S.drag) return; e.preventDefault(); $$('.lane.over').forEach((x) => x !== l && x.classList.remove('over')); l.classList.add('over'); });
document.addEventListener('drop', async (e) => {
  const l = e.target.closest?.('[data-lane]'); if (!l || !S.drag) return; e.preventDefault();
  const id = S.drag, team = l.dataset.lane; S.drag = null;
  if (team === '_none') return toast('Requests can be moved between teams, not unassigned');
  const c = S.cases.find((x) => x.id === id); if (teamOf(c) === team) return;
  try { await assign(id, team, 'auto', c.assignment?.priority || 'routine', `Moved on the board by ${S.admin.name}`); await refresh(); toast(`${c.patient?.name} → ${T(team).short}`); } catch (er) { toast(er.message); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('#modal-root').innerHTML) return closeModal(); if (S.drawer) return closeDrawer(); if (S.apSel) { S.apSel = null; return render(); } }
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === '/') { e.preventDefault(); go('tickets'); setTimeout(() => $('#tq')?.focus(), 30); }
  const n = +e.key; if (n >= 1 && n <= VIEWS.length && !e.metaKey && !e.ctrlKey) go(VIEWS[n - 1][0]);
});

function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `${ic('check', 2.6).replace('<svg', '<svg width="16" height="16"')}<span>${esc(msg)}</span>`; $('#toasts').appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3200); }
function toggleTheme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('fl-gp-theme', t); } catch {} render(); }

// ---------------------------------------------------------------- data
async function loadCases() { try { const r = await fetch('/api/cases', { cache: 'no-store' }); if (!r.ok) throw 0; S.cases = (await r.json()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); S.liveErr = false; } catch { S.liveErr = true; } }
async function loadStaff() {
  try { const j = await (await fetch('/api/staff', { cache: 'no-store' })).json(); S.teams = j.teams; S.staff = j.staff; S.loads = j.loads || {}; }
  catch { if (!S.staff.length) { S.teams = FALLBACK_TEAMS; S.staff = FALLBACK_STAFF; } }
}
async function loadAppts() {
  try {
    S.realPatients = await (await fetch('/api/patients', { cache: 'no-store' })).json();
    const lists = await Promise.all(S.realPatients.map((p) => fetch(`/api/patients/${encodeURIComponent(p.id)}/appointments`, { cache: 'no-store' }).then((r) => r.json()).then((j) => (j.items || []).filter((a) => a.kind === 'booked').map((a) => ({ ...a, patientId: p.id }))).catch(() => [])));
    S.realAppts = lists.flat();
  } catch { S.realPatients = []; S.realAppts = []; }
}
async function refresh() { await Promise.all([loadCases(), loadStaff()]); render(); }
let tickN = 0;
async function poll() {
  await Promise.all([loadCases(), loadStaff(), ++tickN % 3 === 0 ? loadAppts() : null]);
  const sig = JSON.stringify([S.cases, S.staff, S.loads, S.realAppts, S.liveErr]);
  if (sig === S._sig) return; // nothing changed: no redraw, no flash
  S._sig = sig;
  const keepScroll = $('#content').scrollTop; $('#content').classList.add('no-anim');
  const busy = $('#modal-root').innerHTML || S.drag || document.activeElement?.matches?.('input,select,textarea') || $('#tr-note');
  if (!busy) { render(); $('#content').scrollTop = keepScroll; } else renderNav();
}
const FALLBACK_TEAMS = { duty_gp: { label: 'Duty GP', short: 'Duty GP', icon: '🚨', desc: 'Same-day urgent problems', sla: 'Within 2 hours' }, gp: { label: 'GP team', short: 'GP', icon: '🩺', desc: 'New or complex problems', sla: 'Within 2 working days' }, nurse: { label: 'Practice nurse', short: 'Nurse', icon: '💉', desc: 'Nursing tasks', sla: 'Within 1 week' }, pharmacist: { label: 'Clinical pharmacist', short: 'Pharmacist', icon: '💊', desc: 'Medication questions', sla: 'Within 2 working days' }, physio: { label: 'First contact physio', short: 'Physio', icon: '🦴', desc: 'MSK', sla: 'Within 1 week' }, mental_health: { label: 'Mental health practitioner', short: 'Mental health', icon: '🧠', desc: 'Mood, anxiety', sla: 'Within 1 week' }, skin: { label: 'Skin clinic', short: 'Skin clinic', icon: '🧴', desc: 'Skin', sla: 'Within 2 weeks' }, social: { label: 'Social prescriber', short: 'Social', icon: '🤝', desc: 'Wellbeing', sla: 'Within 2 weeks' }, reception: { label: 'Care navigation', short: 'Reception', icon: '📋', desc: 'Admin', sla: 'Within 1 working day' }, urgent_care: { label: 'Urgent care (A&E / 999)', short: 'A&E', icon: '🏥', desc: 'Emergency', sla: 'Immediately' } };
const FALLBACK_STAFF = [['st_khan', 'Dr Amara Khan', 'GP partner', 'gp'], ['st_okafor', 'Dr James Okafor', 'Duty GP', 'duty_gp'], ['st_rossi', 'Dr Sofia Rossi', 'GP, dermatology', 'skin'], ['st_patel_gp', 'Dr Ravi Patel', 'Salaried GP', 'gp'], ['st_mensah', 'Grace Mensah', 'Practice nurse', 'nurse'], ['st_hughes', 'Tom Hughes', 'Advanced nurse practitioner', 'duty_gp'], ['st_rahman', 'Aisha Rahman', 'Clinical pharmacist', 'pharmacist'], ['st_carter', 'Ben Carter', 'First contact physiotherapist', 'physio'], ['st_price', 'Hannah Price', 'Mental health practitioner', 'mental_health'], ['st_ali', 'Omar Ali', 'Social prescribing link worker', 'social'], ['st_evans', 'Chloe Evans', 'Care navigator', 'reception']].map(([id, name, role, team]) => ({ id, name, role, team, active: true }));

(async function boot() {
  try {
    try { const a = JSON.parse(localStorage.getItem('fl_admin') || 'null'); if (a?.name) S.admin = { name: a.name, role: a.role || 'Operations' }; } catch {}
    $('#me-name').textContent = S.admin.name; $('#me-title').textContent = S.admin.role; $('#me-av').textContent = initials(S.admin.name);
    S.panel = await (await fetch('/demo/panel.json', { cache: 'no-store' })).json();
    S.panel.patients.forEach((p) => S.P.set(p.id, p));
    S.day = CDAY;
    await Promise.all([loadCases(), loadStaff(), loadAppts()]);
    S.demoAppts = buildDemoAppts();
    try { window.NA = { S, $, $$, esc, ic, I, api, toast, modal, closeModal, avI, avP, T, ago, render, renderNav, go, refresh, loadStaff, hhmm, fmtDay, CDAY, TODAY, allAppts, apptsOn, patientOf, activeStaff, staffById, COLS, openCases, urg, slaOf, teamOf, initials, hue, TEAM_C, L, persist, dayDate, sameDay, EXT, XACT, VIEWS, URG, STATUS, DAY_START, DAY_END, freeSlot, openTicket, openPatientD }; await import('/js/admin-extras.js'); } catch (e) { console.error('admin-extras failed', e); }
    const hv = location.hash.slice(1); if (VIEWS.some((v) => v[0] === hv)) S.view = hv;
    render();
    const tk = /^#ticket=(.+)$/.exec(location.hash); if (tk) openTicket(decodeURIComponent(tk[1]));
    setInterval(poll, 6000);
    setInterval(renderNav, 30000);
  } catch (err) { $('#content').innerHTML = `<div class="card empty">Could not load the dashboard: ${esc(err.message)}</div>`; console.error(err); }
})();
$('#theme').onclick = toggleTheme;
$('#signout').onclick = () => act('signout', $('#signout'));
$('#refresh').onclick = async () => { await Promise.all([loadCases(), loadStaff(), loadAppts()]); render(); toast('Refreshed'); };
