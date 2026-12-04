// Nura Health Practice Operations: extra admin pages (staff & roles, inbox, messages, tasks, waiting list, reports, settings).
// Loaded by admin-centre.js after the core views. Staff/roles use the live /api/staff; the rest is demo data kept in this browser (localStorage).
const NA = window.NA;
const { S, $, $$, esc, ic, I, api, toast, modal, closeModal, avI, T, ago, render, go, loadStaff, hhmm, fmtDay, CDAY, EXT, XACT, VIEWS } = NA;

// ---------------------------------------------------------------- icons
Object.assign(I, {
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  tasks: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  report: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M19 8v6M16 11h6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  send: '<path d="m21 3-9.5 18-2.5-8-8-2.5z"/><path d="m21 3-12 10"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  door: '<path d="M5 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17M3 21h18"/><circle cx="13" cy="12" r=".8"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
});

// ---------------------------------------------------------------- store (demo data, this browser only)
const KEY = 'nura-admin-x-v2';
const uid = (p) => p + Math.random().toString(36).slice(2, 8);
const iso = (minsAgo) => new Date(Date.now() - minsAgo * 60000).toISOString();
const dayISO = (d) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
const fdt = (i) => new Date(i).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fd = (i) => new Date(i).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const pats = () => S.panel?.patients || [];
const pat = (id) => pats().find((p) => p.id === id);
const first = (n) => String(n || '').replace(/^(Dr|Mr|Mrs|Ms)\.?\s+/i, '').split(' ')[0];
const sname = (id) => NA.S.staff.find((s) => s.id === id)?.name || '—';

const PERMS = [['records_view', 'View patient records'], ['records_edit', 'Edit records and notes'], ['prescribe', 'Prescribe and refer'], ['book', 'Book and manage appointments'], ['rota', 'Manage rota and rooms'], ['inbox', 'Use the practice inbox'], ['messages', 'Send emails and SMS'], ['staff', 'Manage staff and roles'], ['reports', 'View reports and exports'], ['settings', 'Change practice settings'], ['audit', 'View audit and access logs']];
const ALL = PERMS.map((p) => p[0]);
const ROLES0 = {
  admin: { label: 'Practice administrator', desc: 'Full control of the system', color: '#6d6afe', perms: ALL },
  manager: { label: 'Practice manager', desc: 'Runs the practice day to day', color: '#0f9b8e', perms: ['records_view', 'book', 'rota', 'inbox', 'messages', 'staff', 'reports', 'settings', 'audit'] },
  gp: { label: 'GP', desc: 'Doctors: full clinical access', color: '#3b82f6', perms: ['records_view', 'records_edit', 'prescribe', 'book', 'inbox', 'messages', 'reports'] },
  nurse: { label: 'Nurse / ANP', desc: 'Nursing and advanced practice', color: '#e2418b', perms: ['records_view', 'records_edit', 'prescribe', 'book', 'inbox', 'messages'] },
  pharmacist: { label: 'Clinical pharmacist', desc: 'Medication reviews and prescribing', color: '#8b5cf6', perms: ['records_view', 'records_edit', 'prescribe', 'inbox', 'messages'] },
  allied: { label: 'Allied health', desc: 'Physio, mental health, social prescribing', color: '#f59e0b', perms: ['records_view', 'records_edit', 'book', 'inbox'] },
  reception: { label: 'Care navigator / reception', desc: 'Front desk and booking', color: '#f97316', perms: ['book', 'inbox', 'messages', 'records_view'] },
  readonly: { label: 'Read-only / auditor', desc: 'Can look but not change anything', color: '#64748b', perms: ['records_view', 'reports', 'audit'] },
};
const TEAM_ROLE = { gp: 'gp', duty_gp: 'gp', skin: 'gp', nurse: 'nurse', pharmacist: 'pharmacist', physio: 'allied', mental_health: 'allied', social: 'allied', reception: 'reception' };
const roleOf = (s) => s.roleKey || (/practice manager/i.test(s.role) ? 'manager' : /nurse practitioner/i.test(s.role) ? 'nurse' : TEAM_ROLE[s.team] || 'allied');

const TPL0 = [
  { id: 't1', name: 'Appointment reminder', ch: 'sms', subject: '', body: 'Hi {first_name}, a reminder of your appointment at {practice} on {date} at {time} with {clinician}. Reply C to cancel.' },
  { id: 't2', name: 'Appointment confirmed', ch: 'email', subject: 'Your appointment is confirmed', body: 'Dear {first_name},\n\nYour appointment with {clinician} is confirmed for {date} at {time}.\n\nIf you cannot attend, please let us know as early as you can so we can offer the slot to someone else.' },
  { id: 't3', name: 'Test results: normal', ch: 'email', subject: 'Your test results', body: 'Dear {first_name},\n\nYour recent test results have come back and are within the normal range. No further action is needed.\n\nIf you have any questions, just reply to this message.' },
  { id: 't4', name: 'Repeat prescription ready', ch: 'sms', subject: '', body: 'Hi {first_name}, your repeat prescription has been approved and sent to your nominated pharmacy. - {practice}' },
  { id: 't5', name: 'Missed appointment', ch: 'sms', subject: '', body: 'Hi {first_name}, we missed you at your appointment today. Please call us or reply to rebook. - {practice}' },
  { id: 't6', name: 'Flu clinic invitation', ch: 'email', subject: 'Book your flu vaccination', body: 'Dear {first_name},\n\nYou are eligible for a free flu vaccination. Clinics run at {practice} throughout the autumn. You can book a slot online or by replying to this email.' },
  { id: 't7', name: 'Callback arranged', ch: 'sms', subject: '', body: 'Hi {first_name}, {clinician} will call you today between 12 and 2pm. Please keep your phone nearby. - {practice}' },
  { id: 't8', name: 'Sick note ready', ch: 'email', subject: 'Your fit note is ready', body: 'Dear {first_name},\n\nYour fit note has been issued and is attached. Please contact us if anything needs changing.' },
];
const SETTINGS0 = {
  name: 'Nura Health Clinic', ods: 'F84999', phone: '020 7946 0321', email: 'hello@nurahealth.example', address: '12 Mare Street, Hackney, London E8 3QE',
  hours: [['Monday', '08:00', '18:30', false], ['Tuesday', '08:00', '18:30', false], ['Wednesday', '08:00', '18:30', false], ['Thursday', '08:00', '18:30', false], ['Friday', '08:00', '18:30', false], ['Saturday', '09:00', '13:00', false], ['Sunday', '', '', true]],
  types: [{ id: 'ty1', name: 'Routine', mins: 10, online: true }, { id: 'ty2', name: 'Long appointment', mins: 20, online: true }, { id: 'ty3', name: 'Chronic disease review', mins: 20, online: false }, { id: 'ty4', name: 'Antenatal', mins: 20, online: false }, { id: 'ty5', name: 'Urgent / same day', mins: 10, online: false }, { id: 'ty6', name: 'Telephone', mins: 10, online: true }, { id: 'ty7', name: 'Video', mins: 15, online: true }],
  rules: { autoRoute: false, urgentDuty: true, smsOnRoute: true, oohMsg: true, consentBanner: true },
  remind: { sms24: true, sms2: false, email48: true, dnaFollow: true },
  sig: 'Kind regards,\nThe team at Nura Health Clinic', footer: 'Please do not include confidential information in replies to this email. In an emergency call 999.', accent: '#1d6b57',
};

function seed() {
  const P = pats(), st = S.staff, sid = (i) => st[i % Math.max(1, st.length)]?.id;
  const pick = (i) => P[i % Math.max(1, P.length)] || { id: '', name: 'Patient' };
  const msgs = [
    ['Repeat prescription for ramipril', 'Hi, could I please get my repeat prescription for ramipril sent to Boots on the High Street? I have about three days left.', 'sms'],
    ['Fit note for last week', 'I was off sick last week with a chest infection. Can I get a fit note for my employer please?', 'email'],
    ['Question about blood test results', 'I had bloods taken on Tuesday and the app says the results are in. Is everything okay? Do I need to do anything?', 'app'],
    ['Need to move my appointment', 'I can no longer make Thursday at 10:20. Is there anything later in the day or on Friday?', 'sms'],
    ['Referral status', 'My GP referred me to cardiology about 5 weeks ago and I have not heard anything. Could you check where it is?', 'email'],
    ['Side effects from new tablets', 'Since starting the new tablets I have felt dizzy in the mornings. Should I keep taking them?', 'app'],
    ['Letter for my insurer', 'My insurer has asked for a letter confirming my diagnosis. How do I request that and what does it cost?', 'email'],
    ['Change of address', 'We have moved house and I wanted to update my address and phone number on the record.', 'app'],
    ['Child has a rash', 'My daughter has had a rash on her arms for two days, no fever. Could someone look at photos if I send them?', 'app'],
    ['Thank you', 'Just wanted to say thank you to Dr Khan and the team for the support last month. It made a real difference.', 'email'],
    ['Cannot log in to the app', 'The app keeps saying my details are wrong. Can you reset my password please?', 'sms'],
    ['Interpreter for appointment', 'Could you arrange a Bengali interpreter for my mother for her appointment next week?', 'email'],
    ['Physio follow-up', 'Do I need another referral for physio or can I book directly with Ben Carter? My knee is still sore.', 'app'],
    ['Flu jab', 'Can I book my flu vaccination at the same time as my diabetes review?', 'sms'],
  ];
  const threads = msgs.map((m, i) => {
    const p = pick(i * 3 + 1), mins = 20 + i * 47 + (i % 3) * 13;
    const t = { id: 'th' + i, pid: p.id, name: p.name, subject: m[0], ch: m[2], status: i > 10 ? 'done' : 'open', assignee: i % 4 === 0 ? sid(4) : i % 5 === 1 ? sid(10) : '', unread: i < 6, msgs: [{ from: 'patient', text: m[1], at: iso(mins) }] };
    if (i === 3) t.msgs.push({ from: 'practice', text: 'Hi, I can offer Friday at 11:40. Shall I book that for you?', at: iso(mins - 25), by: 'Chloe Evans' }, { from: 'patient', text: 'Friday at 11:40 is perfect, thank you.', at: iso(mins - 40) });
    if (i > 10) t.msgs.push({ from: 'practice', text: 'Thanks for getting in touch. This has been dealt with. Let us know if you need anything else.', at: iso(mins - 120), by: 'Chloe Evans' });
    return t;
  });
  const tasks = [
    ['Call back about chest pain follow-up', 1, 'urgent', 0, 'todo'], ['Review abnormal ferritin result', 4, 'urgent', -2, 'todo'], ['Chase cardiology referral', 8, 'soon', -1, 'todo'], ['Book interpreter, Bengali', 11, 'soon', 2, 'todo'],
    ['Update address after house move', 7, 'routine', 3, 'doing'], ['Prepare flu clinic rota', -1, 'soon', 2, 'doing'], ['Send insurer letter template', 6, 'routine', 5, 'doing'], ['Reset app password', 10, 'routine', -1, 'done'],
    ['Reconcile December rota', -1, 'soon', 4, 'todo'], ['Order spirometer filters', -1, 'routine', 6, 'todo'], ['Sign off fit notes', 3, 'routine', 0, 'done'], ['Audit repeat prescribing', -1, 'routine', 7, 'doing'],
  ].map((t, i) => ({ id: 'tk' + i, title: t[0], pid: t[1] >= 0 ? pick(t[1]).id : '', owner: sid(i === 0 || i === 1 ? 0 : i + 3), prio: t[2], due: dayISO(t[3] - (i === 7 ? 3 : 0)), status: t[4], note: '' }));
  const wait = [['Knee pain, wants physio', 'st_carter', 'routine', 19], ['Low mood, prefers a female clinician', 'st_price', 'soon', 12], ['Mole check', 'st_rossi', 'routine', 26], ['Asthma review', 'st_mensah', 'routine', 9], ['Back pain, getting worse', '', 'soon', 5], ['Contraception review', 'st_khan', 'routine', 14], ['Blood pressure follow-up', 'st_patel_gp', 'soon', 3]]
    .map((w, i) => ({ id: 'w' + i, pid: pick(i * 5 + 2).id, reason: w[0], pref: w[1], urg: w[2], since: iso(w[3] * 1440), contact: i % 3 === 0 ? 'email' : 'sms', status: 'waiting' }));
  const slots = [['st_khan', 14 * 60 + 30, 10, 'Cancelled by patient'], ['st_patel_gp', 15 * 60 + 10, 10, 'Cancelled by patient'], ['st_mensah', 11 * 60 + 20, 20, 'Did not attend'], ['st_carter', 16 * 60, 20, 'Cancelled by clinic']].map((s, i) => ({ id: 'sl' + i, sid: s[0], start: s[1], len: s[2], why: s[3], status: 'open', to: '' }));
  const leave = [['st_khan', 3, 5, 'Annual leave', 'approved'], ['st_okafor', 9, 9, 'Study day', 'pending'], ['st_mensah', 1, 2, 'Sickness', 'approved'], ['st_rossi', 14, 21, 'Annual leave', 'pending'], ['st_hughes', 6, 6, 'Training', 'approved']].map((l, i) => ({ id: 'lv' + i, sid: l[0], from: dayISO(l[1]), to: dayISO(l[2]), type: l[3], status: l[4], note: '' }));
  const swaps = [['st_patel_gp', 'st_khan', 4, 'Morning surgery', 'pending'], ['st_hughes', 'st_okafor', 7, 'Duty GP', 'pending'], ['st_mensah', 'st_evans', 2, 'Nurse clinic', 'approved']].map((w, i) => ({ id: 'sw' + i, from: w[0], to: w[1], date: dayISO(w[2]), shift: w[3], status: w[4] }));
  const rooms = [{ id: 'r1', name: 'Consulting room 1', kind: 'Consulting' }, { id: 'r2', name: 'Consulting room 2', kind: 'Consulting' }, { id: 'r3', name: 'Consulting room 3', kind: 'Consulting' }, { id: 'r4', name: 'Treatment room', kind: 'Nursing' }, { id: 'r5', name: 'Phlebotomy', kind: 'Nursing' }, { id: 'r6', name: 'Minor surgery suite', kind: 'Procedures' }];
  const rb = [['r1', 'st_khan', 8 * 60 + 30, 240, 'Morning surgery'], ['r2', 'st_okafor', 8 * 60, 270, 'Duty clinic'], ['r3', 'st_patel_gp', 9 * 60, 210, 'Surgery'], ['r4', 'st_mensah', 8 * 60 + 40, 180, 'Nurse clinic'], ['r5', 'st_mensah', 13 * 60, 90, 'Bloods'], ['r6', 'st_rossi', 14 * 60, 120, 'Skin lesion clinic'], ['r1', 'st_khan', 14 * 60, 180, 'Afternoon surgery']].map((b, i) => ({ id: 'rb' + i, room: b[0], sid: b[1], start: b[2], len: b[3], label: b[4] }));
  const equip = [{ id: 'e1', name: 'ECG machine', state: 'ok' }, { id: 'e2', name: 'Spirometer', state: 'ok' }, { id: 'e3', name: 'Dermatoscope', state: 'inuse' }, { id: 'e4', name: 'Autoclave', state: 'service' }, { id: 'e5', name: 'Mobile BP monitors (x4)', state: 'ok' }];
  const sars = [['Subject access', 3, 'inprogress'], ['Rectification', 10, 'new'], ['Subject access', 27, 'ready'], ['Erasure query', 1, 'new']].map((s, i) => ({ id: 'SAR-' + (2041 + i), pid: pick(i * 7 + 4).id, type: s[0], received: iso(s[1] * 1440), status: s[2], owner: sid(i === 0 ? 8 : 4) }));
  const names = [['st_khan', 'GP'], ['st_okafor', 'GP'], ['st_mensah', 'Nurse'], ['st_evans', 'Reception'], ['st_rahman', 'Pharmacist'], ['st_hughes', 'ANP']];
  const acts = ['Viewed record', 'Viewed record', 'Viewed record', 'Edited record', 'Printed summary', 'Exported results', 'Viewed record'];
  const alog = Array.from({ length: 26 }, (_, i) => { const n = names[i % names.length], p = pick(i * 2 + 3); return { id: 'al' + i, at: iso(12 + i * 71), who: sname(n[0]), role: n[1], target: p.name, pid: p.id, action: acts[i % acts.length], reason: n[1] === 'Reception' ? 'Booking' : 'Clinical care', flag: '' }; });
  alog[7].flag = 'Out of hours (02:14)'; alog[7].at = new Date(new Date().setHours(2, 14, 0, 0) - 86400000).toISOString(); alog[15].flag = 'Not on usual clinician list'; alog[15].reason = 'No reason given';
  const sent = [{ id: 's0', at: iso(55), type: 'single', ch: 'sms', to: pick(2).name, subject: 'Appointment reminder', body: TPL0[0].body, status: 'Delivered' }, { id: 's1', at: iso(200), type: 'bulk', ch: 'email', to: 'Flu clinic: over 65s (112 patients)', count: 112, opened: 61, subject: 'Book your flu vaccination', body: TPL0[5].body, status: 'Delivered' }, { id: 's2', at: iso(480), type: 'system', ch: 'email', to: 'new.starter@example.com', subject: 'You are invited to join Nura Health Clinic', body: 'Staff invitation', status: 'Delivered' }];
  return { v: 2, threads, tasks, wait, slots, leave, swaps, rooms, rb, equip, sars, alog, sent, tpls: TPL0, roles: JSON.parse(JSON.stringify(ROLES0)), settings: JSON.parse(JSON.stringify(SETTINGS0)), dna: {}, seen: {}, notifSeen: 0 };
}
let X; try { X = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
if (!X || X.v !== 2) X = seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(X)); } catch {} };
const logAdmin = (action, target, pid = '') => { X.alog.unshift({ id: uid('al'), at: new Date().toISOString(), who: S.admin.name, role: 'Admin', target, pid, action, reason: 'Administration', flag: '' }); X.alog.length = Math.min(X.alog.length, 300); save(); };
const logSent = (e) => { X.sent.unshift({ id: uid('s'), at: new Date().toISOString(), status: 'Delivered', type: 'single', ...e }); save(); };

// ---------------------------------------------------------------- tiny UI helpers
const U = { st: 'people', sq: '', srole: 'all', sstat: 'all', it: null, if: 'all', iq: '', mt: 'compose', c: { ch: 'email', pid: '', tpl: '', subject: '', body: '' }, b: { ch: 'sms', age0: '', age1: '', sex: 'all', area: 'all', gp: 'all', ltc: false, tpl: '', subject: '', body: '' }, tf: 'all', wt: 'wait', rt: 'builder', rb: { ds: 'appts', by: 'clinician' }, al: 'all', alq: '', sf: 'all', roomDay: 0, tfo: 'all' };
const seg = (items, cur, act) => `<div class="seg">${items.map(([k, l, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-k="${k}">${l}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
const kp = (arr) => `<div class="x-kpis">${arr.map(([l, v, c]) => `<div class="card x-kpi"><span>${l}</span><b ${c ? `style="color:${c}"` : ''}>${v}</b></div>`).join('')}</div>`;
const opts = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`).join('');
const staffOptions = (sel, blank) => opts([...(blank != null ? [['', blank]] : []), ...S.staff.filter((s) => s.status !== 'invited').map((s) => [s.id, s.name])], sel);
const patOptions = (sel) => opts([['', 'Choose a patient…'], ...pats().map((p) => [p.id, `${p.name} · ${p.age}${p.sex}`])], sel);
const chip = (t, c = '', st = '') => `<span class="chip ${c}" ${st ? `style="${st}"` : ''}>${t}</span>`;
const btn = (label, act, data = '', cls = '', icon = '') => `<button class="btn btn-sm ${cls}" data-act="${act}" ${data}>${icon ? ic(icon) : ''}${label}</button>`;
const ibtn = (icon, act, data, title, cls = '') => `<button class="x-ib ${cls}" data-act="${act}" ${data} title="${title}">${ic(icon)}</button>`;
const bar = (pct, color = 'var(--accent)') => `<span class="x-bar"><i style="width:${Math.max(2, Math.min(100, pct))}%;background:${color}"></i></span>`;
const empty = (t, sub = '') => `<div class="card x-empty"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
const csv = (name, rows) => { const t = rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const sample = () => pat(U.c.pid) || pats()[0] || { name: 'Alex Morgan', phone: '07700 900123' };
const merge = (t, p) => String(t || '').replace(/\{first_name\}/g, first(p?.name) || 'there').replace(/\{name\}/g, p?.name || 'there').replace(/\{clinician\}/g, p?.usualGp || 'Dr Amara Khan').replace(/\{date\}/g, new Date(Date.now() + 864e5).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })).replace(/\{time\}/g, '10:20').replace(/\{practice\}/g, X.settings.name);
const MERGE = ['{first_name}', '{name}', '{clinician}', '{date}', '{time}', '{practice}'];
const mergeChips = (target) => `<div class="x-merge">${MERGE.map((m) => `<button type="button" data-act="x-merge" data-t="${target}" data-m="${m}">${m}</button>`).join('')}</div>`;
const roleChip = (s) => { const r = X.roles[roleOf(s)] || { label: roleOf(s), color: '#64748b' }; return chip(esc(r.label), '', `color:${r.color};background:color-mix(in srgb, ${r.color} 13%, transparent)`); };
const statusOf = (s) => s.status || (s.active === false ? 'away' : 'active');
const STCHIP = { active: ['Active', 'green'], invited: ['Invite pending', 'amber'], suspended: ['Suspended', 'red'], away: ['Away', ''] };
const lastActive = (s) => { if (statusOf(s) === 'invited') return 'never'; if (s.lastActive) return ago(s.lastActive); let h = 0; for (const c of s.id) h = (h * 31 + c.charCodeAt(0)) % 997; return ago(iso(5 + (h % 600))); };
const emailOf = (s) => s.email || `${String(s.name).replace(/^Dr\.?\s*/i, '').toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter(Boolean).join('.')}@nurahealth-clinic.example`;

// ================================================================ STAFF & ROLES
function vStaffRoles() {
  const tabs = seg([['people', 'People', S.staff.length], ['roles', 'Roles and permissions'], ['leave', 'Leave and swaps', X.leave.filter((l) => l.status === 'pending').length + X.swaps.filter((l) => l.status === 'pending').length || null], ['rooms', 'Rooms and equipment']], U.st, 'x-st-tab');
  return `<div class="toolbar">${tabs}<span class="spacer"></span>${U.st === 'people' ? btn('Invite staff', 'x-invite', '', 'btn-accent', 'userplus') : U.st === 'leave' ? btn('Add leave', 'x-leave-add', '', 'btn-accent', 'plus') : ''}</div>` + ({ people: stPeople, roles: stRoles, leave: stLeave, rooms: stRooms })[U.st]();
}
function stPeople() {
  const q = U.sq.toLowerCase();
  const list = S.staff.filter((s) => (U.srole === 'all' || roleOf(s) === U.srole) && (U.sstat === 'all' || statusOf(s) === U.sstat) && (!q || [s.name, s.role, emailOf(s)].join(' ').toLowerCase().includes(q)));
  const c = (k) => S.staff.filter((s) => statusOf(s) === k).length;
  return kp([['Total staff', S.staff.length], ['Active', c('active'), 'var(--green)'], ['Invites pending', c('invited'), 'var(--amber)'], ['Away or suspended', c('away') + c('suspended'), 'var(--dim)']]) +
    `<div class="toolbar"><input class="inp" id="sq" data-xi="sq" placeholder="Search name, role or email…" value="${esc(U.sq)}" style="max-width:300px"/><select class="inp x-sel" data-xc="srole"><option value="all">All roles</option>${opts(Object.entries(X.roles).map(([k, r]) => [k, r.label]), U.srole)}</select><select class="inp x-sel" data-xc="sstat">${opts([['all', 'All statuses'], ['active', 'Active'], ['invited', 'Invite pending'], ['away', 'Away'], ['suspended', 'Suspended']], U.sstat)}</select><span class="spacer"></span><span class="muted" style="font-weight:700;font-size:12.5px">${list.length} people</span></div>
    <div class="card" style="padding:0;overflow:auto"><table class="ptable x-table"><thead><tr><th>Person</th><th>Access role</th><th>Team</th><th>Status</th><th>Last active</th><th style="text-align:right">Actions</th></tr></thead><tbody>${list.map((s) => {
      const st = statusOf(s), sc = STCHIP[st] || STCHIP.active;
      return `<tr><td><div class="x-who">${avI(s.name, 36, 12)}<div><b>${esc(s.name)}</b><span>${esc(s.role)} · ${esc(emailOf(s))}</span></div></div></td>
      <td><select class="inp x-sel" data-xc="staff-role" data-i="${s.id}" ${st === 'invited' ? '' : ''}>${opts(Object.entries(X.roles).map(([k, r]) => [k, r.label]), roleOf(s))}</select></td>
      <td>${s.team && S.teams[s.team] ? esc(S.teams[s.team].icon + ' ' + S.teams[s.team].short) : '—'}</td>
      <td>${chip(sc[0], sc[1])}</td><td class="muted" style="font-size:12.5px">${lastActive(s)}</td>
      <td style="text-align:right;white-space:nowrap">${ibtn('edit', 'x-staff-edit', `data-i="${s.id}"`, 'Edit details')}${st === 'invited' ? ibtn('mail', 'x-invite-resend', `data-i="${s.id}"`, 'Resend invite') + ibtn('copy', 'x-invite-copy', `data-i="${s.id}"`, 'Copy invite link') + ibtn('check', 'x-invite-accept', `data-i="${s.id}"`, 'Simulate: they accept the invite') + ibtn('trash', 'x-staff-remove', `data-i="${s.id}"`, 'Cancel invite', 'danger') : st === 'suspended' ? btn('Reactivate', 'x-staff-reactivate', `data-i="${s.id}"`) : ibtn('key', 'x-staff-suspend', `data-i="${s.id}"`, 'Suspend sign-in', 'danger')}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}
function stRoles() {
  const roles = Object.entries(X.roles);
  const count = (k) => S.staff.filter((s) => roleOf(s) === k).length;
  return `<div class="x-rolecards">${roles.map(([k, r]) => `<div class="card x-rc"><i style="background:${r.color}"></i><b>${esc(r.label)}</b><span>${esc(r.desc)}</span><em>${count(k)} ${count(k) === 1 ? 'person' : 'people'} · ${r.perms.length} of ${PERMS.length} permissions</em></div>`).join('')}</div>
  <div class="card" style="padding:0;overflow:auto;margin-top:16px"><div class="card-h" style="padding:16px 18px 0"><h3>Permission matrix</h3><span class="sub">tick what each role is allowed to do</span><span class="spacer" style="flex:1"></span>${btn('New custom role', 'x-role-add', '', '', 'plus')}${btn('Reset to defaults', 'x-roles-reset')}</div>
  <table class="ptable x-matrix"><thead><tr><th>Permission</th>${roles.map(([k, r]) => `<th><span class="x-rh" style="--c:${r.color}">${esc(r.label)}</span></th>`).join('')}</tr></thead><tbody>${PERMS.map(([pk, pl]) => `<tr><td><b>${pl}</b></td>${roles.map(([k, r]) => `<td><input type="checkbox" class="x-chk" data-xc="perm" data-r="${k}" data-p="${pk}" ${r.perms.includes(pk) ? 'checked' : ''} ${k === 'admin' ? 'disabled' : ''}/></td>`).join('')}</tr>`).join('')}</tbody></table>
  <div class="muted" style="font-size:12px;padding:12px 18px">Practice administrator always keeps full access. In this demo, permissions are saved in your browser and do not yet restrict the screens.</div></div>`;
}
function stLeave() {
  const wk = X.leave.filter((l) => l.status === 'approved' && l.from <= dayISO(7) && l.to >= dayISO(0));
  const st = (s) => ({ pending: ['Pending', 'amber'], approved: ['Approved', 'green'], declined: ['Declined', 'red'] })[s];
  return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Out in the next 7 days</h3><span class="sub">approved leave only</span></div>${wk.length ? `<div class="x-chiprow">${wk.map((l) => `<span class="x-pill">${avI(sname(l.sid), 22, 8)} <b>${esc(sname(l.sid))}</b> ${fd(l.from).slice(0, -5)}${l.to !== l.from ? ' to ' + fd(l.to).slice(0, -5) : ''} · ${esc(l.type)}</span>`).join('')}</div>` : '<span class="muted">Nobody is booked off.</span>'}</div>
  <div class="x-two"><div class="card" style="padding:0;overflow:auto"><div class="card-h" style="padding:16px 18px 0"><h3>Leave requests</h3></div><table class="ptable"><thead><tr><th>Person</th><th>Dates</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${X.leave.map((l) => `<tr><td><b>${esc(sname(l.sid))}</b></td><td>${fd(l.from).slice(0, -5)}${l.to !== l.from ? ' to ' + fd(l.to).slice(0, -5) : ''}</td><td>${esc(l.type)}</td><td>${chip(st(l.status)[0], st(l.status)[1])}</td><td style="text-align:right;white-space:nowrap">${l.status === 'pending' ? btn('Approve', 'x-leave-set', `data-i="${l.id}" data-v="approved"`, 'btn-accent') + ' ' + btn('Decline', 'x-leave-set', `data-i="${l.id}" data-v="declined"`) : ibtn('trash', 'x-leave-del', `data-i="${l.id}"`, 'Remove', 'danger')}</td></tr>`).join('')}</tbody></table></div>
  <div class="card" style="padding:0;overflow:auto"><div class="card-h" style="padding:16px 18px 0"><h3>Shift swaps</h3></div><table class="ptable"><thead><tr><th>From</th><th>To</th><th>When</th><th>Status</th><th></th></tr></thead><tbody>${X.swaps.map((w) => `<tr><td><b>${esc(sname(w.from))}</b></td><td>${esc(sname(w.to))}</td><td>${fd(w.date).slice(0, -5)} · ${esc(w.shift)}</td><td>${chip(st(w.status)[0], st(w.status)[1])}</td><td style="text-align:right;white-space:nowrap">${w.status === 'pending' ? btn('Approve', 'x-swap-set', `data-i="${w.id}" data-v="approved"`, 'btn-accent') + ' ' + btn('Decline', 'x-swap-set', `data-i="${w.id}" data-v="declined"`) : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function stRooms() {
  const H0 = 8, H1 = 18, W = (H1 - H0) * 60;
  const clash = (room, start, len, ignore) => X.rb.some((b) => b.room === room && b.id !== ignore && start < b.start + b.len && start + len > b.start);
  stRooms.clash = clash;
  const es = { ok: ['Available', 'green'], inuse: ['In use', 'blue'], service: ['Needs service', 'red'] };
  return `<div class="card" style="padding:16px 18px"><div class="card-h"><h3>Room bookings, today</h3><span class="sub">click an empty hour to book a room</span></div><div class="x-rooms"><div class="x-rhead"><span></span>${Array.from({ length: H1 - H0 }, (_, i) => `<span>${String(H0 + i).padStart(2, '0')}:00</span>`).join('')}</div>
  ${X.rooms.map((r) => `<div class="x-room"><b>${esc(r.name)}<small>${r.kind}</small></b><div class="x-track">${Array.from({ length: H1 - H0 }, (_, i) => `<button class="x-cell" data-act="x-room-book" data-i="${r.id}" data-h="${H0 + i}" title="Book ${String(H0 + i).padStart(2, '0')}:00"></button>`).join('')}${X.rb.filter((b) => b.room === r.id).map((b) => `<div class="x-block" data-act="x-room-edit" data-i="${b.id}" style="left:${((b.start - H0 * 60) / W) * 100}%;width:${(b.len / W) * 100}%" title="${esc(sname(b.sid))} · ${hhmm(b.start)} to ${hhmm(b.start + b.len)}"><b>${esc(sname(b.sid).replace(/^Dr /, ''))}</b><span>${esc(b.label)}</span></div>`).join('')}</div></div>`).join('')}</div></div>
  <div class="card" style="margin-top:16px"><div class="card-h"><h3>Equipment</h3><span class="sub">click a status to change it</span></div><div class="x-chiprow">${X.equip.map((e) => `<button class="x-eq" data-act="x-equip" data-i="${e.id}"><b>${esc(e.name)}</b>${chip(es[e.state][0], es[e.state][1])}</button>`).join('')}</div></div>`;
}

// ---- staff actions
const sById = (id) => S.staff.find((s) => s.id === id);
const inviteLink = (s) => `${location.origin}/join?invite=${btoa(s.id).replace(/=/g, '')}`;
const teamSelect = (sel) => `<select class="inp" name="team">${Object.entries(S.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${t.icon} ${esc(t.label)}</option>`).join('')}</select>`;
const roleSelect = (sel) => `<select class="inp" name="roleKey">${opts(Object.entries(X.roles).map(([k, r]) => [k, r.label]), sel)}</select>`;
XACT['x-st-tab'] = (el) => { U.st = el.dataset.k; render(); };
XACT['x-invite'] = () => modal({ title: 'Invite a staff member', sub: 'They get an email with a secure link to set up their account.', ok: 'Send invite', body: `<label class="f">Full name<input class="inp" name="name" placeholder="e.g. Dr Leila Hussain"/></label><label class="f">Work email<input class="inp" name="email" type="email" placeholder="leila.hussain@nhs.example"/></label><label class="f">Job title<input class="inp" name="role" placeholder="e.g. Salaried GP"/></label><label class="f">Access role${roleSelect('gp')}</label><label class="f">Care team${teamSelect('gp')}</label>`,
  onOk: async (v) => {
    if (!v.name.trim()) { toast('Enter a name'); return false; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) { toast('Enter a valid email address'); return false; }
    try { const s = await api('/api/staff', 'POST', { ...v, name: v.name.trim(), status: 'invited', invitedAt: new Date().toISOString(), invitedBy: S.admin.name, role: v.role.trim() || X.roles[v.roleKey].label });
      await loadStaff(); logSent({ type: 'system', ch: 'email', to: v.email, subject: 'You are invited to join ' + X.settings.name, body: `Hi ${first(v.name)},\n\n${S.admin.name} has invited you to join ${X.settings.name} as ${X.roles[v.roleKey].label}.\n\nSet up your account: ${inviteLink(s)}\n\n${X.settings.sig}` }); logAdmin('Invited staff', v.name);
      render(); toast(`Invite sent to ${v.email}`); setTimeout(() => modal({ title: 'Invite sent', sub: `${esc(v.name)} will see this link in their email. You can also share it yourself.`, ok: 'Copy link', body: `<input class="inp" readonly value="${esc(inviteLink(s))}" onclick="this.select()"/>`, onOk: () => { navigator.clipboard?.writeText(inviteLink(s)); toast('Link copied'); } }), 80);
    } catch (e) { toast(e.message); return false; } } });
XACT['x-staff-edit'] = (el) => { const s = sById(el.dataset.i); modal({ title: 'Edit ' + s.name, ok: 'Save', body: `<label class="f">Full name<input class="inp" name="name" value="${esc(s.name)}"/></label><label class="f">Email<input class="inp" name="email" value="${esc(emailOf(s))}"/></label><label class="f">Phone<input class="inp" name="phone" value="${esc(s.phone || '')}" placeholder="07… (optional)"/></label><label class="f">Job title<input class="inp" name="role" value="${esc(s.role)}"/></label><label class="f">Access role${roleSelect(roleOf(s))}</label><label class="f">Care team${teamSelect(s.team)}</label>`,
  onOk: async (v) => { if (!v.name.trim()) { toast('Enter a name'); return false; } try { await api('/api/staff/' + s.id, 'PATCH', v); await loadStaff(); logAdmin('Edited staff details', v.name); render(); toast('Saved'); } catch (e) { toast(e.message); return false; } } }); };
XACT['x-invite-resend'] = async (el) => { const s = sById(el.dataset.i); await api('/api/staff/' + s.id, 'PATCH', { invitedAt: new Date().toISOString() }); logSent({ type: 'system', ch: 'email', to: emailOf(s), subject: 'Reminder: your invite to ' + X.settings.name, body: inviteLink(s) }); toast('Invite resent to ' + emailOf(s)); };
XACT['x-invite-copy'] = (el) => { const s = sById(el.dataset.i); navigator.clipboard?.writeText(inviteLink(s)); toast('Invite link copied'); };
XACT['x-invite-accept'] = async (el) => { const s = sById(el.dataset.i); await api('/api/staff/' + s.id, 'PATCH', { status: 'active', active: true, lastActive: new Date().toISOString() }); await loadStaff(); logAdmin('Staff accepted invite', s.name); render(); toast(`${s.name} accepted and is now active`); };
XACT['x-staff-remove'] = async (el) => { const s = sById(el.dataset.i); try { await api('/api/staff/' + s.id, 'DELETE'); await loadStaff(); logAdmin('Cancelled staff invite', s.name); render(); toast('Invite cancelled'); } catch (e) { toast(e.message); } };
XACT['x-staff-suspend'] = (el) => { const s = sById(el.dataset.i); modal({ title: `Suspend ${s.name}?`, sub: 'They will be signed out and removed from routing. Their history stays in the audit log. You can reactivate them at any time.', ok: 'Suspend', body: '', onOk: async () => { await api('/api/staff/' + s.id, 'PATCH', { status: 'suspended', active: false }); await loadStaff(); logAdmin('Suspended staff sign-in', s.name); render(); toast(s.name + ' suspended'); } }); };
XACT['x-staff-reactivate'] = async (el) => { const s = sById(el.dataset.i); await api('/api/staff/' + s.id, 'PATCH', { status: 'active', active: true }); await loadStaff(); logAdmin('Reactivated staff sign-in', s.name); render(); toast(s.name + ' reactivated'); };
XACT['x-roles-reset'] = () => { X.roles = JSON.parse(JSON.stringify(ROLES0)); save(); render(); toast('Permissions reset to defaults'); };
XACT['x-role-add'] = () => modal({ title: 'New custom role', ok: 'Create role', body: `<label class="f">Role name<input class="inp" name="label" placeholder="e.g. Locum GP"/></label><label class="f">Description<input class="inp" name="desc" placeholder="What is this role for?"/></label><label class="f">Start from<select class="inp" name="from">${opts(Object.entries(X.roles).map(([k, r]) => [k, r.label]), 'gp')}</select></label>`,
  onOk: (v) => { if (!v.label.trim()) { toast('Enter a role name'); return false; } const k = 'c_' + v.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20); X.roles[k] = { label: v.label.trim(), desc: v.desc || 'Custom role', color: '#' + ((hueHex(v.label))), perms: [...X.roles[v.from].perms] }; save(); render(); toast('Role created. Tick its permissions in the matrix.'); } });
const hueHex = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 0xffffff; return ('000000' + (h | 0x303030).toString(16)).slice(-6); };
XACT['x-leave-add'] = () => modal({ title: 'Add leave', ok: 'Add', body: `<label class="f">Person<select class="inp" name="sid">${staffOptions('')}</select></label><label class="f">Type<select class="inp" name="type">${opts(['Annual leave', 'Sickness', 'Study day', 'Training', 'Compassionate'].map((x) => [x, x]), '')}</select></label><label class="f">From<input class="inp" type="date" name="from" value="${dayISO(1)}"/></label><label class="f">To<input class="inp" type="date" name="to" value="${dayISO(1)}"/></label>`,
  onOk: (v) => { if (v.to < v.from) { toast('The end date is before the start'); return false; } X.leave.unshift({ id: uid('lv'), ...v, status: 'approved', note: '' }); save(); render(); toast('Leave added'); } });
XACT['x-leave-set'] = (el) => { const l = X.leave.find((x) => x.id === el.dataset.i); l.status = el.dataset.v; save(); logAdmin(`Leave ${l.status}`, sname(l.sid)); render(); toast(`Leave ${l.status} for ${sname(l.sid)}`); };
XACT['x-leave-del'] = (el) => { X.leave = X.leave.filter((x) => x.id !== el.dataset.i); save(); render(); };
XACT['x-swap-set'] = (el) => { const w = X.swaps.find((x) => x.id === el.dataset.i); w.status = el.dataset.v; save(); render(); toast(`Swap ${w.status}`); };
XACT['x-equip'] = (el) => { const e = X.equip.find((x) => x.id === el.dataset.i); e.state = ({ ok: 'inuse', inuse: 'service', service: 'ok' })[e.state]; save(); render(); };
const roomModal = (b, isNew) => modal({ title: isNew ? 'Book a room' : 'Room booking', sub: esc(X.rooms.find((r) => r.id === b.room)?.name || ''), ok: isNew ? 'Book' : 'Save', body: `<label class="f">Clinician<select class="inp" name="sid">${staffOptions(b.sid)}</select></label><label class="f">Start<select class="inp" name="start">${Array.from({ length: 40 }, (_, i) => 8 * 60 + i * 15).map((m) => `<option value="${m}" ${m === b.start ? 'selected' : ''}>${hhmm(m)}</option>`).join('')}</select></label><label class="f">Length<select class="inp" name="len">${[30, 60, 90, 120, 180, 240].map((m) => `<option value="${m}" ${m === b.len ? 'selected' : ''}>${m} min</option>`).join('')}</select></label><label class="f">What for<input class="inp" name="label" value="${esc(b.label)}"/></label>${isNew ? '' : '<label class="f">Remove<select class="inp" name="del"><option value="">Keep booking</option><option value="1">Cancel this booking</option></select></label>'}`,
  onOk: (v) => { if (v.del) { X.rb = X.rb.filter((x) => x.id !== b.id); save(); render(); return toast('Booking cancelled'); } const start = +v.start, len = +v.len; if (stRooms.clash(b.room, start, len, b.id)) { toast('That room is already booked at that time'); return false; } Object.assign(b, { sid: v.sid, start, len, label: v.label || 'Clinic' }); if (isNew) X.rb.push(b); save(); render(); toast(isNew ? 'Room booked' : 'Booking updated'); } });
XACT['x-room-book'] = (el) => roomModal({ id: uid('rb'), room: el.dataset.i, sid: S.staff[0]?.id, start: +el.dataset.h * 60, len: 60, label: 'Clinic' }, true);
XACT['x-room-edit'] = (el) => roomModal(X.rb.find((b) => b.id === el.dataset.i), false);

// ================================================================ INBOX
const unreadN = () => X.threads.filter((t) => t.unread && t.status !== 'done').length;
const CHI = { sms: ['SMS', 'blue'], email: ['Email', 'violet'], app: ['App', 'green'] };
function vInbox() {
  const q = U.iq.toLowerCase(), me = S.admin.name;
  const f = { all: () => true, unread: (t) => t.unread, unassigned: (t) => !t.assignee && t.status !== 'done', open: (t) => t.status !== 'done', done: (t) => t.status === 'done' }[U.if];
  const list = X.threads.filter((t) => f(t) && (!q || [t.name, t.subject, t.msgs.at(-1).text].join(' ').toLowerCase().includes(q))).sort((a, b) => new Date(b.msgs.at(-1).at) - new Date(a.msgs.at(-1).at));
  const sel = X.threads.find((t) => t.id === U.it) || list[0];
  if (sel && U.it !== sel.id) U.it = sel.id;
  const cnt = (k) => X.threads.filter({ all: () => true, unread: (t) => t.unread, unassigned: (t) => !t.assignee && t.status !== 'done', open: (t) => t.status !== 'done', done: (t) => t.status === 'done' }[k]).length;
  return `<div class="x-inbox"><div class="x-ilist card"><div class="x-ihead"><input class="inp" id="iq" data-xi="iq" placeholder="Search messages…" value="${esc(U.iq)}"/>${btn('New message', 'x-new-msg', '', 'btn-accent', 'plus')}</div>
  <div class="fchips x-ifilters">${[['all', 'All'], ['unread', 'Unread'], ['unassigned', 'Unassigned'], ['open', 'Open'], ['done', 'Done']].map(([k, l]) => `<button class="${U.if === k ? 'on' : ''}" data-act="x-ifilter" data-k="${k}">${l}<span class="n">${cnt(k)}</span></button>`).join('')}</div>
  <div class="x-threads">${list.map((t) => { const m = t.msgs.at(-1); return `<button class="x-thread ${sel?.id === t.id ? 'on' : ''} ${t.unread ? 'unread' : ''}" data-act="x-thread" data-i="${t.id}">${avI(t.name, 38, 13)}<div><b>${esc(t.name)}<time>${ago(m.at)}</time></b><span class="s">${esc(t.subject)}</span><span class="p">${m.from === 'practice' ? 'You: ' : ''}${esc(m.text)}</span><span class="m">${chip(CHI[t.ch][0], CHI[t.ch][1])}${t.assignee ? chip(esc(sname(t.assignee).split(' ').slice(-1)[0])) : chip('Unassigned', 'orange')}${t.status === 'done' ? chip('Done', 'green') : ''}</span></div></button>`; }).join('') || '<div class="x-none">Nothing here</div>'}</div></div>
  <div class="x-ithread card">${sel ? threadPane(sel) : '<div class="x-none" style="margin:auto">Select a message</div>'}</div></div>`;
}
function threadPane(t) {
  const tp = X.tpls.filter((x) => t.ch === 'email' ? true : x.ch === 'sms' || x.ch === 'email');
  return `<div class="x-th-h"><div>${avI(t.name, 44, 15)}</div><div style="min-width:0;flex:1"><b>${esc(t.subject)}</b><span><button class="x-link" ${t.pid && pat(t.pid) ? `data-dpat="${t.pid}"` : ''}>${esc(t.name)}</button> · ${CHI[t.ch][0]}${pat(t.pid)?.phone ? ' · ' + esc(pat(t.pid).phone) : ''}</span></div>
    <select class="inp x-sel" data-xc="thread-assign" data-i="${t.id}">${staffOptions(t.assignee, 'Unassigned')}</select>${t.status === 'done' ? btn('Reopen', 'x-thread-status', `data-i="${t.id}" data-v="open"`) : btn('Mark done', 'x-thread-status', `data-i="${t.id}" data-v="done"`, 'btn-accent', 'check')}</div>
  <div class="x-msgs" id="x-msgs">${t.msgs.map((m) => `<div class="x-msg ${m.from}"><div>${esc(m.text).replace(/\n/g, '<br>')}</div><time>${m.from === 'practice' ? esc(m.by || 'Practice') + ' · ' : ''}${fdt(m.at)}</time></div>`).join('')}</div>
  <div class="x-reply"><div class="x-reply-bar"><select class="inp x-sel" data-xc="canned"><option value="">Insert a canned reply…</option>${tp.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><span class="spacer" style="flex:1"></span><span class="muted" style="font-size:12px">Sends as ${esc(S.admin.name)} by ${CHI[t.ch][0].toLowerCase()}</span></div>
  <textarea class="inp" id="x-reply" rows="3" placeholder="Write a reply…" data-xi="draft.${t.id}" data-xlive="1">${esc(U.draft?.[t.id] || '')}</textarea><div class="x-reply-foot">${btn('Send', 'x-reply-send', `data-i="${t.id}"`, 'btn-accent', 'send')}${btn('Send and mark done', 'x-reply-send', `data-i="${t.id}" data-done="1"`)}</div></div>`;
}
XACT['x-ifilter'] = (el) => { U.if = el.dataset.k; render(); };
XACT['x-thread'] = (el) => { U.it = el.dataset.i; const t = X.threads.find((x) => x.id === U.it); if (t) { t.unread = false; save(); } render(); setTimeout(() => { const m = $('#x-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 0); };
XACT['x-thread-status'] = (el) => { const t = X.threads.find((x) => x.id === el.dataset.i); t.status = el.dataset.v; save(); render(); toast(t.status === 'done' ? 'Marked done' : 'Reopened'); };
XACT['x-reply-send'] = (el) => { const t = X.threads.find((x) => x.id === el.dataset.i), v = ($('#x-reply')?.value || '').trim(); if (!v) return toast('Write a reply first'); t.msgs.push({ from: 'practice', text: v, at: new Date().toISOString(), by: S.admin.name }); t.unread = false; if (el.dataset.done) t.status = 'done'; U.draft = { ...(U.draft || {}), [t.id]: '' }; if (!t.assignee) { const me = S.staff.find((s) => s.name === S.admin.name); if (me) t.assignee = me.id; } logSent({ ch: t.ch === 'app' ? 'app' : t.ch, to: t.name, subject: 'Re: ' + t.subject, body: v, type: 'inbox' }); save(); render(); setTimeout(() => { const m = $('#x-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 0); toast(`Reply sent to ${first(t.name)}`); };
XACT['x-new-msg'] = () => { U.mt = 'compose'; go('messages'); };
XACT['x-merge'] = (el) => { const t = $(el.dataset.t === 'bulk' ? '#b-body' : '#c-body'); if (!t) return; const [a, b] = [t.selectionStart, t.selectionEnd]; t.value = t.value.slice(0, a) + el.dataset.m + t.value.slice(b); t.focus(); t.setSelectionRange(a + el.dataset.m.length, a + el.dataset.m.length); t.dispatchEvent(new Event('input', { bubbles: true })); };

// ================================================================ MESSAGES (compose, bulk, templates, sent)
function vMessages() {
  const tabs = seg([['compose', 'Compose'], ['bulk', 'Bulk message'], ['templates', 'Templates', X.tpls.length], ['sent', 'Sent', X.sent.length]], U.mt, 'x-mt');
  return `<div class="toolbar">${tabs}</div>` + ({ compose: mCompose, bulk: mBulk, templates: mTemplates, sent: mSent })[U.mt]();
}
const chToggle = (cur, act) => `<div class="seg">${[['email', 'Email'], ['sms', 'SMS']].map(([k, l]) => `<button type="button" class="${cur === k ? 'on' : ''}" data-act="${act}" data-k="${k}">${l}</button>`).join('')}</div>`;
const tplOpts = (ch, sel) => opts([['', 'Start from a template…'], ...X.tpls.filter((t) => t.ch === ch).map((t) => [t.id, t.name])], sel);
function previewHTML(ch, subject, body, p) {
  const b = esc(merge(body, p)).replace(/\n/g, '<br>');
  if (ch === 'sms') { const n = merge(body, p).length; return `<div class="x-phone"><div class="x-sms">${b || '<i>Your message appears here</i>'}</div><span class="x-count">${n} characters · ${Math.max(1, Math.ceil(n / 153))} SMS${n > 160 ? ' (long message)' : ''}</span></div>`; }
  return `<div class="x-mail"><div class="x-mh"><span>From</span><b>${esc(X.settings.name)} &lt;${esc(X.settings.email)}&gt;</b><span>To</span><b>${esc(p?.name || 'Patient')} &lt;${esc(p?.email || 'patient@example.com')}&gt;</b><span>Subject</span><b>${esc(merge(subject, p)) || '<i>No subject</i>'}</b></div><div class="x-mb">${b || '<i>Your message appears here</i>'}<br><br>${esc(X.settings.sig).replace(/\n/g, '<br>')}<hr/><small>${esc(X.settings.footer)}</small></div></div>`;
}
function mCompose() {
  const c = U.c, p = sample();
  return `<div class="x-two x-compose"><div class="card x-form"><div class="card-h"><h3>New message</h3><span class="spacer" style="flex:1"></span>${chToggle(c.ch, 'x-c-ch')}</div>
  <label class="f">To<select class="inp" data-xc="c-pid">${patOptions(c.pid)}</select></label>
  <label class="f">Template<select class="inp" data-xc="c-tpl">${tplOpts(c.ch, c.tpl)}</select></label>
  ${c.ch === 'email' ? `<label class="f">Subject<input class="inp" id="c-subject" data-xi="c.subject" data-xlive="1" value="${esc(c.subject)}" placeholder="Subject"/></label>` : ''}
  <label class="f">Message${mergeChips('compose')}<textarea class="inp" id="c-body" rows="9" data-xi="c.body" data-xlive="1" placeholder="Write your message. Use the buttons above to insert the patient's name, time and so on.">${esc(c.body)}</textarea></label>
  <div class="x-reply-foot">${btn('Send message', 'x-c-send', '', 'btn-accent', 'send')}${btn('Clear', 'x-c-clear')}<span class="muted" style="font-size:12px">Demo: messages are logged but not actually delivered.</span></div></div>
  <div class="card x-prev"><div class="card-h"><h3>Preview</h3><span class="sub">as ${esc(first(p.name))} would see it</span></div><div id="c-prev">${previewHTML(c.ch, c.subject, c.body, p)}</div></div></div>`;
}
const LIVE = { 1: () => { const el = $('#c-prev'); if (el) el.innerHTML = previewHTML(U.c.ch, U.c.subject, U.c.body, sample()); const e2 = $('#b-prev'); if (e2) e2.innerHTML = previewHTML(U.b.ch, U.b.subject, U.b.body, matches()[0] || sample()); } };
XACT['x-mt'] = (el) => { U.mt = el.dataset.k; render(); };
XACT['x-c-ch'] = (el) => { U.c.ch = el.dataset.k; U.c.tpl = ''; render(); };
XACT['x-c-clear'] = () => { U.c = { ch: U.c.ch, pid: '', tpl: '', subject: '', body: '' }; render(); };
XACT['x-c-send'] = () => { const c = U.c, p = pat(c.pid); if (!p) return toast('Choose who to send it to'); if (!c.body.trim()) return toast('Write a message first'); if (c.ch === 'email' && !c.subject.trim()) return toast('Add a subject'); logSent({ ch: c.ch, to: p.name, subject: merge(c.subject, p) || 'SMS', body: merge(c.body, p) }); logAdmin('Sent ' + c.ch, p.name, p.id); U.c = { ch: c.ch, pid: '', tpl: '', subject: '', body: '' }; render(); toast(`${c.ch === 'sms' ? 'SMS' : 'Email'} sent to ${p.name}`); };
// bulk
const areas = () => [...new Set(pats().map((p) => p.area).filter(Boolean))].sort();
const gps = () => [...new Set(pats().map((p) => p.usualGp).filter(Boolean))].sort();
function matches() { const b = U.b; return pats().filter((p) => (b.age0 === '' || p.age >= +b.age0) && (b.age1 === '' || p.age <= +b.age1) && (b.sex === 'all' || p.sex === b.sex) && (b.area === 'all' || p.area === b.area) && (b.gp === 'all' || p.usualGp === b.gp) && (!b.ltc || (p.problems || []).length > 0)); }
function mBulk() {
  const b = U.b, m = matches();
  return `<div class="x-two x-compose"><div class="card x-form"><div class="card-h"><h3>Choose the audience</h3><span class="spacer" style="flex:1"></span>${chToggle(b.ch, 'x-b-ch')}</div>
  <div class="x-grid3"><label class="f">Age from<input class="inp" type="number" min="0" max="120" data-xi="b.age0" data-xc="b-ref" value="${esc(b.age0)}" placeholder="any"/></label><label class="f">Age to<input class="inp" type="number" min="0" max="120" data-xi="b.age1" data-xc="b-ref" value="${esc(b.age1)}" placeholder="any"/></label><label class="f">Sex<select class="inp" data-xc="b-sex">${opts([['all', 'Any'], ['F', 'Female'], ['M', 'Male']], b.sex)}</select></label></div>
  <div class="x-grid3"><label class="f">Area<select class="inp" data-xc="b-area">${opts([['all', 'Anywhere'], ...areas().map((a) => [a, a])], b.area)}</select></label><label class="f">Usual GP<select class="inp" data-xc="b-gp">${opts([['all', 'Anyone'], ...gps().map((a) => [a, a])], b.gp)}</select></label><label class="f">Conditions<select class="inp" data-xc="b-ltc">${opts([['', 'Any'], ['1', 'Has a long-term condition']], b.ltc ? '1' : '')}</select></label></div>
  <div class="x-audience"><div><b>${m.length}</b> of ${pats().length} patients match</div><div class="x-chiprow">${m.slice(0, 8).map((p) => `<span class="x-pill">${avI(p.name, 20, 7)} ${esc(first(p.name))}</span>`).join('')}${m.length > 8 ? `<span class="muted">+${m.length - 8} more</span>` : ''}</div></div>
  <label class="f">Template<select class="inp" data-xc="b-tpl">${tplOpts(b.ch, b.tpl)}</select></label>${b.ch === 'email' ? `<label class="f">Subject<input class="inp" data-xi="b.subject" data-xlive="1" value="${esc(b.subject)}" placeholder="Subject"/></label>` : ''}
  <label class="f">Message${mergeChips('bulk')}<textarea class="inp" id="b-body" rows="6" data-xi="b.body" data-xlive="1" placeholder="Write your message…">${esc(b.body)}</textarea></label>
  <div class="x-reply-foot">${btn(`Send to ${m.length} patient${m.length === 1 ? '' : 's'}`, 'x-b-send', '', 'btn-accent', 'send')}</div></div>
  <div class="card x-prev"><div class="card-h"><h3>Preview</h3><span class="sub">using the first matching patient</span></div><div id="b-prev">${previewHTML(b.ch, b.subject, b.body, m[0] || sample())}</div></div></div>`;
}
XACT['x-b-ch'] = (el) => { U.b.ch = el.dataset.k; U.b.tpl = ''; render(); };
XACT['x-b-send'] = () => { const b = U.b, m = matches(); if (!m.length) return toast('No patients match those filters'); if (!b.body.trim()) return toast('Write a message first'); if (b.ch === 'email' && !b.subject.trim()) return toast('Add a subject');
  const sum = [b.age0 || b.age1 ? `aged ${b.age0 || 0}${b.age1 ? '-' + b.age1 : '+'}` : '', b.sex !== 'all' ? (b.sex === 'F' ? 'women' : 'men') : '', b.area !== 'all' ? b.area : '', b.gp !== 'all' ? 'patients of ' + b.gp : '', b.ltc ? 'long-term conditions' : ''].filter(Boolean).join(', ') || 'All patients';
  modal({ title: `Send to ${m.length} patients?`, sub: `${esc(sum)}. This cannot be undone.`, ok: 'Send now', body: `<div class="x-prev-in">${previewHTML(b.ch, b.subject, b.body, m[0])}</div>`, onOk: () => { logSent({ type: 'bulk', ch: b.ch, to: `${sum} (${m.length} patients)`, count: m.length, opened: Math.round(35 + Math.random() * 30), subject: b.subject || 'SMS', body: b.body }); logAdmin('Sent bulk ' + b.ch, `${m.length} patients`); U.b = { ...U.b, tpl: '', subject: '', body: '' }; render(); toast(`Sent to ${m.length} patients`); } }); };
// templates + sent
function mTemplates() {
  return `<div class="toolbar"><span class="muted" style="font-weight:700;font-size:13px">Templates are used for the composer, bulk messages and canned inbox replies.</span><span class="spacer"></span>${btn('New template', 'x-tpl-edit', 'data-i=""', 'btn-accent', 'plus')}</div><div class="x-tplgrid">${X.tpls.map((t) => `<div class="card x-tpl"><div class="tc-top"><b>${esc(t.name)}</b>${chip(t.ch === 'sms' ? 'SMS' : 'Email', t.ch === 'sms' ? 'blue' : 'violet')}</div>${t.subject ? `<em>${esc(t.subject)}</em>` : ''}<p>${esc(t.body)}</p><div class="x-reply-foot">${btn('Edit', 'x-tpl-edit', `data-i="${t.id}"`, '', 'edit')}${btn('Use', 'x-tpl-use', `data-i="${t.id}"`, '', 'send')}${ibtn('trash', 'x-tpl-del', `data-i="${t.id}"`, 'Delete', 'danger')}</div></div>`).join('')}</div>`;
}
XACT['x-tpl-use'] = (el) => { const t = X.tpls.find((x) => x.id === el.dataset.i); U.c = { ch: t.ch, pid: U.c.pid, tpl: t.id, subject: t.subject, body: t.body }; U.mt = 'compose'; render(); };
XACT['x-tpl-del'] = (el) => { X.tpls = X.tpls.filter((x) => x.id !== el.dataset.i); save(); render(); toast('Template deleted'); };
XACT['x-tpl-edit'] = (el) => { const t = X.tpls.find((x) => x.id === el.dataset.i) || { id: '', name: '', ch: 'email', subject: '', body: '' }; modal({ title: t.id ? 'Edit template' : 'New template', sub: 'Merge fields: ' + MERGE.join(' '), ok: 'Save', body: `<label class="f">Name<input class="inp" name="name" value="${esc(t.name)}"/></label><label class="f">Channel<select class="inp" name="ch">${opts([['email', 'Email'], ['sms', 'SMS']], t.ch)}</select></label><label class="f">Subject (email only)<input class="inp" name="subject" value="${esc(t.subject)}"/></label><label class="f">Message<textarea class="inp" name="body" rows="7">${esc(t.body)}</textarea></label>`,
  onOk: (v) => { if (!v.name.trim() || !v.body.trim()) { toast('Add a name and a message'); return false; } if (t.id) Object.assign(t, v); else X.tpls.push({ id: uid('t'), ...v }); save(); render(); toast('Template saved'); } }); };
function mSent() {
  const f = U.sf, rows = X.sent.filter((s) => f === 'all' || s.type === f || s.ch === f);
  return `<div class="toolbar">${seg([['all', 'All'], ['single', 'Single'], ['bulk', 'Bulk'], ['inbox', 'Inbox replies'], ['system', 'System']], f, 'x-sf')}<span class="spacer"></span>${btn('Export CSV', 'x-sent-csv', '', '', 'download')}</div>
  <div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Sent</th><th>Channel</th><th>To</th><th>Subject</th><th>Status</th><th></th></tr></thead><tbody>${rows.slice(0, 200).map((s) => `<tr><td class="mono" style="font-size:12px;white-space:nowrap">${fdt(s.at)}</td><td>${chip(s.ch === 'sms' ? 'SMS' : s.ch === 'app' ? 'App' : 'Email', s.ch === 'sms' ? 'blue' : s.ch === 'app' ? 'green' : 'violet')}</td><td>${esc(s.to)}${s.type === 'bulk' ? ' ' + chip('Bulk', 'amber') : ''}</td><td>${esc(s.subject)}</td><td>${chip(s.status, 'green')}${s.opened ? `<span class="muted" style="font-size:12px;margin-left:6px">${s.opened}% opened</span>` : ''}</td><td style="text-align:right">${ibtn('eye', 'x-sent-view', `data-i="${s.id}"`, 'View message')}</td></tr>`).join('')}</tbody></table></div>`;
}
XACT['x-sf'] = (el) => { U.sf = el.dataset.k; render(); };
XACT['x-sent-view'] = (el) => { const s = X.sent.find((x) => x.id === el.dataset.i); modal({ title: s.subject, sub: `To ${esc(s.to)} · ${fdt(s.at)}`, ok: 'Close', body: `<div class="x-prev-in">${s.ch === 'sms' ? previewHTML('sms', '', s.body, null) : `<div class="x-mail"><div class="x-mb">${esc(s.body).replace(/\n/g, '<br>')}</div></div>`}</div>`, onOk: () => {} }); };
XACT['x-sent-csv'] = () => csv('sent-messages.csv', [['sent', 'channel', 'to', 'subject', 'status'], ...X.sent.map((s) => [s.at, s.ch, s.to, s.subject, s.status])]);

// ================================================================ TASKS
const TLANES = [['todo', 'To do', 'var(--violet)'], ['doing', 'In progress', 'var(--orange)'], ['done', 'Done', 'var(--green)']];
const PR = { urgent: ['Urgent', 'red'], soon: ['Soon', 'orange'], routine: ['Routine', ''] };
const today = () => dayISO(0);
const isOver = (t) => t.status !== 'done' && t.due < today();
function vTasks() {
  const list = X.tasks.filter((t) => U.tfo === 'all' || t.owner === U.tfo);
  const over = X.tasks.filter(isOver).length;
  return `<div class="toolbar"><select class="inp x-sel" data-xc="tfo"><option value="all">Everyone's tasks</option>${staffOptions(U.tfo)}</select><span class="muted" style="font-weight:700;font-size:12.5px">${list.filter((t) => t.status !== 'done').length} open${over ? ` · <span style="color:var(--red)">${over} overdue</span>` : ''}</span><span class="spacer"></span>${btn('New task', 'x-task-edit', 'data-i=""', 'btn-accent', 'plus')}</div>
  <div class="x-tboard">${TLANES.map(([k, l, c]) => { const cards = list.filter((t) => t.status === k).sort((a, b) => a.due.localeCompare(b.due)); return `<div class="x-tlane" data-xlane="${k}"><div class="x-tl-h"><i style="background:${c}"></i><b>${l}</b><span>${cards.length}</span></div>${cards.map((t) => `<div class="card x-tcard ${isOver(t) ? 'over' : ''}" draggable="true" data-xt="${t.id}" data-act="x-task-edit" data-i="${t.id}"><b>${esc(t.title)}</b>${t.pid && pat(t.pid) ? `<span class="x-tp">${avI(pat(t.pid).name, 18, 6)} ${esc(pat(t.pid).name)}</span>` : ''}<div class="x-tf">${chip(PR[t.prio][0], PR[t.prio][1])}<span class="x-due ${isOver(t) ? 'bad' : ''}">${t.status === 'done' ? 'Done' : isOver(t) ? 'Overdue · ' : 'Due '}${t.status === 'done' ? '' : fd(t.due).slice(0, -5)}</span><span class="spacer" style="flex:1"></span>${avI(sname(t.owner), 24, 9)}</div></div>`).join('') || '<div class="x-none">Drop tasks here</div>'}</div>`; }).join('')}</div>`;
}
XACT['x-task-edit'] = (el) => { const t = X.tasks.find((x) => x.id === el.dataset.i) || { id: '', title: '', pid: '', owner: S.staff[0]?.id, prio: 'routine', due: dayISO(1), status: 'todo', note: '' };
  modal({ title: t.id ? 'Edit task' : 'New task', ok: 'Save', body: `<label class="f">Task<input class="inp" name="title" value="${esc(t.title)}" placeholder="e.g. Call back about results"/></label><label class="f">Patient (optional)<select class="inp" name="pid">${patOptions(t.pid)}</select></label><label class="f">Owner<select class="inp" name="owner">${staffOptions(t.owner)}</select></label><label class="f">Priority<select class="inp" name="prio">${opts([['urgent', 'Urgent'], ['soon', 'Soon'], ['routine', 'Routine']], t.prio)}</select></label><label class="f">Due<input class="inp" type="date" name="due" value="${t.due}"/></label><label class="f">Status<select class="inp" name="status">${opts([['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']], t.status)}</select></label>${t.id ? '<label class="f">Delete<select class="inp" name="del"><option value="">Keep task</option><option value="1">Delete this task</option></select></label>' : ''}`,
    onOk: (v) => { if (v.del) { X.tasks = X.tasks.filter((x) => x.id !== t.id); save(); render(); return toast('Task deleted'); } if (!v.title.trim()) { toast('Give the task a name'); return false; } delete v.del; if (t.id) Object.assign(t, v); else X.tasks.push({ id: uid('tk'), note: '', ...v }); save(); render(); toast('Task saved'); } }); };
document.addEventListener('dragstart', (e) => { const k = e.target.closest?.('[data-xt]'); if (!k) return; U.dragT = k.dataset.xt; k.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', U.dragT); } catch {} });
document.addEventListener('dragend', () => { $$('.x-tcard.drag').forEach((x) => x.classList.remove('drag')); $$('.x-tlane.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('dragover', (e) => { const l = e.target.closest?.('[data-xlane]'); if (!l || !U.dragT) return; e.preventDefault(); $$('.x-tlane.over').forEach((x) => x !== l && x.classList.remove('over')); l.classList.add('over'); });
document.addEventListener('drop', (e) => { const l = e.target.closest?.('[data-xlane]'); if (!l || !U.dragT) return; e.preventDefault(); const t = X.tasks.find((x) => x.id === U.dragT); U.dragT = null; if (!t || t.status === l.dataset.xlane) return; t.status = l.dataset.xlane; save(); render(); toast(`Moved to ${TLANES.find((x) => x[0] === t.status)[1]}`); });

// ================================================================ WAITING LIST (waiting, cancellations, DNA)
const waitDays = (w) => Math.max(0, Math.round((Date.now() - new Date(w.since)) / 864e5));
const URGW = { urgent: 3, soon: 2, routine: 1 };
const score = (w, slot) => URGW[w.urg] * 10 + (w.pref && w.pref === slot.sid ? 8 : 0) + Math.min(10, waitDays(w) / 3);
const bestFor = (slot) => X.wait.filter((w) => w.status === 'waiting').sort((a, b) => score(b, slot) - score(a, slot))[0];
function vWaiting() {
  const tabs = seg([['wait', 'Waiting list', X.wait.length], ['slots', 'Free slots', X.slots.filter((s) => s.status !== 'filled').length], ['dna', 'Did not attend']], U.wt, 'x-wt');
  return `<div class="toolbar">${tabs}<span class="spacer"></span>${U.wt === 'wait' ? btn('Add to waiting list', 'x-wait-add', '', 'btn-accent', 'plus') : ''}</div>` + ({ wait: wList, slots: wSlots, dna: wDna })[U.wt]();
}
function wList() {
  const list = [...X.wait].sort((a, b) => URGW[b.urg] - URGW[a.urg] || new Date(a.since) - new Date(b.since));
  return kp([['On the list', X.wait.length], ['Longest wait', (Math.max(0, ...X.wait.map(waitDays))) + ' days', 'var(--orange)'], ['Offered a slot', X.wait.filter((w) => w.status === 'offered').length, 'var(--blue)'], ['Free slots now', X.slots.filter((s) => s.status === 'open').length, 'var(--green)']]) +
    `<div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Patient</th><th>Reason</th><th>Preferred clinician</th><th>Priority</th><th>Waiting</th><th>Contact</th><th style="text-align:right"></th></tr></thead><tbody>${list.map((w) => { const p = pat(w.pid); return `<tr><td><div class="x-who">${avI(p?.name, 32, 11)}<div><b>${esc(p?.name || 'Unknown')}</b><span>${p ? p.age + p.sex + ' · ' + esc(p.phone || '') : ''}</span></div></div></td><td style="white-space:normal;max-width:240px">${esc(w.reason)}</td><td>${w.pref ? esc(sname(w.pref)) : '<span class="muted">Anyone</span>'}</td><td>${chip(PR[w.urg][0], PR[w.urg][1])}</td><td>${waitDays(w)} days</td><td>${w.contact === 'sms' ? 'SMS' : 'Email'}</td><td style="text-align:right;white-space:nowrap">${w.status === 'offered' ? chip('Offered a slot', 'blue') : ibtn('trash', 'x-wait-del', `data-i="${w.id}"`, 'Remove from list', 'danger')}</td></tr>`; }).join('') || `<tr><td colspan="7" class="muted" style="padding:24px;text-align:center">Nobody is waiting.</td></tr>`}</tbody></table></div>`;
}
function wSlots() {
  const slots = X.slots;
  return `<div class="muted" style="font-weight:700;font-size:13px;margin-bottom:12px">When a patient cancels or does not attend, the freed slot appears here with the best match from the waiting list.</div><div class="x-slotgrid">${slots.map((s) => { const best = s.status === 'offered' ? X.wait.find((w) => w.id === s.to) : bestFor(s), p = best && pat(best.pid); return `<div class="card x-slot ${s.status}"><div class="tc-top"><div><b>${hhmm(s.start)}, ${s.len} min</b><span>${esc(sname(s.sid))} · today</span></div>${chip(s.status === 'open' ? 'Free' : s.status === 'offered' ? 'Offer sent' : 'Filled', s.status === 'open' ? 'green' : s.status === 'offered' ? 'blue' : '')}</div><em>${esc(s.why)}</em>
  ${s.status === 'filled' ? `<div class="x-sug">Booked: <b>${esc(s.who || 'patient')}</b></div>` : best ? `<div class="x-sug"><span>${s.status === 'offered' ? 'Offered to' : 'Best match'}</span><div class="x-who">${avI(p?.name, 30, 10)}<div><b>${esc(p?.name)}</b><span>${esc(best.reason)} · waiting ${waitDays(best)}d${best.pref === s.sid ? ' · wants this clinician' : ''}</span></div></div></div>` : '<div class="x-sug muted">Nobody on the waiting list fits.</div>'}
  <div class="x-reply-foot">${s.status === 'open' && best ? btn('Offer by ' + (best.contact === 'sms' ? 'SMS' : 'email'), 'x-slot-offer', `data-i="${s.id}"`, 'btn-accent', 'send') : ''}${s.status === 'offered' ? btn('Simulate: accepted', 'x-slot-accept', `data-i="${s.id}"`, 'btn-accent', 'check') + btn('Simulate: declined', 'x-slot-decline', `data-i="${s.id}"`) : ''}${s.status === 'filled' ? btn('Make free again', 'x-slot-reset', `data-i="${s.id}"`) : ''}</div></div>`; }).join('')}</div>`;
}
XACT['x-wt'] = (el) => { U.wt = el.dataset.k; render(); };
XACT['x-wait-del'] = (el) => { X.wait = X.wait.filter((w) => w.id !== el.dataset.i); save(); render(); toast('Removed from the waiting list'); };
XACT['x-wait-add'] = () => modal({ title: 'Add to waiting list', ok: 'Add', body: `<label class="f">Patient<select class="inp" name="pid">${patOptions('')}</select></label><label class="f">Reason<input class="inp" name="reason" placeholder="e.g. Knee pain, wants physio"/></label><label class="f">Preferred clinician<select class="inp" name="pref">${staffOptions('', 'Anyone')}</select></label><label class="f">Priority<select class="inp" name="urg">${opts([['routine', 'Routine'], ['soon', 'Soon'], ['urgent', 'Urgent']], 'routine')}</select></label><label class="f">Contact by<select class="inp" name="contact">${opts([['sms', 'SMS'], ['email', 'Email']], 'sms')}</select></label>`,
  onOk: (v) => { if (!v.pid || !v.reason.trim()) { toast('Choose a patient and add a reason'); return false; } X.wait.push({ id: uid('w'), since: new Date().toISOString(), status: 'waiting', ...v }); save(); render(); toast('Added to the waiting list'); } });
XACT['x-slot-offer'] = (el) => { const s = X.slots.find((x) => x.id === el.dataset.i), w = bestFor(s), p = pat(w.pid); s.status = 'offered'; s.to = w.id; w.status = 'offered'; logSent({ ch: w.contact, to: p.name, subject: 'Appointment offer', body: `Hi ${first(p.name)}, a slot has come up today at ${hhmm(s.start)} with ${sname(s.sid)}. Reply YES within 15 minutes to take it. - ${X.settings.name}` }); save(); render(); toast(`Offer sent to ${p.name}`); };
XACT['x-slot-accept'] = (el) => { const s = X.slots.find((x) => x.id === el.dataset.i), w = X.wait.find((x) => x.id === s.to); if (!w) return; s.status = 'filled'; s.who = pat(w.pid)?.name || 'patient'; X.wait = X.wait.filter((x) => x.id !== w.id); save(); render(); toast(`${s.who} booked for ${hhmm(s.start)}`); };
XACT['x-slot-decline'] = (el) => { const s = X.slots.find((x) => x.id === el.dataset.i), w = X.wait.find((x) => x.id === s.to); if (w) w.status = 'waiting'; s.status = 'open'; s.to = ''; save(); render(); toast('Declined. The slot is free again.'); };
XACT['x-slot-reset'] = (el) => { const s = X.slots.find((x) => x.id === el.dataset.i); s.status = 'open'; s.to = ''; save(); render(); };
// DNA
function dnaList() { return NA.allAppts().filter((a) => a.status === 'dna').map((a) => ({ a, p: NA.patientOf(a) })).filter((x) => x.p); }
function wDna() {
  const list = dnaList(), wk = S.panel?.analytics?.weeks || [], max = Math.max(1, ...wk.map((w) => w.dna)), prior = (pid) => (X.dna[pid] ?? (pid.split('').reduce((n, c) => n + c.charCodeAt(0), 0) % 4)) + 0;
  const byStaff = {}; NA.allAppts().forEach((a) => { if (a.status !== 'dna') return; byStaff[a.staffId] = (byStaff[a.staffId] || 0) + 1; });
  const R = X.settings.remind;
  return kp([['DNAs in this rota', list.length, 'var(--red)'], ['Latest DNA rate', (wk.at(-1)?.dna ?? 0) + '%'], ['Repeat DNA patients', list.filter((x) => prior(x.p.id) >= 2).length, 'var(--orange)'], ['Auto-reminders on', Object.values(R).filter(Boolean).length + ' of 4', 'var(--green)']]) +
  `<div class="x-two"><div class="card" style="padding:0;overflow:auto"><div class="card-h" style="padding:16px 18px 0"><h3>Missed appointments</h3></div><table class="ptable"><thead><tr><th>Patient</th><th>Clinician</th><th>When</th><th>Earlier DNAs</th><th></th></tr></thead><tbody>${list.map(({ a, p }) => { const n = prior(p.id); return `<tr><td><div class="x-who">${avI(p.name, 30, 10)}<div><b>${esc(p.name)}</b><span>${esc(p.phone || '')}</span></div></div></td><td>${esc(sname(a.staffId))}</td><td>${fmtDay(a.day).split(' ')[0]} ${hhmm(a.start)}</td><td>${n >= 2 ? chip(n + ' repeat', 'red') : n || '0'}</td><td style="text-align:right;white-space:nowrap">${btn('Send SMS', 'x-dna-sms', `data-i="${p.id}"`)}${btn('Follow up', 'x-dna-task', `data-i="${p.id}"`)}</td></tr>`; }).join('') || `<tr><td colspan="5" class="muted" style="padding:24px;text-align:center">No missed appointments.</td></tr>`}</tbody></table></div>
  <div style="display:grid;gap:16px"><div class="card"><div class="card-h"><h3>DNA rate, last 12 weeks</h3><span class="sub">% of appointments</span></div><div class="x-spark">${wk.map((w) => `<i style="height:${(w.dna / max) * 100}%" title="${w.dna}%"></i>`).join('')}</div></div>
  <div class="card"><div class="card-h"><h3>Automatic reminders</h3></div>${[['sms24', 'SMS reminder 24 hours before'], ['sms2', 'SMS reminder 2 hours before'], ['email48', 'Email reminder 48 hours before'], ['dnaFollow', 'Text patients who miss an appointment']].map(([k, l]) => `<div class="x-set"><span>${l}</span><button class="switch ${R[k] ? 'on' : ''}" data-act="x-remind" data-k="${k}"></button></div>`).join('')}</div></div></div>`;
}
XACT['x-remind'] = (el) => { X.settings.remind[el.dataset.k] = !X.settings.remind[el.dataset.k]; save(); render(); };
XACT['x-dna-sms'] = (el) => { const p = pat(el.dataset.i); logSent({ ch: 'sms', to: p.name, subject: 'Missed appointment', body: merge(X.tpls.find((t) => t.id === 't5').body, p) }); X.dna[p.id] = (X.dna[p.id] ?? 0) + 0; save(); toast(`SMS sent to ${first(p.name)}`); };
XACT['x-dna-task'] = (el) => { const p = pat(el.dataset.i); X.tasks.push({ id: uid('tk'), title: `Follow up missed appointment: ${p.name}`, pid: p.id, owner: S.staff.find((s) => s.team === 'reception')?.id || S.staff[0].id, prio: 'routine', due: dayISO(2), status: 'todo', note: '' }); save(); toast('Follow-up task created'); };

// ================================================================ REPORTS
function vReports() {
  const tabs = seg([['builder', 'Report builder'], ['triage', 'Triage performance'], ['sars', 'Data requests', X.sars.filter((s) => s.status !== 'sent').length], ['access', 'Access log']], U.rt, 'x-rt');
  return `<div class="toolbar">${tabs}</div>` + ({ builder: rBuilder, triage: rTriage, sars: rSars, access: rAccess })[U.rt]();
}
XACT['x-rt'] = (el) => { U.rt = el.dataset.k; render(); };
const DS = {
  appts: { label: 'Appointments', by: { clinician: 'Clinician', status: 'Status', day: 'Day', mode: 'Type' }, rows: () => NA.allAppts().filter((a) => a.status !== 'cancelled' || true).map((a) => ({ clinician: sname(a.staffId), status: ({ booked: 'Booked', arrived: 'Arrived', in: 'In consultation', done: 'Completed', dna: 'Did not attend', cancelled: 'Cancelled' })[a.status] || a.status || 'Booked', day: fmtDay(a.day), mode: ({ in_person: 'Face to face', phone: 'Telephone', video: 'Video', home: 'Home visit' })[a.mode] || a.mode || 'Face to face', val: a.len || 10 })), measure: 'Minutes booked' },
  requests: { label: 'Requests and triage', by: { urgency: 'Urgency', team: 'Team', status: 'Status' }, rows: () => S.cases.map((c) => ({ urgency: NA.urg(c) ? NA.URG[NA.urg(c)][0] : 'Not triaged', team: NA.teamOf(c) ? T(NA.teamOf(c)).short : 'Unassigned', status: (NA.STATUS[c.status] || [c.status])[0], val: 1 })), measure: 'Requests' },
  messages: { label: 'Messages sent', by: { channel: 'Channel', kind: 'Type' }, rows: () => X.sent.map((s) => ({ channel: s.ch === 'sms' ? 'SMS' : s.ch === 'app' ? 'App' : 'Email', kind: ({ single: 'Single', bulk: 'Bulk', inbox: 'Inbox reply', system: 'System' })[s.type], val: s.count || 1 })), measure: 'Messages' },
  workload: { label: 'Staff workload', by: { clinician: 'Clinician' }, rows: () => S.staff.map((s) => ({ clinician: s.name, val: NA.allAppts().filter((a) => a.staffId === s.id && a.status !== 'cancelled').length + (S.loads[s.id] || 0) })), measure: 'Appointments + open requests' },
};
function rBuilder() {
  const b = U.rb, d = DS[b.ds]; if (!d.by[b.by]) b.by = Object.keys(d.by)[0];
  const rows = d.rows(), g = {}; rows.forEach((r) => { g[r[b.by]] = (g[r[b.by]] || 0) + (r.val ?? 1); });
  const data = Object.entries(g).sort((a, c) => c[1] - a[1]), tot = data.reduce((n, x) => n + x[1], 0), mx = Math.max(1, ...data.map((x) => x[1]));
  window.__rep = [[d.by[b.by], d.measure], ...data];
  return `<div class="toolbar"><label class="x-lbl">Report on<select class="inp x-sel" data-xc="rb-ds">${opts(Object.entries(DS).map(([k, v]) => [k, v.label]), b.ds)}</select></label><label class="x-lbl">Group by<select class="inp x-sel" data-xc="rb-by">${opts(Object.entries(d.by), b.by)}</select></label><span class="spacer"></span>${btn('Print', 'x-rep-print', '', '', 'file')}${btn('Export CSV', 'x-rep-csv', '', 'btn-accent', 'download')}</div>
  <div class="card" id="x-report"><div class="card-h"><h3>${d.label} by ${d.by[b.by].toLowerCase()}</h3><span class="sub">${tot} ${d.measure.toLowerCase()} in total · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
  <div class="x-hbars">${data.map(([k, v]) => `<div><span>${esc(k)}</span>${bar((v / mx) * 100)}<b>${v}</b><em>${Math.round((v / tot) * 100)}%</em></div>`).join('') || '<div class="x-none">No data yet</div>'}</div></div>`;
}
XACT['x-rep-csv'] = () => csv(`report-${U.rb.ds}-by-${U.rb.by}.csv`, window.__rep);
XACT['x-rep-print'] = () => window.print();
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const dur = (m) => (m == null ? 'n/a' : m < 60 ? Math.round(m) + ' min' : m < 1440 ? (m / 60).toFixed(1) + ' h' : (m / 1440).toFixed(1) + ' d');
function rTriage() {
  const cs = S.cases.filter((c) => c.status !== 'intake'), routed = cs.filter((c) => c.assignment?.at), toRoute = routed.map((c) => (new Date(c.assignment.at) - new Date(c.createdAt)) / 60000).filter((x) => x >= 0);
  const auto = cs.filter((c) => (c.routing || []).some((r) => r.auto)).length, sla = routed.filter((c) => NA.slaOf(c).state === 'bad').length, wk = S.panel?.analytics?.weeks || [];
  const U2 = ['emergency', 'urgent', 'routine', 'self_care'].map((k) => [NA.URG[k][0], cs.filter((c) => NA.urg(c) === k).length, NA.URG[k][1]]);
  const mxw = Math.max(1, ...wk.map((w) => w.f2f + w.phone + w.video + w.online));
  return kp([['Requests triaged', cs.length], ['Median time to route', dur(med(toRoute))], ['Auto-routed by AI', cs.length ? Math.round((auto / cs.length) * 100) + '%' : 'n/a', 'var(--accent)'], ['Breaching target', sla, sla ? 'var(--red)' : 'var(--green)']]) +
  `<div class="x-two"><div class="card"><div class="card-h"><h3>Urgency mix</h3><span class="sub">live requests</span></div><div class="x-hbars">${U2.map(([k, v, c]) => `<div><span>${k}</span>${bar(cs.length ? (v / cs.length) * 100 : 0, c)}<b>${v}</b></div>`).join('')}</div></div>
  <div class="card"><div class="card-h"><h3>How teams are doing</h3><span class="sub">open requests vs target</span></div><table class="ptable"><thead><tr><th>Team</th><th>Open</th><th>Breaching</th></tr></thead><tbody>${Object.entries(S.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => { const o = NA.openCases().filter((c) => NA.teamOf(c) === k); return `<tr><td><b>${esc(t.icon + ' ' + t.short)}</b></td><td>${o.length}</td><td>${o.filter((c) => NA.slaOf(c).state === 'bad').length || '0'}</td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="card" style="margin-top:16px"><div class="card-h"><h3>Consultations by type, last 12 weeks</h3><span class="sub">demo practice data</span></div><div class="x-stack">${wk.map((w) => `<div title="Week ${w.w}"><i style="height:${(w.f2f / mxw) * 100}%;background:var(--accent)"></i><i style="height:${(w.phone / mxw) * 100}%;background:var(--blue)"></i><i style="height:${(w.video / mxw) * 100}%;background:var(--violet)"></i><i style="height:${(w.online / mxw) * 100}%;background:var(--amber)"></i></div>`).join('')}</div><div class="x-legend"><span><i style="background:var(--accent)"></i>Face to face</span><span><i style="background:var(--blue)"></i>Phone</span><span><i style="background:var(--violet)"></i>Video</span><span><i style="background:var(--amber)"></i>Online</span></div></div>`;
}
const SAR_ST = { new: ['New', 'orange'], inprogress: ['In progress', 'blue'], ready: ['Ready to send', 'violet'], sent: ['Sent', 'green'] };
function rSars() {
  const due = (s) => new Date(new Date(s.received).setMonth(new Date(s.received).getMonth() + 1)), left = (s) => Math.ceil((due(s) - Date.now()) / 864e5);
  return `<div class="toolbar"><span class="muted" style="font-weight:700;font-size:13px">Under UK GDPR, requests must be answered within one month.</span><span class="spacer"></span>${btn('Log a request', 'x-sar-add', '', 'btn-accent', 'plus')}</div>
  <div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Reference</th><th>Patient</th><th>Type</th><th>Received</th><th>Due</th><th>Owner</th><th>Status</th><th></th></tr></thead><tbody>${X.sars.map((s) => { const l = left(s), p = pat(s.pid); return `<tr><td class="mono">${s.id}</td><td><b>${esc(p?.name || 'Unknown')}</b></td><td>${esc(s.type)}</td><td>${fd(s.received).slice(0, -5)}</td><td>${s.status === 'sent' ? '<span class="muted">Done</span>' : chip(l < 0 ? Math.abs(l) + ' days overdue' : l + ' days left', l < 0 ? 'red' : l < 7 ? 'orange' : 'green')}</td><td>${esc(sname(s.owner))}</td><td>${chip(SAR_ST[s.status][0], SAR_ST[s.status][1])}</td><td style="text-align:right;white-space:nowrap">${s.status !== 'sent' ? btn(({ new: 'Start', inprogress: 'Mark ready', ready: 'Mark sent' })[s.status], 'x-sar-next', `data-i="${s.id}"`, 'btn-accent') : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}
XACT['x-sar-next'] = (el) => { const s = X.sars.find((x) => x.id === el.dataset.i); s.status = ({ new: 'inprogress', inprogress: 'ready', ready: 'sent' })[s.status]; logAdmin('Data request: ' + SAR_ST[s.status][0], pat(s.pid)?.name || '', s.pid); save(); render(); toast(`${s.id}: ${SAR_ST[s.status][0].toLowerCase()}`); };
XACT['x-sar-add'] = () => modal({ title: 'Log a data request', ok: 'Log it', body: `<label class="f">Patient<select class="inp" name="pid">${patOptions('')}</select></label><label class="f">Type<select class="inp" name="type">${opts(['Subject access', 'Rectification', 'Erasure query', 'Restriction', 'Portability'].map((x) => [x, x]), '')}</select></label><label class="f">Owner<select class="inp" name="owner">${staffOptions(S.staff.find((s) => s.name === S.admin.name)?.id || '')}</select></label>`,
  onOk: (v) => { if (!v.pid) { toast('Choose a patient'); return false; } X.sars.unshift({ id: 'SAR-' + (2045 + X.sars.length), received: new Date().toISOString(), status: 'new', ...v }); save(); render(); toast('Request logged. The one-month clock has started.'); } });
function rAccess() {
  const q = U.alq.toLowerCase(), rows = X.alog.filter((a) => (U.al === 'all' || (U.al === 'flag' ? a.flag : a.action.toLowerCase().includes(U.al))) && (!q || [a.who, a.target, a.action].join(' ').toLowerCase().includes(q)));
  return `<div class="toolbar"><input class="inp" id="alq" data-xi="alq" placeholder="Search who, which record or what they did…" value="${esc(U.alq)}" style="max-width:340px"/>${seg([['all', 'All'], ['viewed', 'Viewed'], ['edited', 'Edited'], ['exported', 'Exported'], ['flag', 'Flagged', X.alog.filter((a) => a.flag).length]], U.al, 'x-al')}<span class="spacer"></span>${btn('Export CSV', 'x-al-csv', '', '', 'download')}</div>
  <div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Reason</th><th>Flag</th></tr></thead><tbody>${rows.slice(0, 150).map((a) => `<tr ${a.pid && pat(a.pid) ? `data-dpat="${a.pid}"` : ''}><td class="mono" style="font-size:12px;white-space:nowrap">${fdt(a.at)}</td><td><b>${esc(a.who)}</b> <span class="muted" style="font-size:12px">${esc(a.role)}</span></td><td>${esc(a.action)}</td><td>${esc(a.target)}</td><td class="muted">${esc(a.reason)}</td><td>${a.flag ? chip(esc(a.flag), 'red') : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
XACT['x-al'] = (el) => { U.al = el.dataset.k; render(); };
XACT['x-al-csv'] = () => csv('access-log.csv', [['when', 'who', 'role', 'action', 'record', 'reason', 'flag'], ...X.alog.map((a) => [a.at, a.who, a.role, a.action, a.target, a.reason, a.flag])]);
// log record views as they happen
document.addEventListener('click', (e) => { const el = e.target.closest?.('[data-ppat],[data-dpat]'); if (!el) return; const pid = el.dataset.dpat || el.dataset.ppat, p = pat(pid) || S.realPatients.find((x) => x.id === pid); if (!p) return; const l = X.alog[0]; if (l && l.pid === pid && l.who === S.admin.name && Date.now() - new Date(l.at) < 8000) return; X.alog.unshift({ id: uid('al'), at: new Date().toISOString(), who: S.admin.name, role: 'Admin', target: p.name, pid, action: 'Viewed record', reason: 'Administration', flag: '' }); save(); }, true);

// ================================================================ SETTINGS
const SW = [['#1d6b57', 'Nura green'], ['#0f9b8e', 'Teal'], ['#3b82f6', 'Blue'], ['#6d6afe', 'Violet'], ['#e2418b', 'Pink'], ['#f76b15', 'Orange']];
const sw = (on, act, data) => `<button class="switch ${on ? 'on' : ''}" data-act="${act}" ${data}></button>`;
function vSettings() {
  const s = X.settings, r = s.rules;
  const RL = [['autoRoute', 'Auto-route new requests', 'Send each triaged request straight to the suggested team'], ['urgentDuty', 'Send urgent requests to the duty GP', 'Anything the AI marks urgent skips the queue'], ['smsOnRoute', 'Text the patient when their request is routed', 'A short SMS saying who is looking at it'], ['oohMsg', 'Out-of-hours message', 'Tell patients checking in after closing what to do in an emergency'], ['consentBanner', 'Ask for consent before using the camera', 'Patients must agree before sharing photos or video']];
  return `<div class="x-two x-settings"><div style="display:grid;gap:16px;align-content:start">
  <div class="card x-form"><div class="card-h"><h3>Practice details</h3><span class="sub">shown on patient messages</span></div>${[['name', 'Practice name'], ['ods', 'ODS code'], ['phone', 'Phone'], ['email', 'Reply-to email'], ['address', 'Address']].map(([k, l]) => `<label class="f">${l}<input class="inp" data-xi="settings.${k}" value="${esc(s[k])}"/></label>`).join('')}</div>
  <div class="card x-form"><div class="card-h"><h3>Opening hours</h3></div><div class="x-hours">${s.hours.map((h, i) => `<div><b>${h[0]}</b><input class="inp" type="time" data-xi="settings.hours.${i}.1" value="${h[1]}" ${h[3] ? 'disabled' : ''}/><span>to</span><input class="inp" type="time" data-xi="settings.hours.${i}.2" value="${h[2]}" ${h[3] ? 'disabled' : ''}/><label class="x-cl"><input type="checkbox" data-xc="hrs-closed" data-i="${i}" ${h[3] ? 'checked' : ''}/> Closed</label></div>`).join('')}</div></div>
  <div class="card x-form"><div class="card-h"><h3>Your profile</h3></div><label class="f">Name<input class="inp" id="prof-name" value="${esc(S.admin.name)}"/></label><label class="f">Role title<input class="inp" id="prof-role" value="${esc(S.admin.role)}"/></label><div class="x-reply-foot">${btn('Save profile', 'x-profile', '', 'btn-accent')}</div></div></div>
  <div style="display:grid;gap:16px;align-content:start">
  <div class="card" style="padding:0;overflow:auto"><div class="card-h" style="padding:16px 18px 0"><h3>Appointment types</h3><span class="spacer" style="flex:1"></span>${btn('Add type', 'x-type-add', '', '', 'plus')}</div><table class="ptable"><thead><tr><th>Type</th><th>Minutes</th><th>Online booking</th><th></th></tr></thead><tbody>${s.types.map((t, i) => `<tr><td><input class="inp x-mini" data-xi="settings.types.${i}.name" value="${esc(t.name)}"/></td><td><input class="inp x-mini" type="number" min="5" max="120" step="5" style="width:80px" data-xi="settings.types.${i}.mins" value="${t.mins}"/></td><td>${sw(t.online, 'x-type-online', `data-i="${i}"`)}</td><td style="text-align:right">${ibtn('trash', 'x-type-del', `data-i="${i}"`, 'Remove', 'danger')}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><div class="card-h"><h3>Routing and triage rules</h3></div>${RL.map(([k, l, d]) => `<div class="x-set"><span><b>${l}</b><small>${d}</small></span>${sw(r[k], 'x-rule', `data-k="${k}"`)}</div>`).join('')}<div class="muted" style="font-size:12px;margin-top:10px">Response targets for each team are in <a href="#team" data-view="team" class="x-link">Team and rota</a>.</div></div>
  <div class="card x-form"><div class="card-h"><h3>Branding and templates</h3></div><label class="f">Email signature<textarea class="inp" rows="3" data-xi="settings.sig">${esc(s.sig)}</textarea></label><label class="f">Email footer<textarea class="inp" rows="2" data-xi="settings.footer">${esc(s.footer)}</textarea></label><div class="f">Accent colour<div class="x-swatches">${SW.map(([c, n]) => `<button class="${s.accent === c ? 'on' : ''}" style="background:${c}" title="${n}" data-act="x-accent" data-c="${c}"></button>`).join('')}</div></div></div>
  <div class="card"><div class="card-h"><h3>Demo data</h3></div><p class="muted" style="margin:0 0 12px;font-size:13px">The inbox, tasks, waiting list and other extras are sample data stored in this browser only. Reset to start fresh.</p>${btn('Reset demo data', 'x-reset', '', 'btn-danger', 'trash')}</div></div></div>`;
}
XACT['x-rule'] = (el) => { const r = X.settings.rules; r[el.dataset.k] = !r[el.dataset.k]; save(); render(); toast('Setting saved'); };
XACT['x-type-online'] = (el) => { const t = X.settings.types[+el.dataset.i]; t.online = !t.online; save(); render(); };
XACT['x-type-del'] = (el) => { X.settings.types.splice(+el.dataset.i, 1); save(); render(); };
XACT['x-type-add'] = () => modal({ title: 'Add appointment type', ok: 'Add', body: `<label class="f">Name<input class="inp" name="name" placeholder="e.g. Contraception review"/></label><label class="f">Minutes<input class="inp" type="number" name="mins" value="15" min="5" step="5"/></label>`, onOk: (v) => { if (!v.name.trim()) { toast('Enter a name'); return false; } X.settings.types.push({ id: uid('ty'), name: v.name.trim(), mins: +v.mins || 10, online: false }); save(); render(); toast('Type added'); } });
const applyAccent = () => { const c = X.settings.accent; if (!c || c === '#1d6b57') document.documentElement.style.removeProperty('--accent'); else document.documentElement.style.setProperty('--accent', c); };
XACT['x-accent'] = (el) => { X.settings.accent = el.dataset.c; applyAccent(); save(); render(); toast('Accent colour updated'); };
XACT['x-profile'] = () => { const n = $('#prof-name').value.trim() || S.admin.name, r = $('#prof-role').value.trim() || S.admin.role; S.admin = { name: n, role: r }; try { localStorage.setItem('fl_admin', JSON.stringify(S.admin)); } catch {} $('#me-name').textContent = n; $('#me-title').textContent = r; $('#me-av').textContent = NA.initials(n); toast('Profile saved'); };
XACT['x-reset'] = () => modal({ title: 'Reset demo data?', sub: 'This clears everything you added here and restores the sample data. Staff changes are not affected.', ok: 'Reset', body: '', onOk: () => { X = seed(); save(); applyAccent(); render(); toast('Demo data reset'); } });

// ================================================================ NOTIFICATION BELL
function notifs() {
  const out = [], un = NA.S.cases.filter((c) => NA.openCases().includes(c) && c.status !== 'intake' && !c.assignment), urgent = un.filter((c) => ['emergency', 'urgent'].includes(NA.urg(c)));
  if (urgent.length) out.push({ k: 'urgent', n: urgent.length, ic: 'pulse', c: 'var(--red)', t: `${urgent.length} urgent request${urgent.length > 1 ? 's' : ''} not routed`, s: urgent[0].patient?.name || '', v: 'tickets' });
  if (un.length - urgent.length > 0) out.push({ k: 'unrouted', n: un.length - urgent.length, ic: 'ticket', c: 'var(--orange)', t: `${un.length - urgent.length} request${un.length - urgent.length > 1 ? 's' : ''} waiting to be routed`, s: 'Open Requests to route them', v: 'tickets' });
  const ur = unreadN(); if (ur) out.push({ k: 'inbox', n: ur, ic: 'inbox', c: 'var(--blue)', t: `${ur} unread patient message${ur > 1 ? 's' : ''}`, s: X.threads.find((t) => t.unread)?.subject || '', v: 'inbox' });
  const inv = S.staff.filter((s) => s.status === 'invited').length; if (inv) out.push({ k: 'invites', n: inv, ic: 'userplus', c: 'var(--amber)', t: `${inv} staff invite${inv > 1 ? 's' : ''} pending`, s: 'Waiting for them to accept', v: 'staffroles', tab: 'people' });
  const lv = X.leave.filter((l) => l.status === 'pending').length + X.swaps.filter((l) => l.status === 'pending').length; if (lv) out.push({ k: 'leave', n: lv, ic: 'cal', c: 'var(--violet)', t: `${lv} leave or swap request${lv > 1 ? 's' : ''} to approve`, s: '', v: 'staffroles', tab: 'leave' });
  const od = X.tasks.filter(isOver).length; if (od) out.push({ k: 'tasks', n: od, ic: 'tasks', c: 'var(--red)', t: `${od} overdue task${od > 1 ? 's' : ''}`, s: X.tasks.find(isOver)?.title || '', v: 'tasks' });
  const fs = X.slots.filter((s) => s.status === 'open').length; if (fs) out.push({ k: 'slots', n: fs, ic: 'clock', c: 'var(--green)', t: `${fs} free slot${fs > 1 ? 's' : ''} to offer from the waiting list`, s: '', v: 'waiting', tab: 'slots' });
  const sd = X.sars.filter((s) => s.status !== 'sent' && (new Date(s.received).getTime() + 26 * 864e5) < Date.now()).length; if (sd) out.push({ k: 'sar', n: sd, ic: 'shield', c: 'var(--red)', t: `${sd} data request${sd > 1 ? 's' : ''} due within days`, s: 'One-month limit', v: 'reports', tab: 'sars' });
  return out;
}
function bellInit() {
  if ($('#bell')) return;
  const b = document.createElement('button'); b.className = 'icon-btn'; b.id = 'bell'; b.title = 'Notifications'; b.innerHTML = ic('bell') + '<span class="x-dot" hidden></span>'; $('#theme').before(b);
  const pop = document.createElement('div'); pop.id = 'bell-pop'; pop.hidden = true; document.body.appendChild(pop);
  b.onclick = (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; if (!pop.hidden) drawBell(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#bell-pop') && !e.target.closest('#bell')) pop.hidden = true; });
  setInterval(updateBell, 2500); updateBell();
}
const unseen = () => notifs().filter((n) => (X.seen[n.k] ?? -1) !== n.n);
function updateBell() { const n = unseen().length, d = $('#bell .x-dot'); if (d) { d.hidden = !n; d.textContent = n || ''; } }
function drawBell() { const list = notifs(), pop = $('#bell-pop'), us = new Set(unseen().map((n) => n.k)); pop.innerHTML = `<div class="x-bp-h"><b>Notifications</b>${list.length ? `<button data-act="x-bell-read">Mark all read</button>` : ''}</div>${list.map((n) => `<button class="x-bp-i ${us.has(n.k) ? 'new' : ''}" data-act="x-bell-go" data-k="${n.k}"><span style="color:${n.c}">${ic(n.ic)}</span><div><b>${esc(n.t)}</b>${n.s ? `<small>${esc(n.s)}</small>` : ''}</div></button>`).join('') || '<div class="x-none" style="padding:22px">You are all caught up</div>'}`; }
XACT['x-bell-read'] = () => { notifs().forEach((n) => { X.seen[n.k] = n.n; }); save(); updateBell(); drawBell(); };
XACT['x-bell-go'] = (el) => { const n = notifs().find((x) => x.k === el.dataset.k); if (!n) return; X.seen[n.k] = n.n; save(); $('#bell-pop').hidden = true; if (n.tab) ({ staffroles: () => (U.st = n.tab), waiting: () => (U.wt = n.tab), reports: () => (U.rt = n.tab) })[n.v]?.(); go(n.v); updateBell(); };

// ================================================================ events: inputs and selects
const setPath = (o, path, v) => { const k = path.split('.'); let t = o; for (let i = 0; i < k.length - 1; i++) t = t[k[i]] ?? (t[k[i]] = {}); t[k.at(-1)] = v; };
document.addEventListener('input', (e) => {
  const t = e.target, path = t.dataset?.xi; if (!path) return;
  let v = t.value; if (/\.mins$/.test(path)) v = +v || 0;
  const root = path.startsWith('settings.') ? X : U; setPath(root, path, v);
  if (root === X) { save(); return; }
  if (t.dataset.xlive) { LIVE[1](); return; }
  const pos = t.selectionStart; render(); const n = $(`[data-xi="${path}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} }
});
const XCH = {
  srole: (t) => { U.srole = t.value; render(); }, sstat: (t) => { U.sstat = t.value; render(); }, tfo: (t) => { U.tfo = t.value; render(); },
  'staff-role': async (t) => { const s = sById(t.dataset.i); await api('/api/staff/' + s.id, 'PATCH', { roleKey: t.value }); await loadStaff(); logAdmin('Changed access role to ' + X.roles[t.value].label, s.name); render(); toast(`${s.name} is now ${X.roles[t.value].label}`); },
  perm: (t) => { const r = X.roles[t.dataset.r], p = t.dataset.p; r.perms = t.checked ? [...new Set([...r.perms, p])] : r.perms.filter((x) => x !== p); save(); toast(`${r.label}: ${t.checked ? 'allowed' : 'removed'}`); },
  'thread-assign': (t) => { const th = X.threads.find((x) => x.id === t.dataset.i); th.assignee = t.value; save(); render(); toast(t.value ? `Assigned to ${sname(t.value)}` : 'Unassigned'); },
  canned: (t) => { const th = X.threads.find((x) => x.id === U.it), tp = X.tpls.find((x) => x.id === t.value); if (!th || !tp) return; (U.draft ||= {})[th.id] = merge(tp.body, pat(th.pid)); render(); $('#x-reply')?.focus(); },
  'c-pid': (t) => { U.c.pid = t.value; render(); },
  'c-tpl': (t) => { const tp = X.tpls.find((x) => x.id === t.value); U.c.tpl = t.value; if (tp) { U.c.subject = tp.subject; U.c.body = tp.body; } render(); },
  'b-sex': (t) => { U.b.sex = t.value; render(); }, 'b-area': (t) => { U.b.area = t.value; render(); }, 'b-gp': (t) => { U.b.gp = t.value; render(); }, 'b-ltc': (t) => { U.b.ltc = !!t.value; render(); },
  'b-tpl': (t) => { const tp = X.tpls.find((x) => x.id === t.value); U.b.tpl = t.value; if (tp) { U.b.subject = tp.subject; U.b.body = tp.body; } render(); },
  'rb-ds': (t) => { U.rb = { ds: t.value, by: Object.keys(DS[t.value].by)[0] }; render(); }, 'rb-by': (t) => { U.rb.by = t.value; render(); },
  'hrs-closed': (t) => { const h = X.settings.hours[+t.dataset.i]; h[3] = t.checked; if (t.checked) { h[1] = ''; h[2] = ''; } else { h[1] = '08:00'; h[2] = '18:30'; } save(); render(); },
};
document.addEventListener('change', (e) => { const f = XCH[e.target.dataset?.xc]; if (f) f(e.target); });

// ================================================================ register the pages
const reg = (key, label, icon, group, view, sub, badge) => { VIEWS.push([key, label, icon, group]); EXT[key] = { render: view, sub, badge }; };
const nb = (n, cls = '') => (n ? `<span class="badge ${cls}">${n}</span>` : '');
reg('inbox', 'Inbox', 'inbox', 'Communication', vInbox, () => `${X.threads.filter((t) => t.status !== 'done').length} open conversations · ${unreadN()} unread`, () => nb(unreadN(), 'live'));
reg('messages', 'Messages', 'mail', null, vMessages, () => 'Send emails and texts to one patient or many', () => '');
reg('tasks', 'Tasks', 'tasks', 'Practice', vTasks, () => `${X.tasks.filter((t) => t.status !== 'done').length} open · ${X.tasks.filter(isOver).length} overdue`, () => nb(X.tasks.filter(isOver).length, 'red'));
reg('waiting', 'Waiting list', 'clock', null, vWaiting, () => `${X.wait.length} waiting · ${X.slots.filter((s) => s.status === 'open').length} free slots to offer`, () => nb(X.slots.filter((s) => s.status === 'open').length));
reg('staffroles', 'Staff & roles', 'userplus', null, vStaffRoles, () => `${S.staff.filter((s) => s.status !== 'invited').length} staff · ${S.staff.filter((s) => s.status === 'invited').length} invites pending`, () => nb(S.staff.filter((s) => s.status === 'invited').length, 'live'));
reg('reports', 'Reports', 'report', 'Insight and admin', vReports, () => 'Build reports, track triage performance and handle data requests', () => '');
reg('settings', 'Settings', 'gear', null, vSettings, () => `${X.settings.name} · hours, appointment types and rules`, () => '');
if (!X.dna) X.dna = {}; if (!X.seen) X.seen = {};
applyAccent(); bellInit();
