// Admin dashboard: every request, routing to the right team or professional, team workload, staff, audit trail.
import { $, $$, esc, api, patch, events, toast, URGENCY, timeAgo } from './common.js';

const A = { cases: [], teams: {}, staff: [], loads: {}, view: 'requests', filter: 'unassigned', team: '', q: '', selected: null, form: {} };
const me = (() => { try { return JSON.parse(localStorage.getItem('fl_admin') || 'null'); } catch { return null; } })() || { name: 'Sam Patel' };
const ini = (n) => String(n || '?').replace(/^Dr\.?\s+/i, '').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
const urgOf = (c) => (c.emergencyFlag ? 'emergency' : c.triage?.status === 'done' ? c.triage.urgency : null);
const isOpen = (c) => c.status !== 'intake' && !['replied', 'closed'].includes(c.status);
const waitMin = (c) => Math.round((Date.now() - new Date(c.submittedAt || c.createdAt)) / 60000);
const fmtWait = (m) => (m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d`);
const RANK = { emergency: 0, urgent: 1, routine: 2, self_care: 3 };
const teamLabel = (t) => A.teams[t]?.label || t;
const teamIcon = (t) => A.teams[t]?.icon || '•';

init();
async function init() {
  $('#me-name').textContent = me.name; $('#me-av').textContent = ini(me.name); $('#me-name').nextElementSibling.textContent = `${me.role || 'Practice manager'} · full access`;
  await Promise.all([loadCases(), loadStaff()]);
  $('#f-team').innerHTML = `<option value="">All teams</option>${Object.entries(A.teams).map(([k, t]) => `<option value="${k}">${t.icon} ${esc(t.label)}</option>`).join('')}`;
  $('#as-team').innerHTML = Object.entries(A.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => `<option value="${k}">${t.icon} ${esc(t.label)}</option>`).join('');
  $('#nav').onclick = (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) setView(v); };
  $('#f-team').onchange = (e) => { A.team = e.target.value; renderList(); };
  $('#f-q').oninput = (e) => { A.q = e.target.value.toLowerCase(); renderList(); };
  $('#auto-route').onclick = autoRoute;
  $('#add-staff').onsubmit = addStaff;
  const h = location.hash.slice(1); if (h && A.cases.some((c) => c.id === h)) { A.selected = h; A.filter = 'all'; }
  render();
  events({ case: onCase, staff: () => loadStaff().then(render), reset: () => location.reload(), notify: () => {} });
  setInterval(() => { renderKpis(); renderList(); }, 30000);
}
async function loadCases() { A.cases = await api('/api/cases'); }
async function loadStaff() { const r = await api('/api/staff'); A.teams = r.teams; A.staff = r.staff; A.loads = r.loads; }
function onCase(c) {
  const i = A.cases.findIndex((x) => x.id === c.id);
  if (i >= 0) A.cases[i] = c; else A.cases.unshift(c);
  A.loads = {}; for (const x of A.cases) if (x.assignment?.staffId && isOpen(x)) A.loads[x.assignment.staffId] = (A.loads[x.assignment.staffId] || 0) + 1;
  render();
}
function setView(v) {
  A.view = v;
  $$('#nav .tab').forEach((t) => t.classList.toggle('on', t.dataset.v === v));
  $$('.view').forEach((s) => s.classList.toggle('hidden', s.id !== `v-${v}`));
  render();
}
function render() {
  const un = A.cases.filter((c) => isOpen(c) && !c.assignment).length;
  $('#nav [data-v=requests]').innerHTML = `Requests${un ? `<span class="n">${un}</span>` : ''}`;
  if (A.view === 'requests') { renderKpis(); renderList(); renderSide(); }
  if (A.view === 'teams') renderBoard();
  if (A.view === 'staff') renderStaff();
  if (A.view === 'activity') renderActivity();
}

// ------------------------------------------------------------------ requests
function renderKpis() {
  const open = A.cases.filter(isOpen);
  const un = open.filter((c) => !c.assignment);
  const hot = open.filter((c) => ['emergency', 'urgent'].includes(urgOf(c)));
  const waits = open.map(waitMin).sort((a, b) => a - b);
  const today = new Date().toDateString();
  const moves = A.cases.flatMap((c) => c.routing || []).filter((r) => new Date(r.at).toDateString() === today);
  patch($('#kpis'), `
    <div class="kpi"><small>Open requests</small><b>${open.length}</b><span>${A.cases.filter((c) => c.status === 'intake').length} still talking to Steve</span></div>
    <div class="kpi ${un.length ? 'warn' : ''}"><small>Unassigned</small><b>${un.length}</b><span>${un.length ? 'waiting for a team' : 'all routed ✓'}</span></div>
    <div class="kpi ${hot.length ? 'bad' : ''}"><small>Urgent / emergency</small><b>${hot.length}</b><span>${hot.filter((c) => !c.assignment).length} not yet assigned</span></div>
    <div class="kpi"><small>Median wait</small><b>${waits.length ? fmtWait(waits[Math.floor(waits.length / 2)]) : '—'}</b><span>since the request came in</span></div>
    <div class="kpi"><small>Transfers today</small><b>${moves.length}</b><span>${moves.filter((m) => m.auto).length} auto-routed</span></div>`);
}
function filtered() {
  const F = {
    unassigned: (c) => isOpen(c) && !c.assignment,
    open: isOpen,
    urgent: (c) => isOpen(c) && ['emergency', 'urgent'].includes(urgOf(c)),
    done: (c) => ['replied', 'closed'].includes(c.status),
    all: () => true,
  };
  return A.cases.filter(F[A.filter])
    .filter((c) => !A.team || (c.assignment?.team || c.suggestedRoute?.team) === A.team)
    .filter((c) => !A.q || `${c.patient?.name} ${c.intake?.chief_complaint} ${c.id} ${c.assignment?.staffName || ''}`.toLowerCase().includes(A.q))
    .sort((a, b) => (RANK[urgOf(a)] ?? 2.5) - (RANK[urgOf(b)] ?? 2.5) || waitMin(b) - waitMin(a));
}
function renderList() {
  const counts = { unassigned: 0, open: 0, urgent: 0, done: 0, all: A.cases.length };
  for (const c of A.cases) { if (isOpen(c)) { counts.open++; if (!c.assignment) counts.unassigned++; if (['emergency', 'urgent'].includes(urgOf(c))) counts.urgent++; } else if (c.status !== 'intake') counts.done++; }
  patch($('#fchips'), [['unassigned', 'Unassigned'], ['open', 'All open'], ['urgent', 'Urgent'], ['done', 'Done'], ['all', 'Everything']].map(([k, l]) => `<button class="${A.filter === k ? 'on' : ''}" data-f="${k}">${l}<i>${counts[k]}</i></button>`).join(''));
  $$('#fchips [data-f]').forEach((b) => (b.onclick = () => { A.filter = b.dataset.f; renderList(); }));
  const un = counts.unassigned;
  $('#auto-route').disabled = !un; $('#auto-route').textContent = `⚡ Auto-route ${un || ''} unassigned`.replace('  ', ' ');
  const list = filtered();
  if (!A.selected || !A.cases.some((c) => c.id === A.selected)) { A.selected = list[0]?.id || null; renderSide(); }
  const html = list.map((c) => {
    const u = urgOf(c), a = c.assignment, s = c.suggestedRoute;
    return `<button class="rq ${c.id === A.selected ? 'on' : ''}" data-id="${c.id}" style="--c:${u ? `var(--${u})` : 'var(--line-2)'}">
      <span class="bar"></span>
      <span class="m"><b>${esc(c.patient?.name || 'Patient')}</b> <span class="dim" style="font-size:12.5px">${esc([c.patient?.age, c.patient?.sex?.[0]?.toUpperCase()].filter(Boolean).join(' '))} · ${c.id}</span>
        <span class="cc">${esc(c.intake?.chief_complaint || (c.status === 'intake' ? 'Talking to Steve now…' : 'No complaint recorded'))}</span>
        <span class="meta">${a ? `<span class="tm">${teamIcon(a.team)} ${esc(a.staffName || teamLabel(a.team))}</span>` : s ? `<span class="tm none">Unassigned</span><span class="tm sug">→ ${teamIcon(s.team)} ${esc(A.teams[s.team]?.short || s.team)}</span>` : '<span class="tm none">Unassigned</span>'}${a?.priority === 'urgent' ? '<span class="tm" style="background:#fdecec;color:#a12a2a">Priority</span>' : ''}${(c.media || []).length ? `<span class="tm sug">📷 ${c.media.length}</span>` : ''}</span></span>
      <span class="r">${u ? `<span class="urg-badge" style="--c:var(--${u})">${URGENCY[u].label}</span>` : `<span class="pill">${c.status === 'intake' ? 'Live' : 'Triaging'}</span>`}<span class="wait">${['replied', 'closed'].includes(c.status) ? 'done' : `waiting ${fmtWait(waitMin(c))}`}</span></span>
    </button>`;
  }).join('') || '<div class="empty">Nothing here. 🎉</div>';
  if (patch($('#rq-list'), html)) $$('#rq-list .rq').forEach((b) => (b.onclick = () => { A.selected = b.dataset.id; A.form = {}; renderList(); renderSide(); }));
}

function renderSide() {
  const el = $('#side');
  const c = A.cases.find((x) => x.id === A.selected);
  if (!c) { patch(el, '<div class="card empty">Select a request to see it and route it.</div>'); return; }
  const i = c.intake || {}, u = urgOf(c), a = c.assignment, s = c.suggestedRoute;
  const F = A.form.caseId === c.id ? A.form : (A.form = { caseId: c.id, team: a?.team || s?.team || 'gp', staffId: a?.staffId || (a ? '' : s?.staffId) || 'auto', priority: a?.priority || (u === 'urgent' || u === 'emergency' ? 'urgent' : 'routine'), note: '' });
  const staffIn = A.staff.filter((x) => x.team === (F.team === 'urgent_care' ? 'duty_gp' : F.team) && x.active !== false);
  const q = c.research?.quick;
  const pidOf = c.patientId || `${String(c.patient?.name || 'patient').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${c.patient?.age || 'na'}`;
  const html = `
    <div class="card">
      <div class="pt-head"><div class="pt-av">${esc(ini(c.patient?.name))}</div><div style="flex:1;min-width:0"><h2>${esc(c.patient?.name)}</h2><div class="sub">${esc([c.patient?.age && `${c.patient.age}`, c.patient?.sex, c.patient?.phone && `📞 ${c.patient.phone}`].filter(Boolean).join(' · '))} · ${c.id}</div></div>${u ? `<span class="urg-badge" style="--c:var(--${u})">${URGENCY[u].label}</span>` : ''}</div>
      ${c.emergencyFlag ? `<div class="emer" style="margin-top:12px"><b>Red flag:</b> ${esc(c.emergencyFlag.reason)}</div>` : ''}
      <div class="d-cc">${esc(i.chief_complaint || 'No complaint recorded')}</div>
      ${i.summary ? `<p class="d-sum">${esc(i.summary.slice(0, 260))}${i.summary.length > 260 ? '…' : ''}</p>` : ''}
      <div class="d-facts"><div><small>Started</small>${esc(i.onset || '—')}</div><div><small>Severity</small>${i.severity !== undefined ? `${i.severity}/10` : '—'}</div><div class="${i.allergies && !/^(none|no)/i.test(i.allergies) ? 'warn' : ''}"><small>Allergies</small>${esc(i.allergies || '—')}</div></div>
      ${(c.media || []).length ? `<div class="d-photos">${c.media.map((m) => (m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline></video>` : `<img src="${m.url}" alt="">`)).join('')}</div>` : ''}
      ${q ? `<div class="research-mini"><small>Research brief · Parallel</small><div style="margin-top:3px">${esc(q.summary || '')}</div>${(q.differentials || []).slice(0, 2).map((d) => `<div style="margin-top:4px">• <b>${esc(d.condition)}</b> <span class="dim">(${esc(d.likelihood)})</span></div>`).join('')}</div>` : ''}
      <div class="d-links"><a class="btn btn-sm" href="/doctor#${c.id}" target="_blank">Open in GP console →</a><a class="btn btn-sm btn-ghost" href="/doctor#patient=${encodeURIComponent(pidOf)}" target="_blank">Patient record</a></div>
    </div>

    <div class="card">
      <div class="card-title">Route this request</div>
      ${a ? `<div class="cur"><span style="font-size:20px">${teamIcon(a.team)}</span><div style="flex:1"><b>With ${esc(a.staffName || a.teamLabel)}</b><div class="dim" style="font-size:12.5px">${esc(a.teamLabel)}${a.staffRole ? ` · ${esc(a.staffRole)}` : ''} · ${a.auto ? 'auto-routed' : `by ${esc(a.by)}`} ${timeAgo(a.at)}</div></div></div>` : ''}
      ${s && !(a && a.team === s.team) ? `<div class="sug-card"><span class="ic">${teamIcon(s.team)}</span><div style="flex:1"><b>Suggested: ${esc(teamLabel(s.team))}${s.staffName ? ` · ${esc(s.staffName)}` : ''}<span class="conf">${esc(s.confidence)}</span></b><span>${esc(s.why)}</span></div><button class="btn btn-accent btn-sm" data-accept>${a ? 'Move' : 'Accept'}</button></div>` : ''}
      <span class="lbl">${a ? 'Transfer to' : 'Or choose a team'}</span>
      <div class="team-grid">${Object.entries(A.teams).map(([k, t]) => { const load = A.staff.filter((x) => x.team === k).reduce((n, x) => n + (A.loads[x.id] || 0), 0); return `<button data-team="${k}" class="${F.team === k ? 'on' : ''} ${s?.team === k ? 'sugg' : ''}">${t.icon} ${esc(t.short)}<span class="ld">${load || ''}</span></button>`; }).join('')}</div>
      <div class="dim" style="font-size:12.5px;margin-top:8px">${esc(A.teams[F.team]?.desc || '')} · ${esc(A.teams[F.team]?.sla || '')}</div>
      <span class="lbl">Professional</span>
      <div class="tf-row"><select id="tf-staff"><option value="auto" ${F.staffId === 'auto' ? 'selected' : ''}>Next available (lowest caseload)</option><option value="" ${F.staffId === '' ? 'selected' : ''}>Team inbox (anyone in the team)</option>${staffIn.map((x) => `<option value="${x.id}" ${F.staffId === x.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.role)} · ${A.loads[x.id] || 0} open</option>`).join('')}</select>
        <div class="prio" id="tf-prio">${[['routine', 'Routine'], ['soon', 'Soon'], ['urgent', 'Priority']].map(([k, l]) => `<button data-p="${k}" class="${F.priority === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <textarea class="tf-note" id="tf-note" placeholder="Note for the receiving team (optional), e.g. patient prefers a phone call">${esc(F.note)}</textarea>
      <button class="btn btn-primary" id="tf-go" style="width:100%;margin-top:10px">${a ? 'Transfer' : 'Assign'} to ${esc(A.teams[F.team]?.short || '')} →</button>
      ${(c.routing || []).length ? `<span class="lbl">History</span><div class="hist">${[...c.routing].reverse().map((r) => `<div><span><b>${r.from ? `${esc(A.teams[r.from.team]?.short || r.from.team)} → ` : ''}${esc(r.to.staffName || teamLabel(r.to.team))}</b>${r.note ? ` · ${esc(r.note)}` : ''}<small>${r.auto ? 'Auto-routed' : esc(r.by)} · ${timeAgo(r.at)}</small></span></div>`).join('')}</div>` : ''}
    </div>`;
  if (patch(el, html)) bindSide(c);
}
function bindSide(c) {
  const F = A.form;
  $$('#side [data-team]').forEach((b) => (b.onclick = () => { F.team = b.dataset.team; F.staffId = 'auto'; F.note = $('#tf-note').value; renderSide(); }));
  $('#tf-staff').onchange = (e) => (F.staffId = e.target.value);
  $$('#tf-prio [data-p]').forEach((b) => (b.onclick = () => { F.priority = b.dataset.p; $$('#tf-prio [data-p]').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#tf-note').oninput = (e) => (F.note = e.target.value);
  $('#tf-go').onclick = () => assign(c, { team: F.team, staffId: F.staffId, priority: F.priority, note: F.note });
  const acc = $('#side [data-accept]');
  if (acc) acc.onclick = () => assign(c, { team: c.suggestedRoute.team, staffId: c.suggestedRoute.staffId || 'auto', priority: F.priority, note: F.note || c.suggestedRoute.why });
}
async function assign(c, body) {
  try {
    const r = await api(`/api/cases/${c.id}/assign`, { json: { ...body, by: me.name, role: 'admin' } });
    toast({ title: `${c.patient.name} → ${r.assignment.staffName || r.assignment.teamLabel}`, body: r.assignment.teamLabel, icon: '✓' });
    A.form = {}; onCase(r);
    if (A.filter === 'unassigned') { const next = filtered()[0]; if (next) { A.selected = next.id; renderList(); renderSide(); } }
  } catch (e) { toast({ title: 'Transfer failed', body: e.message, kind: 'emergency' }); }
}
async function autoRoute() {
  const b = $('#auto-route'); b.disabled = true;
  try { const r = await api('/api/admin/auto-route', { json: { by: me.name } }); toast({ title: `${r.routed} request${r.routed === 1 ? '' : 's'} routed`, body: 'Each went to the suggested team, to whoever has the lowest caseload.', icon: '⚡' }); await loadCases(); await loadStaff(); A.filter = 'open'; render(); }
  catch (e) { toast({ title: 'Auto-route failed', body: e.message, kind: 'emergency' }); b.disabled = false; }
}

// ------------------------------------------------------------------ teams board (drag to transfer)
function renderBoard() {
  const open = A.cases.filter(isOpen);
  const cols = [['_un', { label: 'Unassigned', icon: '📥', sla: 'Needs routing' }], ...Object.entries(A.teams)];
  const html = cols.map(([k, t]) => {
    const items = open.filter((c) => (k === '_un' ? !c.assignment : c.assignment?.team === k)).sort((a, b) => (RANK[urgOf(a)] ?? 2.5) - (RANK[urgOf(b)] ?? 2.5));
    const members = A.staff.filter((s) => s.team === k && s.active !== false);
    return `<div class="col" data-col="${k}"><div class="col-h"><span style="font-size:18px">${t.icon}</span><div><b>${esc(t.label)}</b><small>${esc(t.sla || '')}</small></div><span class="c">${items.length}</span></div>
      ${items.map((c) => { const u = urgOf(c); return `<div class="bc" draggable="true" data-id="${c.id}" style="--c:${u ? `var(--${u})` : 'var(--line-2)'}"><b>${esc(c.patient?.name)}</b><span>${esc(c.intake?.chief_complaint || '—')}</span><small>${c.assignment?.staffName ? esc(c.assignment.staffName) + ' · ' : ''}${fmtWait(waitMin(c))} waiting</small></div>`; }).join('') || '<div class="dim" style="font-size:12.5px;padding:6px">Drop requests here</div>'}
      ${members.length ? `<div class="members">${members.map((m) => `${esc(m.name)} <span class="dim">(${A.loads[m.id] || 0})</span>`).join(' · ')}</div>` : ''}</div>`;
  }).join('');
  if (patch($('#board'), html)) {
    $$('#board .bc').forEach((el) => (el.ondragstart = (e) => { e.dataTransfer.setData('text/plain', el.dataset.id); e.dataTransfer.effectAllowed = 'move'; }));
    $$('#board .col').forEach((col) => {
      col.ondragover = (e) => { if (col.dataset.col === '_un') return; e.preventDefault(); col.classList.add('over'); };
      col.ondragleave = () => col.classList.remove('over');
      col.ondrop = (e) => { e.preventDefault(); col.classList.remove('over'); const c = A.cases.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (c && c.assignment?.team !== col.dataset.col) assign(c, { team: col.dataset.col, staffId: 'auto', note: 'Moved on the team board' }); };
    });
  }
}

// ------------------------------------------------------------------ staff
function renderStaff() {
  const max = Math.max(4, ...Object.values(A.loads));
  const rows = [...A.staff].sort((a, b) => Object.keys(A.teams).indexOf(a.team) - Object.keys(A.teams).indexOf(b.team));
  const html = `<thead><tr><th>Name</th><th>Team</th><th>Open caseload</th><th>On today</th></tr></thead><tbody>${rows.map((s) => {
    const n = A.loads[s.id] || 0;
    return `<tr style="${s.active === false ? 'opacity:.5' : ''}"><td><b>${esc(s.name)}</b><div class="dim" style="font-size:12.5px">${esc(s.role)}</div></td>
      <td><select data-team-of="${s.id}" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);font:inherit;font-size:13px">${Object.entries(A.teams).filter(([k]) => k !== 'urgent_care').map(([k, t]) => `<option value="${k}" ${s.team === k ? 'selected' : ''}>${t.icon} ${esc(t.label)}</option>`).join('')}</select></td>
      <td><div class="load"><span class="b"><i class="${n >= 4 ? 'hi' : ''}" style="width:${(n / max) * 100}%"></i></span><b>${n}</b></div></td>
      <td><button class="tgl ${s.active !== false ? 'on' : ''}" data-active="${s.id}" aria-label="Toggle"></button></td></tr>`;
  }).join('')}</tbody>`;
  if (patch($('#staff-tbl'), html)) {
    $$('#staff-tbl [data-team-of]').forEach((x) => (x.onchange = () => api(`/api/staff/${x.dataset.teamOf}`, { method: 'PATCH', json: { team: x.value } }).then(() => toast({ title: 'Team updated', icon: '✓' }))));
    $$('#staff-tbl [data-active]').forEach((x) => (x.onclick = () => { const s = A.staff.find((y) => y.id === x.dataset.active); api(`/api/staff/${s.id}`, { method: 'PATCH', json: { active: s.active === false } }); }));
  }
}
async function addStaff(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  try { await api('/api/staff', { json: Object.fromEntries(f) }); e.target.reset(); toast({ title: 'Team member added', icon: '✓' }); }
  catch (err) { toast({ title: 'Could not add', body: err.message, kind: 'emergency' }); }
}

// ------------------------------------------------------------------ activity
function renderActivity() {
  const rows = A.cases.flatMap((c) => (c.routing || []).map((r) => ({ ...r, c }))).sort((a, b) => new Date(b.at) - new Date(a.at));
  patch($('#activity'), rows.length ? rows.slice(0, 200).map((r) => `<div class="act"><time>${new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
    <div><b>${esc(r.c.patient?.name)}</b> <span class="dim">${r.c.id}</span> · ${esc(r.c.intake?.chief_complaint || '')}<div class="who">${r.from ? `${esc(r.from.staffName || teamLabel(r.from.team))} → ` : 'Assigned to '}<b>${esc(r.to.staffName || teamLabel(r.to.team))}</b> (${esc(teamLabel(r.to.team))})${r.note ? ` · “${esc(r.note)}”` : ''}</div></div>
    <span class="pill ${r.auto ? '' : 'ok'}">${r.auto ? '⚡ Auto' : esc(r.by)}</span></div>`).join('') : '<div class="empty">No transfers yet. Route a request and it will appear here.</div>');
}
