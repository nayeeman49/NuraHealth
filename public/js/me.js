// Patient dashboard: the patient's own requests, who is handling them, messages, appointments and health record.
// Patients only see their own data, through /api/me (no triage maths, research or staff notes).
import { $, $$, esc, api, events, toast, URGENCY, timeAgo, firstName } from './common.js';

const slug = (p) => `${String(p.name || 'patient').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'patient'}-${p.age || 'na'}`;
const params = new URLSearchParams(location.search);
const saved = (() => { try { return JSON.parse(localStorage.getItem('fl_patient') || 'null'); } catch { return null; } })();
let PID = params.get('id') || (saved?.name && saved?.age ? slug(saved) : null);
let M = null;
const PATIENT_URGENCY = { emergency: 'Go to A&E or call 999 now', urgent: 'You should be seen today', routine: 'A clinician will see you this week', self_care: 'This can usually be managed at home' };

init();
async function init() {
  if (!PID) return showFind();
  try { M = await api(`/api/me/${encodeURIComponent(PID)}`); } catch { return showFind(true); }
  render();
  $('#who').style.display = ''; $('#who').innerHTML = `<span class="dot"></span>${esc(M.name)}`;
  $('#switch').style.display = ''; $('#switch').onclick = (e) => { e.preventDefault(); localStorage.removeItem('fl_patient'); location.href = '/me'; };
  events({ case: (c) => { if ((c.patientId || slug(c.patient || {})) === PID) refresh(); }, patient: (x) => { if (x?.id === PID) refresh(); }, reset: () => location.reload() });
}
let rt = null;
function refresh() { clearTimeout(rt); rt = setTimeout(async () => { try { M = await api(`/api/me/${encodeURIComponent(PID)}`); render(); } catch {} }, 400); }

function showFind(notFound = false) {
  $('#app').innerHTML = `<div class="card find fade-up"><h2 style="margin:0 0 4px">Find my requests</h2>
    <p class="muted" style="margin:0 0 16px;font-size:14px">${notFound ? "We couldn't find a request under those details yet. " : ''}Enter the name and age you used when you spoke to Steve.</p>
    <form id="find"><input name="name" placeholder="Full name" required value="${esc(saved?.name || '')}" /><input name="age" type="number" placeholder="Age" required value="${esc(saved?.age || '')}" />
    <button class="btn btn-primary" style="width:100%">Open my dashboard →</button></form>
    <a class="btn btn-ghost" href="/" style="width:100%;margin-top:8px">Start a new request instead</a></div>`;
  $('#find').onsubmit = (e) => {
    e.preventDefault();
    const p = Object.fromEntries(new FormData(e.target));
    localStorage.setItem('fl_patient', JSON.stringify({ ...(saved || {}), ...p }));
    PID = slug(p); init();
  };
}

function stepsFor(c) {
  const replied = c.replies.length > 0 || c.status === 'replied';
  if (c.status === 'closed' && c.outcome) return [
    { done: true, t: 'Request sent', s: new Date(c.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) },
    { done: true, t: 'Checked', s: 'Against NHS guidance' },
    { done: true, t: 'Seen by a clinician', s: c.with?.name || 'Your GP' },
    { done: true, t: 'Completed', s: c.outcome.label },
  ];
  return [
    { done: true, t: 'Request sent', s: new Date(c.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) },
    { done: !!c.urgency, now: !c.urgency, t: 'Checked', s: c.urgency ? 'Against NHS guidance' : 'In progress' },
    { done: !!c.with, now: !!c.urgency && !c.with, t: c.with ? `With ${c.with.name || c.with.team}` : 'Sent to the right person', s: c.with ? c.with.team : 'Our team will pick the right clinician' },
    { done: replied || !!c.booked, now: !!c.with && !replied && !c.booked, t: c.booked ? 'Appointment booked' : replied ? 'Reply sent' : 'Reply or appointment', s: c.booked ? new Date(c.booked.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : replied ? 'See messages' : c.with?.sla || 'We will contact you' },
  ];
}

function render() {
  const active = M.cases.find((c) => !['replied', 'closed'].includes(c.status) && c.status !== 'intake') || M.cases[0];
  const messages = M.cases.flatMap((c) => c.replies.map((r) => ({ ...r, complaint: c.complaint }))).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
  const upcoming = (M.appointments || []).filter((a) => a.status === 'booked' && new Date(a.at) > new Date()).sort((a, b) => new Date(a.at) - new Date(b.at));
  const media = M.cases.flatMap((c) => c.media);
  const real = (arr) => arr.filter((x) => !/^(none|no|nil)/i.test(x.v));
  let activeHtml = '<div class="card"><div class="empty">No requests yet.</div></div>';
  if (active) {
    const st = stepsFor(active), done = st.filter((x) => x.done).length;
    activeHtml = `<section class="card fade-up">
      <div class="card-title">${['replied', 'closed'].includes(active.status) ? 'Latest request' : 'Your current request'} <span class="tag dim">${active.id}</span></div>
      <div class="active-h"><div style="flex:1"><h2>${esc(active.complaint || 'Your symptoms')}</h2><div class="sub">Sent ${timeAgo(active.createdAt)}${active.intake.severity !== undefined ? ` · you rated it ${active.intake.severity}/10` : ''}</div></div>
        ${active.urgency ? `<span class="urg-badge" style="--c:var(--${active.urgency})">${URGENCY[active.urgency].label}</span>` : ''}</div>
      ${active.urgency === 'emergency' ? `<div class="priority" style="--c:var(--emergency);margin-top:14px"><b>Please don't wait</b> Call 999 or go to A&E now. <a href="tel:999">Call 999</a></div>` : active.urgency && active.status !== 'closed' ? `<p class="muted" style="margin:10px 0 0;font-size:14px">${PATIENT_URGENCY[active.urgency]}.</p>` : ''}
      <div class="track"><div class="ln"><i style="width:${((done - 1) / 3) * 100}%"></i></div>${st.map((x, k) => `<div class="tst ${x.done ? 'done' : ''} ${x.now && !x.done ? 'now' : ''}"><div class="b">${x.done ? '✓' : k + 1}</div><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div>`).join('')}</div>
      ${active.status === 'closed' && active.outcome ? `<div class="with"><div class="ic">✅</div><div><b>${esc(active.outcome.label)}</b><span>This request is complete${active.outcome.followUp ? `. Follow-up in ${esc(active.outcome.followUp)}` : ''}. See your documents below.</span></div></div>` : active.with ? `<div class="with"><div class="ic">${active.with.icon || '🩺'}</div><div><b>${esc(active.with.name || active.with.team)} is looking after this</b><span>${esc([...new Set([active.with.role, active.with.team].filter(Boolean))].join(' · '))}${active.with.sla ? ` · usually ${esc(active.with.sla.toLowerCase())}` : ''}</span></div></div>`
        : `<div class="with"><div class="ic">📋</div><div><b>Our care team is choosing the right person</b><span>That might be a GP, nurse, pharmacist, physio or another specialist. We'll update this page.</span></div></div>`}
      ${active.media.length ? `<div style="display:flex;gap:6px;margin-top:14px">${active.media.map((m) => (m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline style="width:58px;height:58px;border-radius:12px;object-fit:cover"></video>` : `<img src="${m.url}" style="width:58px;height:58px;border-radius:12px;object-fit:cover" alt="">`)).join('')}</div>` : ''}
    </section>`;
  }
  $('#app').innerHTML = `
    <div class="hello fade-up"><div><h1>Hi <em>${esc(firstName(M.name))}</em></h1><p>${M.visits} request${M.visits > 1 ? 's' : ''} since ${new Date(M.firstSeen).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</p></div><div class="spacer"></div>
      <a class="btn btn-accent" href="/patient?mode=self&go=1">＋ New request</a></div>
    <div class="grid">
      <div class="col">
        ${activeHtml}
        <section class="card fade-up" style="--d:1"><div class="card-title">Messages from your care team ${messages.length ? `<span class="tag">${messages.length}</span>` : ''}</div>
          ${messages.length ? messages.map((r, k) => `<div class="msg">${r.videoUrl ? `<video src="${r.videoUrl}" controls playsinline preload="metadata"></video>` : r.audioUrl ? `<audio src="${r.audioUrl}" controls style="width:100%"></audio>` : ''}<p>${esc(r.text)}</p><small>About: ${esc(r.complaint || 'your request')}${r.at ? ` · ${timeAgo(r.at)}` : ''}${k === 0 ? '<span class="badge-new">Latest</span>' : ''}</small></div>`).join('') : '<div class="dim" style="font-size:14px">No messages yet. If your clinician wants to tell you anything before your appointment, it will appear here.</div>'}
        </section>
        ${docsHtml()}
        <section class="card fade-up" style="--d:2"><div class="card-title">All my requests</div>
          ${M.cases.map((c) => `<div class="past"><time>${new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</time><div><b>${esc(c.complaint || 'Request')}</b><span>${c.status === 'closed' ? `✅ ${esc(c.outcome?.label || 'Completed')}` : c.with ? `${esc(c.with.icon || '')} ${esc(c.with.name || c.with.team)}` : c.status === 'intake' ? 'Not finished' : 'Waiting for the care team'}${c.replies.length ? ' · reply sent' : ''}</span></div>${c.urgency ? `<span class="urg-badge" style="--c:var(--${c.urgency})">${URGENCY[c.urgency].label}</span>` : '<span class="pill">Pending</span>'}</div>`).join('')}
        </section>
      </div>
      <div class="col">
        <section class="card fade-up" style="--d:1"><div class="card-title">Appointments</div>
          ${upcoming.length ? upcoming.map((a) => { const d = new Date(a.at); return `<div class="appt"><div class="cal"><small>${d.toLocaleString('en-GB', { month: 'short' }).toUpperCase()}</small><b>${d.getDate()}</b></div><div class="t"><b>${d.toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</b><span>${{ in_person: '🏥 At the surgery', phone: '📞 Phone call', video: '🎥 Video call' }[a.mode] || 'Appointment'} · ${a.duration} min${a.by ? ` · ${esc(a.by)}` : ''}</span></div></div>`; }).join('') : '<div class="dim" style="font-size:14px">Nothing booked yet.</div>'}
        </section>
        <section class="card fade-up" style="--d:2"><div class="card-title">My health record</div>
          <div class="hgroup"><small>⚠️ Allergies</small>${real(M.health.allergies).map((x) => `<span class="hchip warn">${esc(x.v)}</span>`).join('') || '<span class="dim" style="font-size:13px">None recorded</span>'}</div>
          <div class="hgroup"><small>🩺 Conditions</small>${real(M.health.conditions).map((x) => `<span class="hchip">${esc(x.v)}</span>`).join('') || '<span class="dim" style="font-size:13px">None recorded</span>'}</div>
          <div class="hgroup" style="margin:0"><small>💊 Medications</small>${real(M.health.medications).map((x) => `<span class="hchip">${esc(x.v)}</span>`).join('') || '<span class="dim" style="font-size:13px">None recorded</span>'}</div>
          <div class="dim" style="font-size:12px;margin-top:10px">From what you told Steve. Something wrong? Mention it in your next request.</div>
        </section>
        <section class="card fade-up" style="--d:3"><div class="card-title">How we contact you</div>
          <div class="contact-row">📞 <input id="c-phone" value="${esc(M.contact.phone)}" placeholder="Phone number" /></div>
          <div class="contact-row">✉️ <input id="c-email" value="${esc(M.contact.email)}" placeholder="Email (optional)" /></div>
          <button class="btn btn-sm" id="c-save" style="margin-top:6px">Save</button>
        </section>
        ${media.length ? `<section class="card fade-up" style="--d:3"><div class="card-title">Photos you've shared</div><div class="gal">${media.slice(0, 9).map((m) => (m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline></video>` : `<img src="${m.url}" alt="">`)).join('')}</div></section>` : ''}
        <section class="card help fade-up" style="--d:4"><div class="card-title">Feeling worse?</div><p>Call <a href="tel:111">NHS 111</a> for urgent advice, any time.</p><p style="margin:0">In an emergency call <a href="tel:999">999</a>.</p></section>
      </div>
    </div>`;
  $('#c-save').onclick = async () => {
    const phone = $('#c-phone').value.trim(), email = $('#c-email').value.trim();
    if (phone.replace(/\D/g, '').length < 10) return toast({ title: 'Please enter a valid phone number', icon: '!' });
    try { await api(`/api/cases/${M.cases[0].id}`, { method: 'PATCH', json: { contact: { phone, email } } }); toast({ title: 'Contact details saved', icon: '✓' }); }
    catch (e) { toast({ title: 'Save failed', body: e.message, kind: 'emergency' }); }
  };
}

function docsHtml() {
  const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const rows = M.cases.flatMap((c) => [
    ...(c.prescriptions || []).map((r) => ({ at: r.at, icon: '💊', t: 'Prescription', s: r.items.map((x) => `${x.drug}: ${x.directions}`).join(' · '), extra: r.pharmacy ? `Collect from ${r.pharmacy}` : 'Ask your pharmacy for it', doc: r.doc })),
    ...(c.referrals || []).map((r) => ({ at: r.at, icon: '📨', t: `Referral to ${r.specialty}`, s: r.urgency, extra: 'The hospital or service will contact you with an appointment.', doc: r.doc })),
    ...(c.fitNotes || []).map((f) => ({ at: f.at, icon: '📄', t: 'Fit note', s: `${f.fit === 'not_fit' ? 'Not fit for work' : 'May be fit for work with changes'}, ${fmt(f.from)} to ${fmt(f.to)}`, extra: 'Download and give it to your employer.', doc: f.doc })),
  ]).sort((a, b) => b.at.localeCompare(a.at));
  const outcomes = M.cases.filter((c) => c.outcome);
  if (!rows.length && !outcomes.length) return '';
  return `<section class="card fade-up" style="--d:2"><div class="card-title">Prescriptions &amp; documents ${rows.length ? `<span class="tag">${rows.length}</span>` : ''}</div>
    ${rows.map((r) => `<div class="past"><time>${fmt(r.at)}</time><div><b>${r.icon} ${esc(r.t)}</b><span>${esc(r.s)}</span><span class="dim">${esc(r.extra)}</span></div><a class="btn btn-sm" href="${esc(r.doc)}" target="_blank" rel="noopener">Open</a></div>`).join('')}
    ${outcomes.map((c) => c.outcome.safetyNet ? `<div class="msg" style="margin-top:10px"><p><b>Your clinician's advice about ${esc(c.complaint || 'your request')}</b></p><p>${esc(c.outcome.safetyNet)}</p><small>${c.outcome.followUp ? `Follow-up in ${esc(c.outcome.followUp)} · ` : ''}${timeAgo(c.outcome.at)}</small></div>` : '').join('')}
  </section>`;
}
