import { $, $$, esc, api, patch, events, URGENCY, URGENCY_ORDER, timeAgo, firstName, pct, hostOf, sevMeter, toast, chime, avatarSvg } from './common.js';

const D = { config: null, doctor: null, cases: [], selected: null, filter: 'open', fresh: new Set(), composerFor: null, tab: 'history', qr: [],
  view: 'today', patients: [], profile: null, profileId: null, psearch: '', logFilter: 'all', openVisits: new Set() };
const RANK = { emergency: 0, urgent: 1, routine: 2, self_care: 3 };

init();
async function init() {
  D.config = await api('/api/config');
  D.doctor = D.config.doctor;
  D.cases = await api('/api/cases');
  $('#app-name').textContent = D.config.appName || 'Nura Health';
  $('#date').textContent = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  renderSys(); renderMe();
  setInterval(() => {
    renderList();
    if (D.cases.find((c) => c.id === D.selected)?.status === 'intake') renderDetail(); // live → stopped transition
  }, 15000);
  $('#tabs').onclick = (e) => { const f = e.target.closest('[data-f]')?.dataset.f; if (!f) return; D.filter = f; $$('#tabs .tab').forEach((t) => t.classList.toggle('on', t.dataset.f === f)); renderList(); };
  $('#me').onclick = openTwin;
  $('#nav').onclick = (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) setView(v); };
  $('#psearch-in').oninput = (e) => { D.psearch = e.target.value.toLowerCase(); renderPatients(); };
  $('#sys').onclick = runCheck;
  const fromHash = location.hash.slice(1);
  if (fromHash.startsWith('patient=')) openProfile(decodeURIComponent(fromHash.slice(8)));
  else if (fromHash && D.cases.some((c) => c.id === fromHash)) select(fromHash);
  else { const first = sorted().find((c) => !c.seed && isOpen(c)) || sorted()[0]; if (first) select(first.id); }
  renderList();
  loadTeams().then(renderList);
  events({ staff: () => loadTeams(), case: onCase, notify: onNotify, patient: (x) => { refreshPatients(); if (x?.id) reloadAppts(x.id); }, reset: () => location.reload() });
  if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', () => Notification.requestPermission(), { once: true });
}

// ============================================================ top bar
function renderSys() {
  const c = D.config;
  const all = c.voiceAgent && c.parallel && c.veed;
  $('#sys').className = `pill sys ${all ? 'ok' : 'warn'}`;
  $('#sys').innerHTML = `<span class="dot"></span>${all ? 'All systems live' : 'Demo mode'}`;
}
function faceHtml(doc = D.doctor) {
  return doc.photoUrl ? `<img src="${doc.photoUrl}" alt="">` : avatarSvg(doc.name, 225);
}
function renderMe() {
  const d = D.doctor;
  $('#me').innerHTML = `<div class="av">${faceHtml(d)}</div><div><b>${esc(d.name)}</b><span>${d.voiceCloned && d.photoUrl ? 'AI twin ready ✓' : 'Set up AI twin'}</span></div>`;
}

// ============================================================ queue
const isOpen = (c) => !['replied', 'closed'].includes(c.status);
const normName = (n) => String(n || '').toLowerCase().replace(/^dr\.?\s+/, '').trim();
const isMine = (c) => !!c.assignment?.staffName && normName(c.assignment.staffName) === normName(D.doctor?.name);
const TEAMS_CACHE = { teams: {}, staff: [], loads: {} };
async function loadTeams() { try { Object.assign(TEAMS_CACHE, await api('/api/staff')); } catch {} }
const isLive = (c) => c.status === 'intake' && Date.now() - new Date(c.updatedAt || c.createdAt).getTime() < 90000;
const isStale = (c) => c.status === 'intake' && !isLive(c);
const apptTime = (c) => (c.patient?.appointment || '').replace(/^(Today|Tomorrow),\s*/, '') || '–';
const apptSort = (c) => { const a = c.patient?.appointment || ''; const m = a.match(/(\d{1,2}):(\d{2})/); return (a.startsWith('Tomorrow') ? 2400 : 0) + (m ? +m[1] * 100 + +m[2] : 9999); };
function sorted() {
  return [...D.cases].sort((a, b) => {
    const la = isLive(a) ? 0 : 1, lb = isLive(b) ? 0 : 1; if (la !== lb) return la - lb;
    const oa = isOpen(a) ? 0 : 1, ob = isOpen(b) ? 0 : 1; if (oa !== ob) return oa - ob;
    const ea = a.emergencyFlag || a.triage?.urgency === 'emergency' ? 0 : 1, eb = b.emergencyFlag || b.triage?.urgency === 'emergency' ? 0 : 1; if (ea !== eb) return ea - eb;
    return apptSort(a) - apptSort(b);
  });
}
function renderList() {
  if (D.view === 'patients') return renderPatients();
  const all = sorted();
  const list = all.filter((c) => D.filter === 'all' || (D.filter === 'mine' ? isMine(c) && isOpen(c) : D.filter === 'open' ? isOpen(c) : !isOpen(c)));
  const waiting = all.filter(isOpen).length, live = all.filter(isLive).length;
  $('#q-sub').textContent = `${waiting} waiting${live ? ` · ${live} talking to Ava now` : ''}`;
  const html = list.map((c) => {
    const u = c.emergencyFlag ? 'emergency' : c.triage?.urgency;
    const state = isLive(c) ? '<span class="live" title="Talking to Ava"></span>'
      : c.status === 'replied' ? '<span class="tick" title="Replied">✓</span>'
      : c.triage?.status === 'pending' ? '<span class="spinner"></span>'
      : u ? `<span class="dot-u urg-${u}" title="${URGENCY[u].label}"></span>` : '';
    return `<button class="q-item ${D.selected === c.id ? 'on' : ''} ${D.fresh.has(c.id) ? 'fresh' : ''}" data-id="${c.id}">
      <span class="q-time">${esc(apptTime(c))}</span>
      <span style="min-width:0"><div class="q-name">${esc(c.patient.name)}<span>${esc(c.patient.age)}${c.patient.sex ? ' ' + esc(c.patient.sex[0].toUpperCase()) : ''}</span></div>
      <div class="q-cc">${esc(c.intake?.chief_complaint || (isLive(c) ? 'Talking to Ava…' : isStale(c) ? 'Call ended early' : '—'))}</div>${c.assignment ? `<div class="q-asg">${TEAMS_CACHE.teams[c.assignment.team]?.icon || '→'} ${isMine(c) ? 'You' : esc(c.assignment.staffName || c.assignment.teamLabel)}</div>` : ''}</span>
      <span class="q-state">${state}</span></button>`;
  }).join('') || `<div class="empty">${D.filter === 'open' ? 'All caught up ✨' : 'Nothing here yet.'}</div>`;
  if (patch($('#q-list'), html)) $$('#q-list .q-item').forEach((b) => (b.onclick = () => select(b.dataset.id)));
}

// ============================================================ realtime
function onCase(c) {
  const i = D.cases.findIndex((x) => x.id === c.id);
  if (i === -1) { D.cases.unshift(c); D.fresh.add(c.id); setTimeout(() => { D.fresh.delete(c.id); renderList(); }, 2600); }
  else D.cases[i] = c;
  renderList();
  if (D.selected === c.id) renderDetail();
  if (D.view === 'patients') refreshPatients(pidOf(c));
}
function onNotify(n) {
  const emergency = n.kind === 'emergency';
  const icon = { intake_started: '🎙️', new_case: '📋', media: '📷', emergency: '🚨', reply_ready: '🎬' }[n.kind] || '•';
  if (n.kind === 'reply_ready') { chime('success'); toast({ title: 'Video message delivered', body: n.body, icon }); return; }
  chime(emergency ? 'alert' : 'soft');
  toast({ title: n.title, body: n.body, kind: emergency ? 'emergency' : '', icon, onClick: () => select(n.caseId), ms: emergency ? 12000 : 6000 });
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(n.title, { body: n.body });
  const typing = !!$('#reply-text')?.value.trim();
  if (['intake_started', 'new_case', 'emergency'].includes(n.kind) && (emergency || !typing) && D.selected !== n.caseId) select(n.caseId);
}

// ============================================================ case view
function select(id) {
  if (D.view !== 'today') { D.view = 'today'; navUI(); }
  showPane('case');
  if (D.selected !== id) D.tab = 'history';
  D.selected = id;
  history.replaceState(null, '', '#' + id);
  renderList();
  renderDetail(true);
}

function composeSummary(i) {
  const parts = [
    i.chief_complaint && `Presents with ${i.chief_complaint}`, i.onset && `onset ${i.onset}`, i.duration && `duration ${i.duration}`,
    i.character, i.severity !== undefined && `severity ${i.severity}/10`, i.associated_symptoms && `associated: ${i.associated_symptoms}`,
    i.aggravating_relieving, i.red_flags && `red flags: ${i.red_flags}`,
  ].filter(Boolean);
  return parts.length ? parts.join('; ') + '. (Auto-summary: submitted before Ava finished.)' : '';
}
async function forceSubmit(id) {
  const c = D.cases.find((x) => x.id === id); if (!c) return;
  try {
    await api(`/api/cases/${id}/submit`, { json: { by: 'doctor', intake: c.intake?.summary ? {} : { summary: composeSummary(c.intake || {}) } } });
    toast({ title: 'Submitted · checking guidance', body: 'Parallel is grounding the triage now.', icon: '⚡' });
  } catch (e) { toast({ title: 'Could not submit', body: e.message, kind: 'emergency', icon: '!' }); }
}

function renderDetail(fresh = false) {
  const c = D.cases.find((x) => x.id === D.selected);
  if (!c) return;
  if (fresh) {
    $$('#case-view [id^="d-"]').forEach((el) => { el._html = null; });
    $('#detail').scrollTop = 0;
    $$('#case-view .card').forEach((el, k) => { el.classList.remove('fade-up'); void el.offsetWidth; el.style.setProperty('--d', k); el.classList.add('fade-up'); });
  }
  const p = c.patient, i = c.intake || {}, live = isLive(c), stale = isStale(c);
  const u = c.triage?.urgency;

  patch($('#d-head'), `<div class="d-head">
    <div class="pav">${esc(p.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</div>
    <div><h1 class="name-link" data-profile="${esc(pidOf(c))}" title="Open patient profile">${esc(p.name)}</h1><div class="meta"><a href="#" data-profile="${esc(pidOf(c))}">Patient profile →</a> · ${esc(p.age)} · ${esc(p.sex)}${p.languageName && p.language !== 'en' ? ` · speaks ${esc(p.languageName)}` : ''} · ${p.appointment ? `Appointment ${esc(p.appointment.toLowerCase())}` : 'No appointment set'}${c.contact?.phone ? ` · <a href="tel:${esc(c.contact.phone.replace(/[^\d+]/g, ''))}" title="Call the patient">📞 ${esc(c.contact.phone)}</a>` : ' · <span class="dim">no phone yet</span>'}${c.contact?.email ? ` · <a href="mailto:${esc(c.contact.email)}">✉️ ${esc(c.contact.email)}</a>` : ''}</div></div>
    <div class="spacer"></div>
    ${c.status !== 'intake' ? `${c.assignment ? `<span class="asg" title="${esc(c.assignment.teamLabel)}">${TEAMS_CACHE.teams[c.assignment.team]?.icon || '→'} ${isMine(c) ? 'Assigned to you' : `With ${esc(c.assignment.staffName || c.assignment.teamLabel)}`}</span>` : '<span class="asg none">Not assigned</span>'}<button class="btn btn-sm" data-transfer>⇄ Transfer</button>` : ''}
    ${live ? '<span class="pill live"><span class="dot"></span>Talking to Ava</span>' : c.status === 'replied' ? '<span class="pill ok"><span class="dot"></span>Message sent</span>' : u ? `<span class="urg-badge urg-${u}">${URGENCY[u].label}</span>` : ''}
  </div>`);

  const banner = live
    ? `<div class="banner"><span class="dot"></span><div style="flex:1"><b>Ava is talking to ${esc(firstName(p.name))} right now.</b> <span class="muted">Notes fill in below as they speak.</span></div><button class="btn btn-sm" data-force>Submit now</button></div>`
    : stale ? `<div class="banner stopped"><span class="dot"></span><div style="flex:1"><b>The call ended before Ava finished.</b> <span class="muted">${i.chief_complaint ? 'Submit what she captured to run triage.' : 'Nothing was captured.'}</span></div>${i.chief_complaint ? '<button class="btn btn-sm btn-primary" data-force>Submit &amp; triage</button>' : ''}</div>` : '';
  $$('#d-head [data-profile]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openProfile(a.dataset.profile); }));
  const tb = $('#d-head [data-transfer]'); if (tb) tb.onclick = () => openTransfer(c);
  if (patch($('#d-live'), banner)) $('#d-live [data-force]')?.addEventListener('click', (e) => { e.target.disabled = true; forceSubmit(c.id); });

  // --- brief
  const ph = (v) => (v === undefined || v === null || v === '' ? `<span class="ph">${live ? 'listening…' : '—'}</span>` : esc(v));
  const allergy = i.allergies && !/^(none|nkda|no known)/i.test(i.allergies);
  const rfPresent = i.red_flags && !/^(no|none|denies)/i.test(i.red_flags.trim());
  const media = c.media || [];
  const briefChanged = patch($('#d-brief'), `
    <div class="card-title">${c.source === 'self' ? 'Brief from the patient <span class="tag src-badge">Self-service form</span>' : 'Brief from Ava <span class="tag src-badge">ElevenLabs agent</span>'}</div>
    ${c.emergencyFlag ? `<div class="emer"><b>Red flag during intake:</b> ${esc(c.emergencyFlag.reason)}. Patient was told to call 999.</div>` : ''}
    <h2 class="cc">${i.chief_complaint ? esc(i.chief_complaint) : `<span class="ph">${live ? 'Listening…' : 'No complaint recorded'}</span>`}</h2>
    ${i.summary ? `<p class="summary-p">${esc(i.summary)}</p>` : '<div style="height:6px"></div>'}
    <div class="facts">
      <div class="fact"><small>Started</small><div>${ph(i.onset)}</div></div>
      <div class="fact"><small>Severity</small><div>${i.severity !== undefined ? `<b style="font-size:18px">${Math.round(i.severity)}</b><span class="dim">/10</span><span class="mini"><i style="width:${Math.round(i.severity) * 10}%"></i></span>` : ph()}</div></div>
      <div class="fact ${allergy ? 'warn' : ''}"><small>Allergies</small><div>${ph(i.allergies)}</div></div>
      <div class="fact ${rfPresent ? 'bad' : ''}"><small>Warning signs</small><div>${ph(i.red_flags)}</div></div>
    </div>
    ${media.length ? `<div class="photos">${media.map((m) => `<div class="g" data-src="${m.url}" data-kind="${m.kind}">${m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline></video>` : `<img src="${m.url}" alt="">`}<span class="cap">${esc(m.bodyPart || m.kind)}</span></div>`).join('')}</div>` : ''}`);
  if (briefChanged) $$('#d-brief .g').forEach((g) => (g.onclick = () => lightbox(g.dataset.src, g.dataset.kind)));

  renderNotes(c);
  renderClinical(c, fresh);
  renderResearch(c);
  renderMore(c);
  renderTriage(c);
  renderComposer(c);
  renderAppts($('#d-appts'), pidOf(c), c);
}


// ============================================================ research brief (Parallel Search + Extract + Responses + Task)
const RS_ICON = { search: '🔎', extract: '📄', quick: '⚡', deep: '🧠' };
const ul = (arr) => (arr?.length ? `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<div class="dim" style="font-size:13px">—</div>');
const srcLinks = (arr) => (arr?.length ? `<div class="rs-src">${[...new Map(arr.map((x) => [x.url, x])).values()].slice(0, 10).map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.url)}">${esc(hostOf(x.url))} · ${esc((x.title || '').slice(0, 48))}</a>`).join('')}</div>` : '');
const lkClass = (l) => (l === 'most likely' ? 'most' : l === 'must not miss' ? 'mnm' : '');
function addToMessage(text) {
  const ta = $('#reply-text'); if (!ta) return;
  ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); ta.focus();
  toast({ title: 'Added to your message', icon: '✓' });
}
function renderResearch(c) {
  const el = $('#d-research'); if (!el) return;
  const r = c.research || {};
  const live = isLive(c);
  const badge = r.source ? `<span class="tag src-badge ${r.source !== 'parallel' ? 'demo' : ''}">${r.source === 'parallel' ? 'Parallel' : 'demo data'}</span>` : '<span class="tag src-badge">Parallel</span>';
  let body;
  if (!r.status) {
    body = `<div class="rs-empty"><div style="font-size:26px">🔬</div><b>Research what the patient told Ava</b>
      <p>Searches NHS, NICE CKS and BNF, reads the guidance and summarises likely causes, red flags, questions to ask and a plan, with sources.</p>
      ${live || c.status === 'intake' ? '<div class="dim" style="font-size:13px">Starts automatically once the notes are submitted.</div>' : '<button class="btn btn-primary btn-sm" data-rs-run>Run research</button>'}</div>`;
  } else {
    const q = r.quick, dp = r.deep, ex = r.extracts || [];
    const steps = (r.steps || []).filter((s) => s.status !== 'skipped');
    const stepsHtml = steps.length ? `<div class="rs-steps">${steps.map((s) => `<span class="rs-step ${s.status}" title="${esc(s.error || '')}">${s.status === 'running' ? '<span class="spinner"></span>' : s.status === 'done' ? '✓' : s.status === 'error' ? '!' : RS_ICON[s.id]} ${esc(s.label)}${s.ms ? ` · ${(s.ms / 1000).toFixed(0)}s` : ''}</span>`).join('')}</div>` : '';
    const counts = { overview: '', plan: '', deep: dp ? '' : r.status === 'running' ? '…' : '', sources: [...(q?.citations || []), ...ex, ...Object.values(dp?.basis || {}).flatMap((b) => b.citations)].length || '' };
    const tabs = [['overview', 'Overview'], ['plan', 'Plan'], ['deep', 'Deep research'], ['sources', 'Sources']];
    const tab = D.rtab || 'overview';
    let inner = '';
    if (tab === 'overview') {
      inner = q ? `<p class="rs-sum">${esc(q.summary || '')}</p>
        ${q.differentials?.length ? `<div class="rs-list" style="margin-bottom:6px"><small>Possible causes</small></div><div class="rs-dd">${q.differentials.map((x) => `<div><b>${esc(x.condition)}</b><span class="lk ${lkClass(x.likelihood)}">${esc(x.likelihood)}</span><span class="why">${esc(x.why)}</span></div>`).join('')}</div>` : ''}
        <div class="rs-cols"><div class="rs-list bad"><small>⚠ Red flags to rule out</small>${ul(q.red_flags_to_check)}</div><div class="rs-list"><small>❓ Still worth asking</small>${ul(q.questions_to_ask)}</div></div>`
        : '<div class="skeleton" style="height:20px"></div><div class="skeleton" style="width:85%"></div><div class="skeleton" style="width:70%"></div><div class="skeleton" style="height:46px;margin-top:14px"></div><div class="skeleton" style="height:46px"></div>';
    } else if (tab === 'plan') {
      inner = q ? `<div class="rs-cols"><div class="rs-list"><small>🩺 Examine</small>${ul(q.examination)}</div><div class="rs-list"><small>💊 Management (NICE CKS)</small>${ul(q.management)}</div></div>
        <div class="rs-list" style="margin-top:14px"><small>🛟 Safety-netting</small>${ul(q.safety_netting)}</div>
        ${q.patient_explainer ? `<div class="rs-explain"><span style="font-size:18px">💬</span><p>${esc(q.patient_explainer)}</p><button class="btn btn-sm" data-rs-msg>Add to message</button></div>` : ''}`
        : '<div class="skeleton"></div><div class="skeleton" style="width:80%"></div>';
    } else if (tab === 'deep') {
      const b = dp?.basis || {};
      const conf = (k) => (b[k]?.confidence ? `<span class="conf ${b[k].confidence}">${esc(b[k].confidence)} confidence</span>` : '');
      inner = dp ? `<div class="rs-deep"><div class="rs-list"><small>Evidence summary ${conf('evidence_summary')}</small></div><p>${esc(dp.evidence_summary || '')}</p>
          <div class="rs-cols"><div class="rs-list"><small>Guideline recommendations ${conf('guideline_recommendations')}</small>${ul(dp.guideline_recommendations)}</div>
          <div class="rs-list"><small>When to refer ${conf('referral_criteria')}</small>${ul(dp.referral_criteria)}</div></div>
          <div class="rs-list" style="margin-top:14px"><small>Medication &amp; allergy checks ${conf('medication_considerations')}</small>${ul(dp.medication_considerations)}</div></div>`
        : r.steps?.find((s) => s.id === 'deep')?.status === 'error' ? `<div class="muted" style="font-size:14px">Deep research didn't finish: ${esc(r.steps.find((s) => s.id === 'deep').error || '')}</div>`
        : `<div class="muted" style="font-size:14px"><span class="spinner"></span>&nbsp; Parallel's Task API is researching this case in depth. It usually takes about a minute; you can keep working.</div><div class="skeleton" style="margin-top:14px"></div><div class="skeleton" style="width:80%"></div>`;
    } else {
      inner = `${ex.length ? `<div class="rs-list"><small>From the guidance · Extract API</small></div>${ex.map((x) => `<div class="rs-ext"><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>${ul(x.points)}</div>`).join('')}` : ''}
        ${q?.citations?.length ? `<div class="rs-list" style="margin-top:12px"><small>Summary sources · Responses API</small></div>${srcLinks(q.citations)}` : ''}
        ${dp?.basis ? `<div class="rs-list" style="margin-top:12px"><small>Deep research sources · Task API</small></div>${srcLinks(Object.values(dp.basis).flatMap((x) => x.citations))}` : ''}
        ${!ex.length && !q?.citations?.length && !dp?.basis ? '<div class="dim" style="font-size:13px">Sources appear as each step finishes.</div>' : ''}`;
    }
    body = `${stepsHtml}<div class="rs-tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-rt="${k}">${l}${counts[k] ? `<span class="n">${counts[k]}</span>` : ''}</button>`).join('')}</div>
      <div class="rs-body">${inner}</div>
      ${q?.demo || r.error ? `<div class="disclaimer" style="color:var(--urgent)">${r.error ? esc(r.error) : 'Live summary failed, showing a demo brief.'}</div>` : ''}
      <div class="rs-foot"><span>${esc(r.disclaimer || 'Decision support only.')}</span><span class="spacer"></span>${r.status === 'running' ? '<span><span class="spinner"></span> researching…</span>' : `<button class="btn btn-ghost btn-sm" data-rs-run>↻ Refresh</button>`}</div>`;
  }
  if (patch(el, `<div class="card-title">Research brief ${badge}</div>${body}`)) {
    $$('#d-research [data-rt]').forEach((b) => (b.onclick = () => { D.rtab = b.dataset.rt; renderResearch(D.cases.find((x) => x.id === D.selected) || c); }));
    const run = el.querySelector('[data-rs-run]');
    if (run) run.onclick = async () => { run.disabled = true; try { await api(`/api/cases/${c.id}/research`, { method: 'POST' }); } catch (e) { toast({ title: 'Research failed', body: e.message, kind: 'emergency' }); run.disabled = false; } };
    const m = el.querySelector('[data-rs-msg]');
    if (m) m.onclick = () => addToMessage([r.quick.patient_explainer, ...(r.quick.safety_netting || []).slice(0, 1)].filter(Boolean).join(' '));
  }
}


// ============================================================ transfer (GPs have the same routing powers as admins)
function openTransfer(c) {
  const T = TEAMS_CACHE, s = c.suggestedRoute;
  let team = c.assignment?.team && c.assignment.team !== s?.team ? s?.team || 'gp' : s?.team || 'gp';
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  const draw = () => {
    const staff = T.staff.filter((x) => x.team === (team === 'urgent_care' ? 'duty_gp' : team) && x.active !== false);
    bg.innerHTML = `<div class="modal" style="width:min(560px,100%)"><h2>Transfer ${esc(firstName(c.patient.name))}'s request</h2>
      <p class="muted" style="margin:0 0 6px;font-size:14px">${c.assignment ? `Currently with <b>${esc(c.assignment.staffName || c.assignment.teamLabel)}</b>. ` : ''}${s ? `Suggested: ${esc(T.teams[s.team]?.label || s.team)}. ${esc(s.why)}.` : ''}</p>
      <div class="tr-teams">${Object.entries(T.teams).map(([k, t]) => `<button data-t="${k}" class="${team === k ? 'on' : ''} ${s?.team === k ? 'sugg' : ''}">${t.icon} ${esc(t.short)}</button>`).join('')}</div>
      <select class="tr-sel" id="tr-staff"><option value="auto">Next available in ${esc(T.teams[team]?.short || '')}</option>${staff.map((x) => `<option value="${x.id}">${esc(x.name)} · ${esc(x.role)} · ${T.loads[x.id] || 0} open</option>`).join('')}</select>
      <textarea class="tr-note" id="tr-note" placeholder="Note for them, e.g. please call the patient today"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" data-go>Transfer →</button></div></div>`;
    bg.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { const note = bg.querySelector('#tr-note').value; team = b.dataset.t; draw(); bg.querySelector('#tr-note').value = note; }));
    bg.querySelector('[data-x]').onclick = () => bg.remove();
    bg.querySelector('[data-go]').onclick = async (e) => {
      e.target.disabled = true;
      try {
        const r = await api(`/api/cases/${c.id}/assign`, { json: { team, staffId: bg.querySelector('#tr-staff').value, note: bg.querySelector('#tr-note').value, by: D.doctor.name, role: 'gp' } });
        toast({ title: `Transferred to ${r.assignment.staffName || r.assignment.teamLabel}`, body: r.assignment.teamLabel, icon: '⇄' });
        bg.remove(); loadTeams();
      } catch (err) { toast({ title: 'Transfer failed', body: err.message, kind: 'emergency' }); e.target.disabled = false; }
    };
  };
  bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
  draw(); document.body.appendChild(bg);
}

// ---- tabs: history · conversation · guidance · nearby
function renderMore(c) {
  const i = c.intake || {}, live = isLive(c), tx = c.transcript || [];
  const ev = c.evidence || {}, n = c.nearby || {};
  const tabs = [['history', 'Full history'], ['conversation', `Conversation${tx.length ? ` (${tx.filter((m) => m.role !== 'tool').length})` : ''}`], ['guidance', 'Guidance'], ['nearby', 'Nearby care']];
  const ph = (v) => (v === undefined || v === '' ? `<span class="ph">${live ? 'listening…' : '—'}</span>` : esc(v));
  const badge = (s, name) => (s ? `<span class="src-badge ${s !== 'parallel' ? 'demo' : ''}">${s === 'parallel' ? name : s === 'sample' ? 'sample data' : 'demo data'}</span>` : `<span class="src-badge">${name}</span>`);
  let body = '';
  if (D.tab === 'history') {
    body = `<dl class="kv">
      <dt>Duration</dt><dd>${ph(i.duration)}</dd><dt>Site</dt><dd>${ph(i.site)}</dd><dt>Character</dt><dd>${ph(i.character)}</dd>
      <dt>Associated</dt><dd>${i.associated_symptoms ? i.associated_symptoms.split(/,|;/).map((s) => s.trim()).filter(Boolean).map((s) => `<span class="chip">${esc(s)}</span>`).join('') : ph()}</dd>
      <dt>Better / worse</dt><dd>${ph(i.aggravating_relieving)}</dd><dt>Medical history</dt><dd>${ph(i.medical_history)}</dd>
      <dt>Medications</dt><dd>${ph(i.medications)}</dd><dt>Their concern</dt><dd>${ph(i.patient_concerns)}</dd></dl>`;
  } else if (D.tab === 'conversation') {
    body = tx.length ? `<div class="tx">${tx.map((m) => `<div class="m ${m.role}">${m.role === 'tool' ? esc(m.text) : `<small>${m.role === 'agent' ? 'Ava' : esc(firstName(c.patient.name))}</small>${esc(m.text)}`}</div>`).join('')}</div>` : `<div class="empty">${live ? 'Waiting for the first words…' : 'No conversation saved.'}</div>`;
  } else if (D.tab === 'guidance') {
    body = `<div style="margin-bottom:10px">${badge(ev.source, 'Parallel Search API')}</div>` + (ev.status === 'done' ? (ev.results?.length ? `<div class="cites" style="margin:0">${ev.results.map(citeHtml).join('')}</div>` : '<div class="empty">No guidance found.</div>')
      : ev.status === 'pending' ? '<div class="skeleton"></div><div class="skeleton" style="width:75%"></div>' : '<div class="muted" style="font-size:14px">Searches NHS, NICE CKS and patient.info once the notes are submitted.</div>');
  } else {
    body = `<div style="margin-bottom:6px">${badge(n.source, 'Parallel Places API')}</div>` + (n.status === 'done' ? `<div class="muted" style="font-size:13px;margin-bottom:4px">${esc(n.query)} near ${esc(n.location)}</div>${(n.results || []).map((x) => `<div class="place"><b>${esc(x.name)}</b><span class="d">${x.distanceKm !== undefined ? x.distanceKm + ' km' : ''}</span><small>${esc(x.address || '')}${x.openNow ? ' · <span style="color:var(--self_care);font-weight:700">open now</span>' : ''}</small></div>`).join('') || '<div class="empty">None found.</div>'}`
      : n.status === 'pending' ? '<div class="skeleton"></div><div class="skeleton" style="width:70%"></div>' : '<div class="muted" style="font-size:14px">Finds the right kind of care (pharmacy → A&E) near the patient after triage.</div>');
  }
  const el = $('#d-more');
  if (patch(el, `<div class="ctabs">${tabs.map(([k, l]) => `<button class="ctab ${D.tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}<span class="ctab-ink"></span></div><div class="ctab-body">${body}</div>`)) {
    $$('#d-more .ctab').forEach((b) => (b.onclick = () => { D.tab = b.dataset.t; renderMore(D.cases.find((x) => x.id === D.selected)); }));
    const on = $('#d-more .ctab.on'), ink = $('#d-more .ctab-ink');
    if (on && ink) { ink.style.left = on.offsetLeft + 'px'; ink.style.width = on.offsetWidth + 'px'; }
    const s = $('#d-more .tx'); if (s) s.scrollTop = s.scrollHeight;
  }
}

const citeHtml = (x) => `<a class="cite" href="${esc(x.url)}" target="_blank" rel="noopener"><span class="fav">${esc(hostOf(x.url)[0]?.toUpperCase() || '•')}</span><span><b>${esc(x.title)}</b><small>${esc(hostOf(x.url))}</small>${x.excerpt ? `<p>${esc(x.excerpt)}</p>` : ''}</span></a>`;

function renderTriage(c) {
  const t = c.triage || {};
  const src = t.source ? `<span class="tag src-badge ${t.source !== 'parallel' ? 'demo' : ''}">${t.source === 'parallel' ? `Parallel${t.ms ? ' · ' + (t.ms / 1000).toFixed(1) + 's' : ''}` : t.source === 'sample' ? 'sample' : 'demo data'}</span>` : '<span class="tag src-badge">Parallel</span>';
  let body;
  if (t.status === 'done' && t.urgency) {
    const top = t.urgency;
    const spec = t.specialty ? (t.specialtyLabels?.[t.specialty] || t.specialty.replace(/_/g, ' ')) : '';
    const sub = { emergency: 'Should not wait for the appointment', urgent: 'Consider seeing sooner than booked', routine: 'Fine to keep the booked appointment', self_care: 'Likely manageable with self-care advice' }[top];
    body = `
      <div class="tri-word urg-${top}" style="--c:var(--${top})">${URGENCY[top].label}</div>
      <div class="tri-sub">${sub}${t.confidence != null ? ` · ${pct(t.confidence)} confidence` : ''}</div>
      <div class="probs">${URGENCY_ORDER.map((k) => `<div class="prob ${k === top ? 'top' : ''}" style="--c:var(--${k})"><span class="lbl">${URGENCY[k].label}</span><span class="bar"><i data-w="${Math.round((t.probabilities?.[k] || 0) * 100)}"></i></span><span class="pct">${pct(t.probabilities?.[k])}</span></div>`).join('')}</div>
      <div class="rf">
        ${t.redFlagProbability != null ? `<div style="display:flex"><span class="muted">Warning-sign likelihood</span><span class="spacer"></span><b class="mono">${pct(t.redFlagProbability)}</b></div><div class="meter"><i data-w="${Math.round(t.redFlagProbability * 100)}"></i></div>` : ''}
        ${spec ? `<div><span class="muted">Likely area</span>&nbsp; <b>${esc(spec)}</b></div>` : ''}
      </div>
      ${t.citations?.length ? `<details class="src"><summary>${t.source === 'parallel' ? `Grounded in ${t.citations.length} live sources` : `Reference sources (${t.source})`} ▾</summary><div class="cites">${t.citations.map(citeHtml).join('')}</div></details>` : ''}
      ${t.error ? `<div class="disclaimer" style="color:var(--urgent)">Live triage failed, showing a demo estimate.</div>` : ''}
      <div class="disclaimer">Decision support only. The clinician makes the call.</div>`;
  } else if (t.status === 'pending') {
    body = `<div class="muted" style="font-size:14px"><span class="spinner"></span>&nbsp; Checking NHS &amp; NICE guidance on the live web…</div><div class="skeleton" style="margin-top:16px;height:26px;width:50%"></div><div class="skeleton"></div><div class="skeleton" style="width:80%"></div><div class="skeleton" style="width:65%"></div>`;
  } else {
    body = `<div class="muted" style="font-size:14px">${isLive(c) ? 'Runs automatically when Ava submits the notes.' : 'Not triaged yet.'}</div>${!isLive(c) && (c.status !== 'intake' || c.intake?.chief_complaint) ? '<button class="btn btn-sm" id="retriage" style="margin-top:12px">Run triage</button>' : ''}`;
  }
  if (patch($('#d-triage'), `<div class="card-title">Suggested priority ${src}</div>${body}`)) {
    const b = $('#retriage'); if (b) b.onclick = () => (c.status === 'intake' ? forceSubmit(c.id) : api(`/api/cases/${c.id}/retriage`, { method: 'POST' }));
    requestAnimationFrame(() => requestAnimationFrame(() => $$('#d-triage [data-w]').forEach((el) => (el.style.width = el.dataset.w + '%'))));
  }
}

function quickReplies(c) {
  const n = firstName(c.patient.name);
  const when = (c.patient.appointment || 'your appointment').replace(/^Today, /, 'at ').replace(/^Tomorrow, /, 'tomorrow at ');
  const near = c.nearby?.results?.[0]?.name;
  const t = (c.intake?.chief_complaint || '').toLowerCase();
  const out = [['See you then', `Hi ${n}, thanks for talking everything through with Ava. I've read your notes and I've got a clear picture, so we can get straight to it when I see you ${when}. If anything gets worse before then, call 111.`]];
  if (/rash|itch|skin|dermatitis|hives/.test(t)) out.push(['Skin advice', `Hi ${n}, thanks for the photo, it really helped. This looks like contact dermatitis, probably from the new washing powder. Switch back to your old one and use a fragrance-free moisturiser until I see you ${when}. If it spreads quickly or blisters, call 111.`]);
  out.push(['Self-care', `Hi ${n}, I've read everything you told Ava. This sounds like something you can manage at home for now: rest, fluids, and a pharmacist can help with symptoms. We'll talk it through ${when}. If you get worse, call 111.`]);
  out.push(['See sooner', `Hi ${n}, thanks for the detail. I'd rather not wait for your appointment, so please go to ${near || 'your nearest urgent treatment centre'} today. If anything gets worse before then, call 999.`]);
  out.push(['A&E now', `Hi ${n}, I've read what you told Ava and I'd like you to go to A&E now, or call 999 if you feel worse. Please don't drive yourself. I've sent your notes ahead.`]);
  return out;
}

function renderComposer(c) {
  const el = $('#d-composer');
  const doc = D.doctor;
  const foreign = c.patient.language && c.patient.language !== 'en';
  if (D.composerFor !== c.id) {
    D.composerFor = c.id;
    el.innerHTML = `
      <div class="card-title">Send a video message <span class="tag src-badge">ElevenLabs → VEED</span></div>
      <div class="twin-row"><div class="av">${faceHtml(doc)}</div><div><b style="font-size:14px">${esc(doc.name)}</b><div class="muted" style="font-size:12.5px">${doc.voiceCloned ? 'Your voice' : 'Default voice'} · ${doc.photoUrl ? 'your face' : 'default face'} · <a href="#" id="open-twin">${doc.voiceCloned && doc.photoUrl ? 'edit twin' : 'set up twin'}</a></div></div></div>
      <textarea id="reply-text" placeholder="What would you like to tell ${esc(firstName(c.patient.name))} before the appointment? Two or three sentences."></textarea>
      <div class="qr" id="qr"></div>
      ${foreign ? `<label class="toggle"><input type="checkbox" id="translate" checked /> Deliver in ${esc(c.patient.languageName)} (VEED dubbing)</label>` : ''}
      <div class="comp-foot"><span class="est" id="est"></span><div class="spacer"></div><button class="btn btn-accent" id="send-reply">Send video</button></div>
      <div id="replies"></div>`;
    const ta = $('#reply-text');
    $('#qr').onclick = (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k === undefined) return; ta.value = D.qr[k][1]; updateEst(); ta.focus(); };
    ta.oninput = updateEst;
    $('#translate')?.addEventListener('change', updateEst);
    $('#send-reply').onclick = () => sendReply(c.id);
    $('#open-twin').onclick = (e) => { e.preventDefault(); openTwin(); };
    updateEst();
  }
  D.qr = quickReplies(c);
  patch($('#qr'), D.qr.map(([l], k) => `<button data-k="${k}">${esc(l)}</button>`).join(''));
  const live = isLive(c);
  const busy = c.replies?.some((r) => r.status === 'processing');
  const btn = $('#send-reply');
  btn.disabled = live || busy;
  btn.innerHTML = busy ? '<span class="spinner"></span> Rendering…' : live ? 'Waiting for Ava…' : 'Send video';

  const reps = [...(c.replies || [])].reverse();
  if (patch($('#replies'), reps.map((r) => `<div class="rep">
      <div style="display:flex;align-items:center;gap:8px;font-size:13px"><b>${r.status === 'ready' ? '✓ Delivered' : r.status === 'error' ? '✕ Failed' : 'Creating your video…'}</b><span class="dim">${timeAgo(r.createdAt)}</span><span class="spacer"></span>${r.kind === 'veed' ? `<span class="src-badge">${r.resolution} · ~${r.estSeconds}s</span>` : `<span class="src-badge demo">${r.kind === 'audio' ? 'audio only' : 'demo'}</span>`}</div>
      ${r.status !== 'ready' || r.kind !== 'veed' ? `<div class="steps">${(r.steps || []).map((s) => `<div class="stp ${s.status}"><span>${s.status === 'done' ? '✓' : s.status === 'running' ? '<span class="spinner"></span>' : s.status === 'error' ? '✕' : '·'}</span><span>${esc(s.label)}</span><span class="ms">${s.ms ? (s.ms / 1000).toFixed(1) + 's' : s.status === 'running' && s.elapsed ? Math.round(s.elapsed / 1000) + 's' : ''}</span></div>`).join('')}</div>` : '<div style="height:10px"></div>'}
      ${r.error ? `<div class="disclaimer" style="color:var(--emergency)">${esc(r.error.slice(0, 220))}</div><button class="btn btn-sm" style="margin-top:8px" data-retry="${r.id}">↻ Try again</button>` : ''}
      ${r.videoError ? `<div class="disclaimer" style="color:var(--urgent)">Sent as a voice message because VEED failed: ${esc(r.videoError.slice(0, 220))}</div><button class="btn btn-sm" style="margin-top:8px" data-retry="${r.id}">↻ Try the video again</button>` : ''}
      ${r.videoUrl ? `<video src="${r.dubbedVideoUrl || r.videoUrl}" controls playsinline></video>` : r.audioUrl ? `<audio src="${r.audioUrl}" controls style="width:100%"></audio>` : ''}
      <div class="muted" style="font-size:13px;margin-top:8px">“${esc(r.text)}”</div>
    </div>`).join(''))) {
    $$('#replies [data-retry]').forEach((b) => (b.onclick = async () => {
      const r = (c.replies || []).find((x) => x.id === b.dataset.retry); if (!r) return;
      b.disabled = true;
      try { await api(`/api/cases/${c.id}/reply`, { json: { text: r.text, translate: r.language && r.language !== 'en' } }); toast({ title: 'Trying again', body: 'Creating the video…', icon: '🎬' }); }
      catch (e) { toast({ title: 'Could not retry', body: e.message, kind: 'emergency' }); b.disabled = false; }
    }));
  }
}

function updateEst() {
  const text = $('#reply-text')?.value || '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const secs = Math.max(3, Math.round(words / 2.6));
  const res = D.config.resolution || '480p';
  const dub = $('#translate')?.checked;
  const cost = (secs * (res === '720p' ? 0.15 : 0.08) + (dub ? secs * 0.11 : 0)).toFixed(2);
  $('#est').textContent = words ? `~${secs}s video${D.config.veed ? ` · ~$${cost}` : ''}` : '';
}

async function sendReply(id) {
  const text = $('#reply-text').value.trim();
  if (!text) { toast({ title: 'Write a message first', icon: '✎' }); return; }
  $('#send-reply').disabled = true;
  try {
    await api(`/api/cases/${id}/reply`, { json: { text, translate: !!$('#translate')?.checked } });
    $('#reply-text').value = ''; updateEst();
    toast({ title: 'Creating your video', body: D.config.veed ? 'Your voice → VEED Fabric. Usually 1–2 minutes.' : 'Demo mode: no VEED key set.', icon: '🎬' });
  } catch (e) { toast({ title: 'Could not send', body: e.message, kind: 'emergency', icon: '!' }); $('#send-reply').disabled = false; }
}

function lightbox(src, kind) {
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = kind === 'video' ? `<video src="${src}" controls autoplay loop></video>` : `<img src="${src}">`;
  lb.onclick = (e) => { if (e.target === lb || kind !== 'video') lb.remove(); };
  document.body.appendChild(lb);
}

// ============================================================ patients: directory + profiles
const pidOf = (c) => c.patientId || `${String(c.patient?.name || 'patient').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'patient'}-${c.patient?.age || 'na'}`;
const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const fmtDate = (iso, withTime = true) => { const d = new Date(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + (withTime ? ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''); };
const dur = (s) => (s ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : '');
const LOG_ICON = { call: '📞', media: '📷', alert: '🚨', submit: '📝', triage: '⚡', reply: '🎬', error: '⚠️', clinical: '🩺', transfer: '⇄', appointment: '📅', note: '🗒️', contact: '☎️' };

function navUI() {
  $$('#nav .tab').forEach((t) => t.classList.toggle('on', t.dataset.v === D.view));
  $('#tabs').classList.toggle('hidden', D.view !== 'today');
  $('#psearch').classList.toggle('hidden', D.view !== 'patients');
  $('.q-head h2').textContent = D.view === 'today' ? "Today's patients" : 'All patients';
}
function showPane(which) {
  $('#welcome').classList.toggle('hidden', which !== 'welcome');
  $('#case-view').classList.toggle('hidden', which !== 'case');
  $('#profile-view').classList.toggle('hidden', which !== 'profile');
}
async function setView(v) {
  D.view = v; navUI();
  if (v === 'today') { renderList(); showPane(D.selected ? 'case' : 'welcome'); if (D.selected) renderDetail(true); return; }
  D.patients = await api('/api/patients');
  renderPatients();
  const target = D.profileId || (D.selected && pidOf(D.cases.find((c) => c.id === D.selected) || {})) || D.patients[0]?.id;
  if (target) openProfile(target); else showPane('welcome');
}
function renderPatients() {
  const list = D.patients.filter((p) => !D.psearch || `${p.name} ${p.lastComplaint} ${p.id} ${p.admin?.nhsNumber || ''}`.toLowerCase().includes(D.psearch));
  $('#q-sub').textContent = `${D.patients.length} patient${D.patients.length === 1 ? '' : 's'} on record`;
  const html = list.map((p) => `<button class="q-item p-item ${D.profileId === p.id ? 'on' : ''}" data-pid="${esc(p.id)}">
      <span class="p-ava">${esc(initials(p.name))}</span>
      <span style="min-width:0"><div class="q-name">${esc(p.name)}<span>${esc(p.age)}${p.sex ? ' ' + esc(p.sex[0].toUpperCase()) : ''}</span></div>
      <div class="q-cc">${esc(p.lastComplaint || '—')}</div><div class="q-sub2">${p.visits} visit${p.visits > 1 ? 's' : ''} · last ${timeAgo(p.lastSeen)}</div></span>
      <span class="q-state">${p.lastUrgency ? `<span class="dot-u urg-${p.lastUrgency}"></span>` : ''}</span></button>`).join('') || '<div class="empty">No patients match.</div>';
  if (patch($('#q-list'), html)) $$('#q-list [data-pid]').forEach((b) => (b.onclick = () => openProfile(b.dataset.pid)));
}
async function openProfile(id) {
  const changed = D.profileId !== id;
  D.profileId = id;
  if (D.view !== 'patients') { D.view = 'patients'; navUI(); D.patients = await api('/api/patients'); }
  if (changed) D.openVisits = new Set();
  try { D.profile = await api(`/api/patients/${encodeURIComponent(id)}`); } catch (e) { toast({ title: 'Profile not found', body: e.message, icon: '!' }); return; }
  if (changed && D.profile.cases[0]) D.openVisits.add(D.profile.cases[0].id);
  showPane('profile');
  renderPatients();
  renderProfile(changed);
}
let refreshTimer = null;
function refreshPatients(touchedPid) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    D.patients = await api('/api/patients');
    if (D.view === 'patients') renderPatients();
    if (D.profileId && (!touchedPid || touchedPid === D.profileId)) {
      try { D.profile = await api(`/api/patients/${encodeURIComponent(D.profileId)}`); renderProfile(false); } catch {}
    }
  }, 600);
}

const IS_NONE = (v) => /^(none|no|nil|nkda|n\/a|nothing|none known|no known|not taking)/i.test(String(v || '').trim());
function issueHtml(c) {
  const i = c.intake || {}, t = c.triage || {}, u = c.emergencyFlag ? 'emergency' : t.urgency;
  const media = c.media || [];
  const facts = [['Started', i.onset], ['Where', i.site], ['Other symptoms', i.associated_symptoms], ['Warning signs', i.red_flags], ['Their worry', i.patient_concerns]]
    .filter(([, v]) => v !== undefined && v !== '' && v !== null);
  const notes = c.clinicianNotes?.text;
  return `<details class="issue" data-case="${c.id}" ${D.openVisits.has(c.id) ? 'open' : ''}>
    <summary>
      <span class="i-date"><b>${new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</b>${new Date(c.createdAt).getFullYear() !== new Date().getFullYear() ? new Date(c.createdAt).getFullYear() : new Date(c.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
      <span class="i-main"><b>${esc(i.chief_complaint || (c.status === 'intake' ? 'Check-in not finished' : 'No complaint recorded'))}</b>
        <span>${[i.severity !== undefined && `severity ${i.severity}/10`, media.length && `📷 ${media.length}`, notes && '📝 notes', (c.replies || []).some((r) => r.status === 'ready') && '🎬 reply sent'].filter(Boolean).join(' · ') || '&nbsp;'}</span></span>
      ${u ? `<span class="urg-badge urg-${u}">${URGENCY[u].label}</span>` : `<span class="pill">${c.status === 'intake' ? 'Incomplete' : 'Not triaged'}</span>`}
    </summary>
    <div class="i-body">
      ${c.emergencyFlag ? `<div class="emer"><b>Red flag:</b> ${esc(c.emergencyFlag.reason)}</div>` : ''}
      ${facts.length ? `<dl class="i-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '<div class="dim" style="font-size:13px">Nothing else captured.</div>'}
      ${notes ? `<div class="i-notes"><small>Doctor's notes · ${esc(c.clinicianNotes.by || '')}</small>${esc(notes.length > 280 ? notes.slice(0, 280) + '…' : notes)}</div>` : ''}
      ${media.length ? `<div class="i-thumbs">${media.map((m) => `<div class="g" data-src="${m.url}" data-kind="${m.kind}">${m.kind === 'video' ? `<video src="${m.url}" muted loop autoplay playsinline></video>` : `<img src="${m.url}" alt="">`}</div>`).join('')}</div>` : ''}
      <div class="i-foot"><button class="btn btn-sm" data-open-case="${c.id}">Open full visit →</button></div>
    </div>
  </details>`;
}


function renderPatientResearch(P) {
  const el = $('#p-research'); if (!el) return;
  const r = P.research || {};
  const latest = P.cases.find((c) => c.research?.quick);
  const lq = latest?.research?.quick;
  const badge = r.source ? `<span class="tag src-badge ${r.source !== 'parallel' ? 'demo' : ''}">${r.source === 'parallel' ? 'Parallel Responses API' : 'demo data'}</span>` : '<span class="tag src-badge">Parallel</span>';
  const latestHtml = lq ? `<div class="rs-list" style="margin-top:${r.status === 'done' ? 16 : 0}px"><small>Latest issue · ${esc(latest.intake?.chief_complaint || '')}</small></div>
    <p style="font-size:14px;margin:0 0 8px">${esc(lq.summary || '')}</p>
    <div class="rs-dd">${(lq.differentials || []).slice(0, 3).map((x) => `<div><b>${esc(x.condition)}</b><span class="lk ${lkClass(x.likelihood)}">${esc(x.likelihood)}</span></div>`).join('')}</div>
    <button class="btn btn-ghost btn-sm" data-open-case="${latest.id}">Full research brief →</button>` : '';
  let body;
  if (r.status === 'running') body = `<div class="muted" style="font-size:14px"><span class="spinner"></span>&nbsp; Reviewing all ${P.visits} visit${P.visits > 1 ? 's' : ''} against NHS, NICE and BNF guidance…</div><div class="skeleton" style="margin-top:14px"></div><div class="skeleton" style="width:80%"></div>${latestHtml}`;
  else if (r.status === 'done') body = `<p class="rs-sum">${esc(r.overview || '')}</p>
    <div class="rs-cols"><div class="rs-list"><small>🔁 Patterns across visits</small>${ul(r.patterns)}</div><div class="rs-list"><small>🧭 Worth considering</small>${ul(r.considerations)}</div></div>
    <div class="rs-cols" style="margin-top:14px"><div class="rs-list bad"><small>💊 Medication &amp; allergy checks</small>${ul(r.medication_checks)}</div><div class="rs-list"><small>📅 Follow-up</small>${ul(r.follow_up)}</div></div>
    ${r.citations?.length ? `<div class="rs-list" style="margin-top:14px"><small>Sources</small></div>${srcLinks(r.citations)}` : ''}
    ${latestHtml}
    <div class="rs-foot"><span>${esc(r.disclaimer || 'Decision support only.')} · ${timeAgo(r.at)}</span><span class="spacer"></span><button class="btn btn-ghost btn-sm" data-prs-run>↻ Refresh</button></div>`;
  else body = `${r.status === 'error' ? `<div class="disclaimer" style="color:var(--urgent);margin-bottom:10px">Last run failed: ${esc(r.error || '')}</div>` : ''}
    <div class="rs-empty" style="padding-top:4px"><b>Research this patient's whole history</b><p>Parallel reviews every visit, medication and allergy against NHS, NICE and BNF guidance and flags patterns, checks and follow-up.</p><button class="btn btn-primary btn-sm" data-prs-run>🔬 Research all ${P.visits} visit${P.visits > 1 ? 's' : ''}</button></div>${latestHtml}`;
  if (patch(el, `<div class="card-title">Research summary ${badge}</div>${body}`)) {
    const b = el.querySelector('[data-prs-run]');
    if (b) b.onclick = async () => { b.disabled = true; D.profile.research = { status: 'running' }; renderPatientResearch(D.profile); try { await api(`/api/patients/${encodeURIComponent(P.id)}/research`, { method: 'POST' }); } catch (e) { toast({ title: 'Research failed', body: e.message, kind: 'emergency' }); } };
    el.querySelectorAll('[data-open-case]').forEach((x) => (x.onclick = () => select(x.dataset.openCase)));
  }
}

function renderProfile(fresh = false) {
  const P = D.profile; if (!P) return;
  const el = $('#profile-view');
  if (fresh || !el.querySelector('#p-head')) {
    el.innerHTML = `<div id="p-head"></div><div id="p-glance"></div>
      <div class="p-grid">
        <div class="col"><section class="card fade-up" id="p-health"></section><section class="card fade-up research-card" style="--d:1" id="p-research"></section><section class="card fade-up" style="--d:1" id="p-visits"></section>
          <details class="card fold fade-up" style="--d:2" id="p-log-wrap"><summary class="card-title">Activity log <span class="tag muted">for admins</span><span class="chev">▾</span></summary><div id="p-log"></div></details></div>
        <div class="col"><section class="card fade-up" style="--d:1" id="p-photos"></section><section class="card fade-up appts-card" style="--d:2" id="p-appts"></section>
          <details class="card fold fade-up" style="--d:3" id="p-admin-wrap"><summary class="card-title">Contact &amp; admin details<span class="chev">▾</span></summary><div id="p-admin"></div></details></div>
      </div>`;
    $('#detail').scrollTop = 0;
  }
  const latest = P.cases[0];
  const allergies = P.health.allergies.filter((x) => !IS_NONE(x.v));
  const phone = P.admin?.phone || P.phone;
  const appts = (AP.cache[P.id]?.items || []).filter((a) => a.kind === 'booked' && a.status === 'booked' && new Date(a.at) > new Date()).sort((a, b) => new Date(a.at) - new Date(b.at));
  if (!AP.cache[P.id]) reloadAppts(P.id).then(() => renderProfile(false));
  patch($('#p-head'), `<div class="p-head fade-up">
    <div class="big">${esc(initials(P.name))}</div>
    <div style="flex:1;min-width:240px"><h1>${esc(P.name)}</h1>
      <div class="muted" style="font-size:14px;margin-top:2px">${[P.age && `${P.age}`, P.sex, P.languageName && P.language !== 'en' ? `speaks ${P.languageName}` : '', P.location, P.admin?.nhsNumber && `NHS ${P.admin.nhsNumber}`].filter(Boolean).map(esc).join(' · ')}</div>
      <div class="p-chips">
        ${allergies.length ? `<span class="pill bad"><span class="dot"></span>Allergy: ${esc(allergies.map((x) => x.v).join(', '))}</span>` : ''}
        ${phone ? `<a class="pill" href="tel:${esc(String(phone).replace(/[^\d+]/g, ''))}">📞 ${esc(phone)}</a>` : ''}
        ${P.admin?.flags ? `<span class="pill warn"><span class="dot"></span>${esc(P.admin.flags)}</span>` : ''}
      </div>
    </div>
    ${latest ? `<button class="btn btn-accent" data-open-case="${latest.id}">Open latest visit →</button>` : ''}
  </div>`);

  const lastU = P.lastUrgency;
  patch($('#p-glance'), `<div class="glance fade-up" style="--d:1">
    <div><small>Visits</small><b>${P.visits}</b><span>since ${fmtDate(P.firstSeen, false)}</span></div>
    <div><small>Last seen</small><b>${timeAgo(P.lastSeen)}</b><span>${esc((P.lastComplaint || '—').slice(0, 34))}${(P.lastComplaint || '').length > 34 ? '…' : ''}</span></div>
    <div><small>Last priority</small><b class="${lastU ? 'urg-' + lastU : ''}" style="${lastU ? 'color:var(--c)' : ''}">${lastU ? URGENCY[lastU].label : '—'}</b><span>from triage</span></div>
    <div><small>Next appointment</small><b>${appts[0] ? new Date(appts[0].at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : 'None'}</b><span>${appts[0] ? `${new Date(appts[0].at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · ${MODE_LABEL[appts[0].mode]}` : 'book one below'}</span></div>
  </div>`);

  // health summary: three tidy groups, deduplicated, no IDs
  const group = (label, icon, items, warn) => {
    const real = items.filter((x) => !IS_NONE(x.v));
    const body = real.length ? real.map((x) => `<span class="hchip ${warn ? 'warn' : ''}" title="Recorded ${fmtDate(x.t, false)}">${esc(x.v)}</span>`).join('') : `<span class="hnone">${items.length ? 'None' : 'Not recorded'}</span>`;
    return `<div class="hgroup"><small>${icon} ${label}</small><div>${body}</div></div>`;
  };
  patch($('#p-health'), `<div class="card-title">Health summary</div>
    <div class="hgrid">${group('Allergies', '⚠️', P.health.allergies, true)}${group('Conditions', '🩺', P.health.conditions)}${group('Medications', '💊', P.health.medications)}</div>`);

  renderPatientResearch(P);

  // recent issues: one line each, expand for the essentials
  const shown = P.cases.slice(0, D.showAllIssues ? 50 : 5);
  const vHtml = `<div class="card-title">Recent issues <span class="tag muted">${P.cases.length}</span></div>${shown.map(issueHtml).join('')}${P.cases.length > 5 ? `<button class="btn btn-ghost btn-sm" id="more-issues" style="width:100%;margin-top:4px">${D.showAllIssues ? 'Show fewer' : `Show all ${P.cases.length}`}</button>` : ''}`;
  if (patch($('#p-visits'), vHtml)) {
    $$('#p-visits details.issue').forEach((x) => x.addEventListener('toggle', () => { x.open ? D.openVisits.add(x.dataset.case) : D.openVisits.delete(x.dataset.case); }));
    $$('#p-visits .g').forEach((g) => (g.onclick = () => lightbox(g.dataset.src, g.dataset.kind)));
    const mb = $('#more-issues'); if (mb) mb.onclick = () => { D.showAllIssues = !D.showAllIssues; renderProfile(false); };
  }

  // photos across visits
  const allMedia = P.cases.flatMap((c) => (c.media || []).map((m) => ({ ...m, caseId: c.id, at: c.createdAt, cc: c.intake?.chief_complaint })));
  if (patch($('#p-photos'), `<div class="card-title">Photos <span class="tag muted">${allMedia.length}</span></div>${allMedia.length ? `<div class="pgallery">${allMedia.slice(0, 9).map((m) => `<div class="g" data-src="${m.url}" data-kind="${m.kind}" title="${esc(m.cc || '')}">${m.kind === 'video' ? `<video src="${m.url}" muted loop autoplay playsinline></video>` : `<img src="${m.url}" alt="">`}<span class="cap">${fmtDate(m.at, false)}${m.bodyPart ? ' · ' + esc(m.bodyPart) : ''}</span></div>`).join('')}</div>` : '<div class="hnone">No photos shared yet.</div>'}`)) {
    $$('#p-photos .g').forEach((g) => (g.onclick = () => lightbox(g.dataset.src, g.dataset.kind)));
  }

  renderAppts($('#p-appts'), P.id, P.cases?.[0] || null);

  // activity log (folded away by default)
  const types = [['all', 'All'], ['call', 'Calls'], ['triage', 'Triage'], ['reply', 'Messages'], ['clinical', 'Clinical'], ['alert', 'Alerts']];
  const evs = P.events.filter((e) => D.logFilter === 'all' || e.type === D.logFilter || (D.logFilter === 'alert' && e.type === 'error'));
  if (patch($('#p-log'), `<div class="filters">${types.map(([k, l]) => `<button class="${D.logFilter === k ? 'on' : ''}" data-lf="${k}">${l}</button>`).join('')}</div>
    <div class="log">${evs.slice(0, 60).map((e) => `<div class="log-row"><time>${fmtDate(e.t)}</time><span class="log-ic ${e.type}">${LOG_ICON[e.type] || '•'}</span><span>${esc(e.text)}</span><span></span></div>`).join('') || '<div class="empty">No events.</div>'}</div>`)) {
    $$('#p-log [data-lf]').forEach((b) => (b.onclick = () => { D.logFilter = b.dataset.lf; renderProfile(false); }));
  }

  // admin details (folded; don't clobber while someone is typing)
  const adminEl = $('#p-admin');
  if (fresh || !adminEl.contains(document.activeElement)) {
    const a = P.admin || {};
    const f = (k, l, ph = '') => `<label>${l}<input data-ak="${k}" value="${esc(a[k] || '')}" placeholder="${esc(ph)}" /></label>`;
    patch(adminEl, `<div class="admin-grid">${f('nhsNumber', 'NHS number', '485 777 3456')}${f('dob', 'Date of birth', 'DD/MM/YYYY')}${f('phone', 'Phone', '07…')}${f('email', 'Email')}${f('gp', 'Registered GP', D.doctor.name)}${f('flags', 'Flags', 'e.g. needs interpreter')}</div>
      <label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:var(--muted);margin-top:10px">Notes<textarea data-ak="notes" rows="3" placeholder="Anything the team should know">${esc(a.notes || '')}</textarea></label>
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:10px">${a.updatedAt ? `<span class="dim" style="font-size:12px">saved ${timeAgo(a.updatedAt)}</span>` : ''}<button class="btn btn-sm btn-primary" id="save-admin">Save details</button></div>`);
    const btn = $('#save-admin');
    if (btn) btn.onclick = async () => {
      const body = {}; $$('#p-admin [data-ak]').forEach((x) => (body[x.dataset.ak] = x.value));
      btn.disabled = true;
      try { D.profile.admin = await api(`/api/patients/${encodeURIComponent(P.id)}/admin`, { json: body }); toast({ title: 'Patient details saved', icon: '✓' }); adminEl._html = null; renderProfile(false); }
      catch (e) { toast({ title: 'Save failed', body: e.message, kind: 'emergency' }); }
      btn.disabled = false;
    };
  }
  $$('#profile-view [data-open-case]').forEach((b) => (b.onclick = () => select(b.dataset.openCase)));
}

// ============================================================ system check
async function runCheck() {
  $('#syscheck').classList.remove('hidden');
  $('#check-list').innerHTML = '<div class="muted"><span class="spinner"></span>&nbsp; Checking…</div>';
  try {
    const r = await api('/api/check');
    const names = { elevenlabs: 'ElevenLabs key', agent: 'Voice agent', parallel: 'Parallel', veed: 'VEED', publicMedia: 'Media hosting' };
    $('#check-list').innerHTML = Object.entries(r).map(([k, v]) => `<div class="check-item fade-up"><span>${v.ok ? '✅' : '⚠️'}</span><b>${names[k] || k}</b><span class="muted">${esc(v.detail)}</span></div>`).join('');
  } catch (e) { $('#check-list').innerHTML = `<div class="emer">${esc(e.message)}</div>`; }
}

// ============================================================ AI twin
let twinStream = null, recorder = null, voiceBlob = null, photoBlob = null;
function openTwin() {
  const d = D.doctor;
  $('#twin').classList.remove('hidden');
  $('#tw-name').value = d.name; $('#tw-title').value = d.title;
  $('#tw-selfie').innerHTML = faceHtml(d);
  $('#tw-photo-state').textContent = d.photoUrl ? 'your photo ✓' : 'default';
  $('#tw-voice-state').textContent = d.voiceCloned ? 'cloned ✓' : 'default voice';
  $('#tw-rec-state').textContent = '';
  voiceBlob = null; photoBlob = null;
  $('#tw-clone').disabled = true;
}
function closeTwin() {
  twinStream?.getTracks().forEach((t) => t.stop()); twinStream = null;
  $('#twin').classList.add('hidden');
  $('#tw-snap').classList.add('hidden');
}
$('#twin-close').onclick = closeTwin;
$('#tw-cam').onclick = async () => {
  try {
    twinStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1024 }, height: { ideal: 1024 } } });
    const v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; v.srcObject = twinStream;
    $('#tw-selfie').innerHTML = ''; $('#tw-selfie').appendChild(v);
    $('#tw-snap').classList.remove('hidden');
  } catch (e) { toast({ title: 'Camera unavailable', body: e.message, icon: '📷' }); }
};
$('#tw-snap').onclick = async () => {
  const v = $('#tw-selfie video'); if (!v) return;
  const s = Math.min(v.videoWidth, v.videoHeight);
  const c = document.createElement('canvas'); c.width = c.height = 768;
  c.getContext('2d').drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 768, 768);
  photoBlob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  twinStream?.getTracks().forEach((t) => t.stop()); twinStream = null;
  $('#tw-selfie').innerHTML = `<img src="${URL.createObjectURL(photoBlob)}">`;
  $('#tw-snap').classList.add('hidden');
  $('#tw-photo-state').textContent = 'new photo (unsaved)';
};
$('#tw-file').onchange = (e) => {
  const f = e.target.files[0]; if (!f) return;
  photoBlob = f; $('#tw-selfie').innerHTML = `<img src="${URL.createObjectURL(f)}">`; $('#tw-photo-state').textContent = 'new photo (unsaved)';
};
$('#tw-rec').onclick = async () => {
  if (recorder?.state === 'recording') { recorder.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = []; recorder.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    let secs = 0;
    const tick = setInterval(() => { secs++; $('#tw-rec-state').innerHTML = `<span class="rec-dot"></span> Recording ${secs}s (aim for 30s)`; if (secs >= 60) recorder.stop(); }, 1000);
    recorder.onstop = () => {
      clearInterval(tick); stream.getTracks().forEach((t) => t.stop());
      voiceBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      $('#tw-audio').src = URL.createObjectURL(voiceBlob); $('#tw-audio').classList.remove('hidden');
      $('#tw-rec').textContent = '⏺ Re-record';
      $('#tw-rec-state').textContent = `Recorded ${secs}s. ${secs < 20 ? 'A bit short; 30s gives a better clone.' : 'Sounds good.'}`;
      $('#tw-clone').disabled = false;
    };
    recorder.start(250);
    $('#tw-rec').textContent = '⏹ Stop';
    $('#tw-rec-state').innerHTML = '<span class="rec-dot"></span> Recording 0s';
  } catch (e) { toast({ title: 'Microphone unavailable', body: e.message, icon: '🎙️' }); }
};
$('#tw-clone').onclick = async () => {
  if (!$('#tw-consent').checked) { toast({ title: 'Tick the consent box first', icon: '✓' }); return; }
  if (!voiceBlob) return;
  $('#tw-clone').disabled = true; $('#tw-clone').innerHTML = '<span class="spinner"></span> Cloning…';
  try {
    const r = await fetch('/api/doctor/voice', { method: 'POST', headers: { 'Content-Type': voiceBlob.type }, body: voiceBlob }).then(async (x) => { const j = await x.json(); if (!x.ok) throw new Error(j.error); return j; });
    D.doctor = r; $('#tw-voice-state').textContent = r.voiceCloned ? 'cloned ✓' : 'default voice';
    toast({ title: r.voiceCloned ? 'Voice cloned' : 'Sample saved', body: r.warning || 'Your messages will now use your own voice.', icon: '🎙️' });
    renderMe(); D.composerFor = null; renderDetail();
  } catch (e) { toast({ title: 'Voice clone failed', body: e.message, kind: 'emergency', icon: '!' }); }
  $('#tw-clone').textContent = 'Clone my voice'; $('#tw-clone').disabled = false;
};
$('#tw-save').onclick = async () => {
  if (!$('#tw-consent').checked && photoBlob) { toast({ title: 'Tick the consent box first', icon: '✓' }); return; }
  try {
    D.doctor = await api('/api/doctor/profile', { json: { name: $('#tw-name').value, title: $('#tw-title').value } });
    if (photoBlob) D.doctor = await fetch('/api/doctor/photo', { method: 'POST', headers: { 'Content-Type': photoBlob.type || 'image/jpeg' }, body: photoBlob }).then((r) => r.json());
    renderMe(); D.composerFor = null; renderDetail(); closeTwin();
    toast({ title: 'AI twin saved', body: 'Your next message will use it.', icon: '✓' });
  } catch (e) { toast({ title: 'Save failed', body: e.message, kind: 'emergency' }); }
};
$('#tw-reset').onclick = async () => {
  D.doctor = await api('/api/doctor/profile', { json: { resetVoice: true, resetPhoto: true } });
  renderMe(); D.composerFor = null; renderDetail(); openTwin();
};

// ---- consultation notes: the GP dictates (e.g. with Wispr Flow) into one big box
const CN_HEADS = ['History', 'Examination', 'Assessment', 'Plan', 'Safety-netting', 'Follow-up'];
function fmtNotes(t) {
  return esc(t).replace(new RegExp(`(^|\\n)\\s*(${CN_HEADS.join('|')}|Impression|Diagnosis|Advice)\\s*:`, 'gi'), '$1<b>$2:</b>');
}
function planOf(t) {
  const m = t.match(/(?:^|\n)\s*plan\s*:\s*([\s\S]*?)(?=\n\s*(?:safety-netting|follow-up|advice)\s*:|$)/i);
  return m ? m[1].trim() : '';
}
function renderNotes(c) {
  const n = c.clinicianNotes;
  const html = n?.text
    ? `<div class="card-title">Consultation notes <span class="tag muted">${esc(n.by || '')} · ${timeAgo(n.at)}</span></div>
       <div class="cn-body">${fmtNotes(n.text)}</div>
       <div class="cn-meta"><span>${n.text.split(/\s+/).length} words</span><span class="spacer"></span>
         ${planOf(n.text) ? '<button class="btn btn-sm btn-ghost" id="cn-plan">Use plan as video message</button>' : ''}
         <button class="btn btn-sm btn-ghost" id="cn-copy">Copy</button>
         <button class="dictate-btn" id="cn-open">🗣️ Edit / dictate more</button></div>`
    : `<div class="card-title">Consultation notes</div>
       <div class="cn-empty"><p>Dictate your notes for this patient in one go: history, examination, assessment and plan.</p><button class="dictate-btn" id="cn-open">🗣️ Dictate notes</button></div>`;
  if (patch($('#d-notes'), html)) {
    $('#cn-open').onclick = () => openNotes(c.id);
    const cp = $('#cn-copy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(n.text); toast({ title: 'Notes copied', icon: '✓' }); } catch { toast({ title: 'Copy failed', kind: 'emergency' }); } };
    const pl = $('#cn-plan'); if (pl) pl.onclick = () => { const ta = $('#reply-text'); if (!ta) return; ta.value = planOf(n.text); ta.dispatchEvent(new Event('input')); ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); ta.focus(); };
  }
}
function openNotes(caseId) {
  const c = D.cases?.find?.((x) => x.id === caseId) || D.current || {};
  const m = $('#cn'), ta = $('#cn-text');
  $('#cn-who').textContent = c.patient?.name || 'this patient';
  ta.value = c.clinicianNotes?.text || '';
  const count = () => { const k = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0; $('#cn-count').textContent = `${k} word${k === 1 ? '' : 's'}`; };
  ta.oninput = count; count();
  $('#cn-heads').innerHTML = CN_HEADS.map((h) => `<button type="button" data-h="${h}">+ ${h}</button>`).join('');
  $('#cn-heads').onclick = (e) => {
    const h = e.target.closest('[data-h]')?.dataset.h; if (!h) return;
    const pos = ta.selectionStart ?? ta.value.length;
    const before = ta.value.slice(0, pos), after = ta.value.slice(pos);
    const ins = `${before && !before.endsWith('\n') ? '\n' : ''}${h}: `;
    ta.value = before + ins + after; ta.focus();
    ta.selectionStart = ta.selectionEnd = pos + ins.length; count();
  };
  m.classList.remove('hidden');
  setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; }, 50);
  const close = () => m.classList.add('hidden');
  $('#cn-cancel').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  $('#cn-save').onclick = async () => {
    const btn = $('#cn-save'); btn.disabled = true;
    try { await api(`/api/cases/${caseId}`, { method: 'PATCH', json: { clinicianNotes: ta.value } }); toast({ title: 'Notes saved', body: c.patient?.name || '', icon: '✓' }); close(); }
    catch (e) { toast({ title: 'Could not save notes', body: e.message, kind: 'emergency' }); }
    btn.disabled = false;
  };
}

// ============================================================ appointments
const AP = { cache: {}, loading: {}, formFor: {}, mode: 'in_person' };
const MODE_IC = { in_person: '🏥', phone: '📞', video: '🎥' };
const MODE_LABEL = { in_person: 'In person', phone: 'Phone call', video: 'Video call' };
const fmtAppt = (iso, withDay = true) => new Date(iso).toLocaleString('en-GB', { ...(withDay ? { weekday: 'short' } : {}), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function reloadAppts(pid) {
  if (AP.loading[pid]) return;
  AP.loading[pid] = true;
  try { AP.cache[pid] = await api(`/api/patients/${encodeURIComponent(pid)}/appointments`); } catch { AP.cache[pid] = AP.cache[pid] || { items: [] }; }
  AP.loading[pid] = false;
  for (const el of [$('#d-appts'), $('#p-appts')]) if (el && el.dataset.pid === pid) renderApptList(el, pid);
}
function nextWeekday() { const d = new Date(); d.setDate(d.getDate() + 1); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return d; }
function renderAppts(el, pid, c) {
  if (!el) return;
  const key = `${pid}|${c?.id || ''}`;
  if (el.dataset.key !== key) {
    el.dataset.key = key; el.dataset.pid = pid;
    const d = nextWeekday();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const today = new Date(); const minIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const times = []; for (let m = 8 * 60; m <= 18 * 60; m += 10) times.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    el.innerHTML = `
      <div class="card-title">Appointments <span class="tag muted" data-count></span></div>
      <div data-next></div>
      <form class="appt-form" autocomplete="off">
        <label>Date<input type="date" name="date" value="${iso}" min="${minIso}" required></label>
        <label>Time<select name="time">${times.map((t) => `<option ${t === '09:00' ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="full appt-modes">${Object.entries(MODE_LABEL).map(([k, l]) => `<button type="button" data-mode="${k}" class="${k === 'in_person' ? 'on' : ''}">${MODE_IC[k]} ${l}</button>`).join('')}</div>
        <label>Length<select name="duration"><option value="10">10 min</option><option value="15">15 min</option><option value="20">20 min</option><option value="30">30 min</option></select></label>
        <label>Reason<input name="reason" value="${esc(c?.intake?.chief_complaint ? 'Follow-up: ' + c.intake.chief_complaint : '')}" placeholder="e.g. Review results"></label>
      </form>
      <div class="appt-foot"><span class="dim" style="font-size:12.5px" data-msg></span><span class="spacer"></span><button class="btn btn-accent btn-sm" type="button" data-book>📅 Book appointment</button></div>
      <div class="appt-hist" data-hist><div class="skeleton"></div></div>`;
    let mode = 'in_person';
    el.querySelector('.appt-modes').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (!b) return; mode = b.dataset.mode; el.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x === b)); };
    el.querySelector('[data-book]').onclick = async () => {
      const f = el.querySelector('form'); const fd = new FormData(f);
      const at = new Date(`${fd.get('date')}T${fd.get('time')}:00`);
      if (isNaN(at)) { toast({ title: 'Pick a date and time', icon: '📅' }); return; }
      if (at < new Date()) { toast({ title: 'That time has already passed', body: 'Choose a later slot.', icon: '📅' }); return; }
      const btn = el.querySelector('[data-book]'); btn.disabled = true;
      try {
        const r = await api(`/api/patients/${encodeURIComponent(pid)}/appointments`, { json: { at: at.toISOString(), mode, duration: fd.get('duration'), reason: fd.get('reason'), caseId: c?.id } });
        AP.cache[pid] = r;
        const who = firstName(c?.patient?.name || D.profile?.name || 'the patient');
        toast({ title: 'Appointment booked', body: `${who} · ${fmtAppt(r.appointment.at)} · ${MODE_LABEL[r.appointment.mode]}`, icon: '📅' });
        el.querySelector('[data-msg]').innerHTML = `✓ Booked. <a href="#" data-mention>Add to message</a>`;
        el.querySelector('[data-mention]')?.addEventListener('click', (e) => {
          e.preventDefault();
          const ta = $('#reply-text'); if (!ta) return;
          const a = r.appointment, line = `I've booked you ${a.mode === 'phone' ? 'a phone call' : a.mode === 'video' ? 'a video call' : 'an appointment at the surgery'} on ${new Date(a.at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`;
          ta.value = ta.value.trim() ? `${ta.value.trim()} ${line}` : `Hi ${who}, ${line}`;
          ta.dispatchEvent(new Event('input')); ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); ta.focus();
        });
        renderApptList(el, pid);
      } catch (e) { toast({ title: 'Could not book', body: e.message, kind: 'emergency' }); }
      btn.disabled = false;
    };
    el.querySelector('[data-hist]').onclick = async (e) => {
      if (e.target.closest('[data-hmore]')) { AP.showAll = { ...(AP.showAll || {}), [pid]: !AP.showAll?.[pid] }; renderApptList(el, pid); return; }
      const hc = e.target.closest('[data-hclear]');
      if (hc) {
        if (!hc.dataset.armed) { hc.dataset.armed = '1'; hc.textContent = 'Click again to clear'; hc.classList.add('armed'); setTimeout(() => { if (hc.isConnected) { delete hc.dataset.armed; hc.textContent = 'Clear history'; hc.classList.remove('armed'); } }, 3000); return; }
        hc.disabled = true;
        try { AP.cache[pid] = await api(`/api/patients/${encodeURIComponent(pid)}/history/clear`, { json: {} }); renderApptList(el, pid); toast({ title: 'History cleared', body: 'Past entries are hidden. Requests and clinical records are kept.', icon: '🧹' }); }
        catch (err) { toast({ title: 'Could not clear', body: err.message, kind: 'emergency' }); hc.disabled = false; }
        return;
      }
      if (e.target.closest('[data-hrestore]')) {
        try { AP.cache[pid] = await api(`/api/patients/${encodeURIComponent(pid)}/history/clear`, { json: { undo: true } }); renderApptList(el, pid); toast({ title: 'History restored', icon: '↺' }); }
        catch (err) { toast({ title: 'Could not restore', body: err.message, kind: 'emergency' }); }
        return;
      }
      const b = e.target.closest('[data-st]'); if (!b) return;
      b.disabled = true;
      try { AP.cache[pid] = await api(`/api/patients/${encodeURIComponent(pid)}/appointments/${b.dataset.id}`, { json: { status: b.dataset.st } }); renderApptList(el, pid); }
      catch (err) { toast({ title: 'Update failed', body: err.message, kind: 'emergency' }); b.disabled = false; }
    };
    if (AP.cache[pid]) renderApptList(el, pid);
    reloadAppts(pid);
  }
}
function renderApptList(el, pid) {
  const data = AP.cache[pid]; if (!data) return;
  const now = Date.now();
  const upcoming = data.items.filter((a) => a.kind === 'booked' && a.status === 'booked' && new Date(a.at).getTime() >= now - 30 * 60000).sort((a, b) => new Date(a.at) - new Date(b.at));
  const past = data.items.filter((a) => !upcoming.includes(a));
  const nx = upcoming[0];
  const d = nx && new Date(nx.at);
  patch(el.querySelector('[data-next]'), nx ? `<div class="appt-next"><div class="cal"><small>${d.toLocaleString('en-GB', { month: 'short' }).toUpperCase()}</small><b>${d.getDate()}</b></div><div class="t"><b>Next: ${esc(fmtAppt(nx.at))}</b><span>${MODE_IC[nx.mode]} ${MODE_LABEL[nx.mode]} · ${nx.duration} min${nx.reason ? ' · ' + esc(nx.reason) : ''}</span></div></div>` : '');
  el.querySelector('[data-count]').textContent = `${upcoming.length} upcoming · ${past.length} past`;
  const row = (a) => {
    if (a.kind === 'checkin') return `<div class="appt-row"><span class="when">${esc(fmtAppt(a.at))}</span><span class="what"><b>Nura Health check-in</b><span>${esc(a.reason || '—')}${a.slot ? ' · for ' + esc(a.slot.toLowerCase()) : ''}</span></span><span class="appt-st checkin">Check-in</span></div>`;
    const acts = a.status === 'booked' && new Date(a.at).getTime() >= now - 30 * 60000
      ? `<span class="acts"><button data-st="completed" data-id="${a.id}" title="Mark as done">✓ Done</button><button data-st="cancelled" data-id="${a.id}" title="Cancel">Cancel</button></span>`
      : `<span class="appt-st ${a.status}">${{ booked: 'Booked', completed: 'Done', cancelled: 'Cancelled', missed: 'Missed' }[a.status] || a.status}</span>`;
    return `<div class="appt-row"><span class="when">${esc(fmtAppt(a.at))}</span><span class="what"><b>${MODE_IC[a.mode] || ''} ${MODE_LABEL[a.mode] || 'Appointment'} · ${a.duration} min</b><span>${esc(a.reason || '—')}${a.by ? ' · ' + esc(a.by) : ''}</span></span>${acts}</div>`;
  };
  const all = !!AP.showAll?.[pid], LIMIT = 5, shown = all ? past : past.slice(0, LIMIT);
  const histHead = `<h4 class="hist-h">History${past.length ? ` <span class="dim">${past.length}</span>` : ''}<span class="spacer"></span>${data.hidden ? `<button class="linkbtn" data-hrestore title="Show entries hidden on ${esc(fmtAppt(data.clearedAt))}">Restore ${data.hidden} hidden</button>` : ''}${past.length ? '<button class="linkbtn" data-hclear>Clear history</button>' : ''}</h4>`;
  const more = past.length > LIMIT ? `<button class="linkbtn more" data-hmore>${all ? 'Show less' : `Show all ${past.length}`}</button>` : '';
  patch(el.querySelector('[data-hist]'), `${upcoming.length ? `<h4>Upcoming</h4>${upcoming.map(row).join('')}` : ''}${histHead}${past.length ? shown.map(row).join('') + more : `<div class="dim" style="font-size:13px">${data.hidden ? 'History cleared.' : 'No previous appointments.'}</div>`}`);
}

// ============================================================ clinical tools: vitals + NEWS2, prescribing, referrals, fit notes, outcome
const CL_TABS = [['vitals', '🩺 Vitals'], ['rx', '💊 Prescribe'], ['ref', '📨 Refer'], ['fit', '📄 Fit note'], ['out', '✅ Outcome']];
const RISK_CLS = { high: 'bad', medium: 'warn', 'low-medium': 'warn', low: 'ok' };
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
let FORM = null;
async function loadFormulary() { if (!FORM) FORM = await api('/api/formulary'); return FORM; }
function cdraft(c) {
  D.cdraft ||= {};
  if (!D.cdraft[c.id]) {
    const i = c.intake || {}, q = c.research?.quick || {};
    const lastObs = c.observations?.[0];
    D.cdraft[c.id] = {
      tab: 'vitals', obs: { source: 'clinic', avpu: 'A' },
      rx: { items: [], pharmacy: '', ok: false, warnings: [] },
      ref: { specialty: '', urgency: 'routine', reason: i.chief_complaint || '', details: i.summary || '', obs: lastObs ? obsText(lastObs) : '', question: '' },
      fit: { condition: i.chief_complaint || '', fit: 'not_fit', adjustments: [], from: isoDay(Date.now()), to: isoDay(Date.now() + 6 * 864e5), reassess: false, comments: '' },
      out: { outcome: '', problem: q.differentials?.[0]?.condition || '', safetyNet: (q.safety_netting || []).join(' '), followUp: '', close: true },
    };
  }
  return D.cdraft[c.id];
}
function obsText(o) {
  const b = [o.temp != null && `T ${o.temp}°C`, o.hr != null && `HR ${o.hr}`, o.sbp != null && `BP ${o.sbp}${o.dbp ? '/' + o.dbp : ''}`, o.rr != null && `RR ${o.rr}`, o.spo2 != null && `SpO2 ${o.spo2}%${o.o2 ? ' on O2' : ''}`, o.avpu && `AVPU ${o.avpu}`].filter(Boolean);
  return `${b.join(', ')}${o.news2 ? ` · NEWS2 ${o.news2.total}` : ''} (${o.source}, ${new Date(o.at).toLocaleDateString('en-GB')})`;
}
function n2Badge(n) { return n ? `<span class="n2 ${RISK_CLS[n.risk]}" title="${esc(n.action)}">NEWS2 <b>${n.total}</b> · ${esc(n.risk)}${n.complete ? '' : ' · partial'}</span>` : ''; }

function renderClinical(c, fresh) {
  const el = $('#d-clinical'); if (!el) return;
  if (c.status === 'intake') { patch(el, ''); el.style.display = 'none'; return; }
  el.style.display = '';
  if (!FORM) { loadFormulary().then(() => renderClinical(c, true)); return; }
  if (!fresh && el.contains(document.activeElement) && document.activeElement.matches('input,textarea,select')) return; // don't clobber typing
  const d = cdraft(c), i = c.intake || {};
  const docs = [...(c.prescriptions || []).map((x) => ({ ...x, label: `💊 ${x.items.map((y) => y.drug.split(' ').slice(0, 2).join(' ')).join(', ')}` })),
    ...(c.referrals || []).map((x) => ({ ...x, label: `📨 ${x.specialty} · ${FORM.urgency[x.urgency]}` })),
    ...(c.fitNotes || []).map((x) => ({ ...x, label: `📄 Fit note ${new Date(x.from).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${new Date(x.to).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` }))].sort((a, b) => b.at.localeCompare(a.at));
  const allergy = i.allergies && !/^(none|no|nil|nkda|no known)/i.test(i.allergies);
  const t = d.tab;
  const val = (o, k) => esc(o[k] ?? '');
  let body = '';
  if (t === 'vitals') {
    const f = (k, l, unit, ph) => `<label class="cl-f">${l}<span class="cl-u"><input type="number" step="any" data-obs="${k}" value="${val(d.obs, k)}" placeholder="${ph}">${unit ? `<i>${unit}</i>` : ''}</span></label>`;
    body = `<div class="cl-grid">${f('temp', 'Temperature', '°C', '37.0')}${f('hr', 'Heart rate', 'bpm', '72')}${f('sbp', 'Systolic BP', 'mmHg', '120')}${f('dbp', 'Diastolic BP', 'mmHg', '80')}${f('rr', 'Resp. rate', '/min', '16')}${f('spo2', 'SpO₂', '%', '98')}
      <label class="cl-f">Consciousness<select data-obs="avpu">${['A', 'C', 'V', 'P', 'U'].map((x) => `<option ${d.obs.avpu === x ? 'selected' : ''} value="${x}">${{ A: 'Alert', C: 'New confusion', V: 'Voice', P: 'Pain', U: 'Unresponsive' }[x]}</option>`).join('')}</select></label>
      <label class="cl-f">Source<select data-obs="source"><option value="clinic" ${d.obs.source === 'clinic' ? 'selected' : ''}>Measured in clinic</option><option value="home" ${d.obs.source === 'home' ? 'selected' : ''}>Patient reported (home kit)</option></select></label>
      ${f('weight', 'Weight', 'kg', '70')}${f('height', 'Height', 'cm', '170')}${f('glucose', 'Blood glucose', 'mmol/L', '5.5')}${f('peakflow', 'Peak flow', 'L/min', '450')}
      <label class="cl-chk"><input type="checkbox" data-obs="o2" ${d.obs.o2 ? 'checked' : ''}> On supplemental oxygen</label></div>
      <div class="cl-n2" id="cl-n2"></div>
      <div class="cl-act"><span class="dim">NEWS2 uses temperature, HR, BP, RR, SpO₂ and consciousness.</span><span class="spacer"></span><button class="btn btn-sm btn-primary" data-cl-save="obs">Record observations</button></div>
      ${c.observations?.length ? `<table class="cl-tbl"><tr><th>When</th><th>Readings</th><th>Score</th></tr>${c.observations.slice(0, 5).map((o) => `<tr><td>${timeAgo(o.at)}<br><span class="dim">${esc(o.source)}</span></td><td>${esc(obsText(o).replace(/ · NEWS2.*$/, '').replace(/ \(.*\)$/, ''))}${o.bmi ? ` · BMI ${o.bmi}` : ''}${o.glucose != null ? ` · BG ${o.glucose}` : ''}${o.peakflow != null ? ` · PEF ${o.peakflow}` : ''}</td><td>${n2Badge(o.news2)}</td></tr>`).join('')}</table>` : ''}`;
  } else if (t === 'rx') {
    body = `${allergy ? `<div class="cl-allergy">⚠️ Allergies: <b>${esc(i.allergies)}</b></div>` : `<div class="cl-allergy ok">No known allergies recorded</div>`}
      ${i.medications && !/^(none|no|nil)/i.test(i.medications) ? `<div class="dim" style="font-size:12.5px;margin:-4px 0 10px">Current medication: ${esc(i.medications)}</div>` : ''}
      <div class="cl-add"><input list="cl-drugs" id="cl-drug" placeholder="Search the formulary, e.g. amoxicillin"><datalist id="cl-drugs">${FORM.formulary.map((x) => `<option value="${esc(x.drug)}">`).join('')}</datalist><button class="btn btn-sm" data-cl-add>+ Add</button></div>
      <div class="cl-items">${d.rx.items.map((x, k) => `<div class="cl-item"><div class="cl-item-h"><b>${esc(x.drug)}</b><button class="x" data-rx-del="${k}" title="Remove">✕</button></div>
        <div class="cl-item-g"><input data-rx="${k}" data-k="directions" value="${esc(x.directions)}" placeholder="Directions"><input data-rx="${k}" data-k="duration" value="${esc(x.duration)}" placeholder="Duration"><input data-rx="${k}" data-k="quantity" value="${esc(x.quantity)}" placeholder="Quantity"></div></div>`).join('') || '<div class="dim" style="font-size:13px;padding:8px 0">No items yet.</div>'}</div>
      <div id="cl-warn">${warnHtml(d.rx.warnings)}</div>
      <label class="cl-f" style="margin-top:8px">Nominated pharmacy<input data-rxp value="${esc(d.rx.pharmacy)}" placeholder="e.g. Boots, 12 High Street"></label>
      <div class="cl-act">${d.rx.warnings.length ? `<label class="cl-chk"><input type="checkbox" id="cl-ack" ${d.rx.ok ? 'checked' : ''}> I've reviewed the warnings and want to prescribe</label>` : '<span class="dim">Safety checks run as you add items. Always check the BNF.</span>'}<span class="spacer"></span><button class="btn btn-sm btn-primary" data-cl-save="rx" ${d.rx.items.length ? '' : 'disabled'}>Issue prescription</button></div>`;
  } else if (t === 'ref') {
    const r = d.ref;
    body = `<div class="cl-grid two"><label class="cl-f">Specialty<select data-ref="specialty"><option value="">Choose…</option>${FORM.specialties.map((x) => `<option ${r.specialty === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="cl-f">Urgency<select data-ref="urgency">${Object.entries(FORM.urgency).map(([k, l]) => `<option value="${k}" ${r.urgency === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
      <label class="cl-f">Reason for referral<input data-ref="reason" value="${val(r, 'reason')}"></label>
      <label class="cl-f">History<textarea rows="3" data-ref="details">${val(r, 'details')}</textarea></label>
      <label class="cl-f">Examination &amp; observations<input data-ref="obs" value="${val(r, 'obs')}" placeholder="Record vitals to fill this in"></label>
      <label class="cl-f">Question for the specialist<input data-ref="question" value="${val(r, 'question')}" placeholder="What would you like them to answer?"></label>
      <div class="cl-act"><span class="dim">Medication, allergies and history are added to the letter automatically.</span><span class="spacer"></span><button class="btn btn-sm btn-primary" data-cl-save="ref">Send referral</button></div>`;
  } else if (t === 'fit') {
    const f = d.fit, adj = [['phased', 'Phased return'], ['hours', 'Altered hours'], ['duties', 'Amended duties'], ['adaptations', 'Workplace adaptations']];
    body = `<label class="cl-f">Condition<input data-fit="condition" value="${val(f, 'condition')}"></label>
      <div class="cl-seg"><button class="${f.fit === 'not_fit' ? 'on' : ''}" data-fitv="not_fit">Not fit for work</button><button class="${f.fit === 'may_be_fit' ? 'on' : ''}" data-fitv="may_be_fit">May be fit, with advice</button></div>
      ${f.fit === 'may_be_fit' ? `<div class="cl-chks">${adj.map(([k, l]) => `<label class="cl-chk"><input type="checkbox" data-adj="${k}" ${f.adjustments.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>` : ''}
      <div class="cl-grid two"><label class="cl-f">From<input type="date" data-fit="from" value="${val(f, 'from')}"></label><label class="cl-f">To<input type="date" data-fit="to" value="${val(f, 'to')}"></label></div>
      <label class="cl-f">Comments<textarea rows="2" data-fit="comments" placeholder="Functional effects, advice for the employer">${val(f, 'comments')}</textarea></label>
      <div class="cl-act"><label class="cl-chk"><input type="checkbox" data-fit="reassess" ${f.reassess ? 'checked' : ''}> Reassess at the end of this period</label><span class="spacer"></span><button class="btn btn-sm btn-primary" data-cl-save="fit">Issue fit note</button></div>`;
  } else {
    const o = d.out, diffs = c.research?.quick?.differentials || [];
    body = c.outcome ? `<div class="cl-done"><b>${esc(c.outcome.label)}</b>${c.outcome.problem ? ` · ${esc(c.outcome.problem)}` : ''}<div class="dim">${esc(c.outcome.by)} · ${timeAgo(c.outcome.at)}${c.outcome.followUp ? ` · follow up in ${esc(c.outcome.followUp)}` : ''}</div>${c.outcome.safetyNet ? `<p>${esc(c.outcome.safetyNet)}</p>` : ''}${c.status === 'closed' ? '<button class="btn btn-sm" data-cl-reopen>Reopen request</button>' : ''}</div>` : '';
    body += `<div class="cl-grid two"><label class="cl-f">Outcome<select data-out="outcome"><option value="">Choose…</option>${Object.entries(FORM.outcomes).map(([k, l]) => `<option value="${k}" ${o.outcome === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="cl-f">Working diagnosis<input list="cl-dx" data-out="problem" value="${val(o, 'problem')}" placeholder="Problem / diagnosis"><datalist id="cl-dx">${diffs.map((x) => `<option value="${esc(x.condition)}">`).join('')}</datalist></label></div>
      <label class="cl-f">Safety-netting advice given<textarea rows="3" data-out="safetyNet">${val(o, 'safetyNet')}</textarea></label>
      <div class="cl-grid two"><label class="cl-f">Follow-up<select data-out="followUp">${['', '2 days', '1 week', '2 weeks', '4 weeks', '3 months'].map((x) => `<option value="${x}" ${o.followUp === x ? 'selected' : ''}>${x || 'None needed'}</option>`).join('')}</select></label><span></span></div>
      <div class="cl-act"><label class="cl-chk"><input type="checkbox" data-out="close" ${o.close ? 'checked' : ''}> Close the request</label><span class="spacer"></span><button class="btn btn-sm btn-primary" data-cl-save="out">${c.outcome ? 'Update outcome' : 'Record outcome'}</button></div>`;
  }
  const html = `<div class="card-title">Clinical tools ${n2Badge(c.observations?.[0]?.news2)} ${c.status === 'closed' ? '<span class="tag muted" style="margin-left:0">Closed</span>' : ''}<span class="tag muted" style="margin-left:auto">Prototype decision support</span></div>
    <div class="cl-tabs">${CL_TABS.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-cl-tab="${k}">${l}${k === 'rx' && c.prescriptions?.length ? ` <i>${c.prescriptions.length}</i>` : k === 'ref' && c.referrals?.length ? ` <i>${c.referrals.length}</i>` : k === 'fit' && c.fitNotes?.length ? ` <i>${c.fitNotes.length}</i>` : k === 'out' && c.outcome ? ' <i>✓</i>' : ''}</button>`).join('')}</div>
    <div class="cl-body">${body}</div>
    ${docs.length ? `<div class="cl-docs"><small>Issued for this request</small>${docs.map((x) => `<a href="/api/docs/${c.id}/${x.id}" target="_blank" rel="noopener">${esc(x.label)} <span class="dim">· ${timeAgo(x.at)} · Print ↗</span></a>`).join('')}</div>` : ''}`;
  if (!patch(el, html) && !fresh) return;
  bindClinical(c, d);
  if (t === 'vitals') previewN2(d);
}
function warnHtml(w) {
  return (w || []).map((x) => `<div class="cl-w ${x.level}">${x.level === 'block' ? '⛔' : '⚠️'} ${x.drug ? `<b>${esc(x.drug.split(' ')[0])}</b>: ` : ''}${esc(x.msg)}</div>`).join('');
}
let n2Timer = 0;
function previewN2(d) {
  clearTimeout(n2Timer);
  n2Timer = setTimeout(async () => {
    const box = $('#cl-n2'); if (!box) return;
    const has = ['temp', 'hr', 'sbp', 'rr', 'spo2'].some((k) => d.obs[k] !== undefined && d.obs[k] !== '');
    if (!has) { box.innerHTML = '<span class="dim">Enter readings to see a live NEWS2 score.</span>'; return; }
    const n = await api('/api/news2', { json: d.obs });
    box.innerHTML = `${n2Badge(n)} <span class="cl-n2-act">${esc(n.action)}</span>`;
  }, 200);
}
let rxTimer = 0;
function checkRx(c, d) {
  clearTimeout(rxTimer);
  rxTimer = setTimeout(async () => {
    const r = await api(`/api/cases/${c.id}/rxcheck`, { json: { items: d.rx.items } });
    const before = d.rx.warnings.length; d.rx.warnings = r.warnings; if (!r.warnings.length) d.rx.ok = false;
    if (!!before !== !!r.warnings.length) renderClinical(c, true); else { const w = $('#cl-warn'); if (w) w.innerHTML = warnHtml(r.warnings); }
  }, 250);
}
function bindClinical(c, d) {
  const el = $('#d-clinical');
  $$('[data-cl-tab]', el).forEach((b) => (b.onclick = () => { d.tab = b.dataset.clTab; renderClinical(c, true); }));
  $$('[data-obs]', el).forEach((x) => (x.oninput = x.onchange = () => { d.obs[x.dataset.obs] = x.type === 'checkbox' ? x.checked : x.value; previewN2(d); }));
  $$('[data-ref]', el).forEach((x) => (x.oninput = x.onchange = () => { d.ref[x.dataset.ref] = x.value; }));
  $$('[data-fit]', el).forEach((x) => (x.oninput = x.onchange = () => { d.fit[x.dataset.fit] = x.type === 'checkbox' ? x.checked : x.value; }));
  $$('[data-fitv]', el).forEach((b) => (b.onclick = () => { d.fit.fit = b.dataset.fitv; renderClinical(c, true); }));
  $$('[data-adj]', el).forEach((x) => (x.onchange = () => { const k = x.dataset.adj; d.fit.adjustments = x.checked ? [...new Set([...d.fit.adjustments, k])] : d.fit.adjustments.filter((y) => y !== k); }));
  $$('[data-out]', el).forEach((x) => (x.oninput = x.onchange = () => { d.out[x.dataset.out] = x.type === 'checkbox' ? x.checked : x.value; }));
  const rxp = $('[data-rxp]', el); if (rxp) rxp.oninput = () => (d.rx.pharmacy = rxp.value);
  $$('[data-rx]', el).forEach((x) => (x.oninput = () => { d.rx.items[+x.dataset.rx][x.dataset.k] = x.value; }));
  $$('[data-rx-del]', el).forEach((b) => (b.onclick = () => { d.rx.items.splice(+b.dataset.rxDel, 1); renderClinical(c, true); checkRx(c, d); }));
  const ack = $('#cl-ack', el); if (ack) ack.onchange = () => (d.rx.ok = ack.checked);
  const add = () => {
    const inp = $('#cl-drug'); const v = inp.value.trim(); if (!v) return; inp.value = '';
    const f = FORM.formulary.find((x) => x.drug.toLowerCase() === v.toLowerCase());
    d.rx.items.push(f ? { drug: f.drug, directions: f.directions, duration: f.duration, quantity: f.quantity } : { drug: v, directions: '', duration: '', quantity: '' });
    renderClinical(c, true); checkRx(c, d); $('#cl-drug')?.focus();
  };
  const ab = $('[data-cl-add]', el); if (ab) { ab.onclick = add; $('#cl-drug').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }; $('#cl-drug').onchange = () => { if (FORM.formulary.some((x) => x.drug === $('#cl-drug').value)) add(); }; }
  const ro = $('[data-cl-reopen]', el); if (ro) ro.onclick = async () => { await api(`/api/cases/${c.id}/reopen`, { json: {} }); toast({ title: 'Request reopened', icon: '↺' }); };
  const save = $('[data-cl-save]', el);
  if (save) save.onclick = async () => {
    const kind = save.dataset.clSave; save.disabled = true;
    try {
      if (kind === 'obs') {
        const o = await api(`/api/cases/${c.id}/obs`, { json: d.obs });
        d.obs = { source: d.obs.source, avpu: 'A' }; d.ref.obs = obsText(o);
        toast({ title: `Observations saved · NEWS2 ${o.news2.total}`, body: o.news2.action, icon: '🩺', kind: o.news2.total >= 5 ? 'emergency' : undefined });
      } else if (kind === 'rx') {
        if (d.rx.warnings.some((w) => w.level === 'block') && !d.rx.ok) { toast({ title: 'Review the allergy warning first', body: 'Tick the box to confirm, or change the medicine.', kind: 'emergency' }); save.disabled = false; return; }
        if (d.rx.warnings.length && !d.rx.ok) { toast({ title: 'Please confirm you have reviewed the warnings', kind: 'emergency' }); save.disabled = false; return; }
        const rx = await api(`/api/cases/${c.id}/prescriptions`, { json: { items: d.rx.items, pharmacy: d.rx.pharmacy, override: d.rx.ok } });
        d.rx = { items: [], pharmacy: d.rx.pharmacy, ok: false, warnings: [] };
        if (!d.out.outcome) d.out.outcome = 'prescription';
        toast({ title: 'Prescription issued', body: `Sent to ${rx.pharmacy || 'the patient'} · open it to print`, icon: '💊' });
      } else if (kind === 'ref') {
        await api(`/api/cases/${c.id}/referrals`, { json: d.ref });
        if (!d.out.outcome) d.out.outcome = 'referral';
        toast({ title: `Referral sent to ${d.ref.specialty}`, icon: '📨' });
      } else if (kind === 'fit') {
        await api(`/api/cases/${c.id}/fitnote`, { json: d.fit });
        toast({ title: 'Fit note issued', body: 'The patient can download it from their dashboard', icon: '📄' });
      } else if (kind === 'out') {
        if (!d.out.outcome) { toast({ title: 'Choose an outcome', kind: 'emergency' }); save.disabled = false; return; }
        await api(`/api/cases/${c.id}/outcome`, { json: d.out });
        toast({ title: d.out.close ? 'Outcome recorded and request closed' : 'Outcome recorded', icon: '✅' });
      }
      $('#d-clinical')._html = null;
    } catch (e) { save.disabled = false; toast({ title: 'Could not save', body: e.message, kind: 'emergency' }); }
  };
}
