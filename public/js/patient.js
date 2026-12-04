import { extractIntake } from './narrative.js';
import { $, esc, api, patch, events, URGENCY, firstName, sevMeter, toast, chime, avatarSvg, hostOf } from './common.js';

const params = new URLSearchParams(location.search);
const MODE = params.get('mode'); // 'live' (talk to Steve) | 'self' (fill the form by voice or typing) | null
const S = {
  config: null, doctor: null, demo: false,
  patient: null, caseId: null, caseData: null,
  intake: {}, transcript: [], media: [], emergency: null,
  mode: 'idle', submitted: false, ended: false,
  conv: null, muted: false, demoRunner: null,
  seenReplies: new Set(),
};

const FIELDS = [
  ['chief_complaint', 'Main concern', true],
  ['onset', 'Started', true],
  ['duration', 'Duration', false],
  ['site', 'Where', true],
  ['character', 'Feels like', false],
  ['severity', 'Severity', true],
  ['associated_symptoms', 'Other symptoms', true],
  ['aggravating_relieving', 'Better / worse', false],
  ['red_flags', 'Warning signs checked', true],
  ['medical_history', 'Medical history', true],
  ['medications', 'Medications', true],
  ['allergies', 'Allergies', true],
  ['patient_concerns', 'Your main worry', true],
];

// Topics shown as chips that tick off as Steve covers them.
const TOPICS = [
  ['Symptoms', ['chief_complaint']],
  ['When it started', ['onset', 'duration']],
  ['How bad', ['severity']],
  ['Other symptoms', ['associated_symptoms', 'red_flags']],
  ['Medical history', ['medical_history']],
  ['Medicines & allergies', ['medications', 'allergies']],
  ['Your concerns', ['patient_concerns']],
];
const has = (k) => S.intake[k] !== undefined && S.intake[k] !== null && S.intake[k] !== '';

const GREETINGS = {
  en: (n) => `Hi ${n}, I'm Steve. Before your appointment, tell me what's been bothering you.`,
  es: (n) => `Hola ${n}, soy Steve, el enfermero de Nura Health. Te haré unas preguntas rápidas para que un médico lo revise hoy. ¿Qué te pasa?`,
  fr: (n) => `Bonjour ${n}, je suis Steve, l'infirmier de Nura Health. Je vais vous poser quelques questions pour qu'un médecin puisse voir ça aujourd'hui. Qu'est-ce qui ne va pas ?`,
  de: (n) => `Hallo ${n}, ich bin Steve, die Pflegekraft bei Nura Health. Ich stelle Ihnen ein paar kurze Fragen, damit sich heute ein Arzt das ansehen kann. Was beschäftigt Sie?`,
  it: (n) => `Ciao ${n}, sono Steve, l'infermiere di Nura Health. Ti farò qualche domanda veloce così un medico potrà vederti oggi. Cosa ti disturba?`,
  pt: (n) => `Olá ${n}, sou o Steve, o enfermeiro da Nura Health. Vou fazer algumas perguntas rápidas para que um médico possa ver isto hoje. O que se passa?`,
  pl: (n) => `Cześć ${n}, jestem Steve, pielęgniarz w Nura Health. Zadam Ci kilka krótkich pytań, żeby lekarz mógł to dziś zobaczyć. Co Ci dolega?`,
  tr: (n) => `Merhaba ${n}, ben Steve, Nura Health'un hemşiresiyim. Bir doktorun bugün bakabilmesi için birkaç kısa soru soracağım. Sizi ne rahatsız ediyor?`,
  ro: (n) => `Bună ${n}, sunt Steve, asistentul de la Nura Health. Îți voi pune câteva întrebări rapide ca un medic să se uite azi. Ce te supără?`,
  ar: (n) => `مرحباً ${n}، أنا ستيف، الممرض في Nura Health. سأطرح عليك بعض الأسئلة السريعة حتى يتمكن الطبيب من رؤية حالتك اليوم. ما الذي يزعجك؟`,
  hi: (n) => `नमस्ते ${n}, मैं स्टीव हूँ, Nura Health का नर्स। मैं कुछ छोटे सवाल पूछूँगी ताकि आज ही एक डॉक्टर इसे देख सकें। आपको क्या परेशानी है?`,
  zh: (n) => `你好，${n}，我是 Nura Health 的护士 Steve。我会问你几个简单的问题，以便医生今天就能查看。你哪里不舒服？`,
  ru: (n) => `Здравствуйте, ${n}, я Стив, медбрат Nura Health. Я задам несколько коротких вопросов, чтобы врач посмотрел это сегодня. Что вас беспокоит?`,
  uk: (n) => `Вітаю, ${n}, я Стив, медбрат Nura Health. Я поставлю кілька коротких запитань, щоб лікар подивився це сьогодні. Що вас турбує?`,
};

// ============================================================ boot
init();
async function init() {
  try { S.config = await api('/api/config'); } catch { S.config = { languages: { en: 'English' }, doctor: { name: 'your doctor' } }; }
  S.doctor = S.config.doctor;
  // ?demo → scripted demo. ?mode=self → the patient fills the notes themselves (real, no agent needed).
  // ?mode=live without an agent configured → self mode, never a fake scripted call.
  S.demo = params.has('demo') || (!S.config.voiceAgent && !MODE);
  S.self = !S.demo && (MODE === 'self' || (MODE === 'live' && !S.config.voiceAgent));
  if (S.self) {
    $('#start-btn').textContent = 'Start my notes →';
    document.querySelector('.checkin-card .muted').textContent = 'Ten seconds, then you can speak or type your answers.';
    if (MODE === 'live') toast({ title: 'Voice nurse not set up', body: 'Steve needs ELEVENLABS_AGENT_ID, so you can speak or type into the form instead.', icon: 'ℹ', ms: 9000 });
  }
  $('#app-name').textContent = S.config.appName || 'Nura Health';
  if (S.demo) $('#demo-pill').classList.remove('hidden');
  $('#f-lang').innerHTML = Object.entries(S.config.languages).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  $('#f-loc').value = S.config.defaultLocation || '';
  const saved = JSON.parse(localStorage.getItem('fl_patient') || 'null');
  if (saved) { for (const k of ['name', 'age', 'sex', 'language', 'location']) if (saved[k]) $(`#checkin-form [name=${k}]`).value = saved[k]; }
  else if (S.demo) { $('#f-name').value = 'Sarah Ahmed'; $('#f-age').value = 29; }
  $('#checkin-form').addEventListener('submit', (e) => { e.preventDefault(); start(); });
  $('#ava-face').innerHTML = S.config.nursePhoto ? `<img src="${S.config.nursePhoto}" alt="Steve">` : '<div class="mono"><span>S</span></div>';
  // Logo goes home; don't silently drop a consultation that hasn't been sent yet.
  document.querySelector('a.brand')?.addEventListener('click', (e) => {
    if (S.caseId && !S.submitted && !S.ended && !confirm("Leave this page? Your notes haven't been sent to your doctor yet.")) e.preventDefault();
  });
  $('#mute-btn').onclick = toggleMute;
  $('#end-btn').onclick = endConsultation;
  $('#form-btn').onclick = switchToForm;
  $('#switch-form').onclick = switchToForm;
  $('#photo-btn').onclick = () => openCamera({ body_part: 'affected area', instructions: 'Hold it in good light, about 20 cm from the camera.', capture_type: 'photo' }, true);
  $('#skip-btn').onclick = () => S.demoRunner?.skip();
  document.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' && S.demoRunner) S.demoRunner.skip(); });
  const slots = apptSlots();
  $('#f-appt').innerHTML = slots.map((t) => `<option>${t}</option>`).join('');
  $('#appt-note').textContent = `With ${S.doctor?.name || 'your GP'} · ${S.doctor?.title?.split('·').pop()?.trim() || 'Nura Health Clinic'}`;
  $('#tx-toggle').onclick = () => { const t = $('#transcript'); t.classList.toggle('hidden'); $('#tx-toggle').textContent = t.classList.contains('hidden') ? 'Show full conversation' : 'Hide conversation'; t.scrollTop = t.scrollHeight; };
  renderFields([]);
  drawOrb();
  events({ case: onCaseEvent, reset: () => location.reload() });
  // Arriving from the sign-in portal (/?go=1): details are already saved, start straight away.
  if (params.has('go') && saved?.name && saved?.age) start();
}

function apptSlots() {
  const d = new Date(); d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60); d.setMinutes(d.getMinutes() + 30);
  const out = [];
  for (let k = 0; k < 4; k++) { out.push(`Today, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}`); d.setMinutes(d.getMinutes() + 30); }
  out.push('Tomorrow, 09:10');
  return out;
}

// ============================================================ start
async function start() {
  const fd = new FormData($('#checkin-form'));
  S.patient = Object.fromEntries(fd.entries());
  if (!S.patient.location) S.patient.location = S.config.defaultLocation;
  localStorage.setItem('fl_patient', JSON.stringify(S.patient));
  $('#start-btn').disabled = true;
  try {
    const c = await api('/api/cases', { json: { patient: S.patient, demo: S.demo } });
    S.caseId = c.id; S.caseData = c;
  } catch (e) { toast({ title: 'Could not reach the server', body: e.message, kind: 'emergency', icon: '!' }); $('#start-btn').disabled = false; return; }
  $('#checkin').classList.add('hidden');
  $('#consult').classList.remove('hidden');
  $('#case-pill').classList.remove('hidden');
  $('#case-pill').innerHTML = `<span class="dot"></span>Case <span class="mono">${S.caseId}</span>`;
  $('#ava-lang').textContent = S.config.languages[S.patient.language] || 'English';
  $('#notes-title').textContent = `Notes for ${S.doctor?.name || 'your doctor'}`;
  $('#cap-you').dataset.name = firstName(S.patient.name);
  const t0 = Date.now();
  setInterval(() => { if (S.submitted || S.ended) return; const s = Math.floor((Date.now() - t0) / 1000); $('#timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  renderMedia();
  if (S.demo) runDemo(); else if (S.self) startSelf(); else startLive();
}

// ============================================================ live ElevenLabs agent
async function startLive() {
  setMode('connecting', 'Connecting to Steve…');
  const lang = S.patient.language || 'en';
  const name = firstName(S.patient.name);
  let firstMessage = (GREETINGS[lang] || GREETINGS.en)(name);
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    setMode('idle', 'Microphone blocked');
    toast({ title: 'Microphone needed', body: 'Allow microphone access to talk to Steve. You can type your answers instead.', kind: 'emergency', icon: '🎙️' });
    return startSelf();
  }
  if (S.config.nurseIntroVideo && lang === 'en') {
    await playIntro();
    firstMessage = `So, ${name}, what's been bothering you?`;
  }
  let Conversation;
  try { ({ Conversation } = await import('/vendor/elevenlabs-client.js')); }
  catch (e) { toast({ title: 'Voice SDK failed to load', body: e.message, kind: 'emergency' }); return startSelf(); }

  const callbacks = {
    clientTools,
    onConnect: ({ conversationId } = {}) => {
      $('#live-pill').classList.remove('hidden');
      if (conversationId) api(`/api/cases/${S.caseId}`, { method: 'PATCH', json: { conversationId } }).catch(() => {});
      setTimeout(() => S.conv?.sendContextualUpdate?.(`Patient details from the check-in form: name ${S.patient.name}, age ${S.patient.age}, sex ${S.patient.sex}, preferred language ${S.config.languages[lang]}, location ${S.patient.location}, appointment ${S.patient.appointment || 'today'} with ${S.doctor?.name || 'their GP'}. This conversation happens BEFORE that appointment so the doctor arrives prepared. Case reference ${S.caseId}.`), 300);
    },
    onDisconnect: (d = {}) => {
      $('#live-pill').classList.add('hidden'); setMode('ended', 'Call ended'); S.conv = null;
      api(`/api/cases/${S.caseId}`, { method: 'PATCH', json: { callEnded: d.reason === 'error' ? 'error' : true } }).catch(() => {});
      console.warn('ElevenLabs disconnected:', d);
      if (d.reason && d.reason !== 'user') {
        const why = [d.message, d.closeReason, d.context?.reason, d.closeCode && `code ${d.closeCode}`].filter(Boolean).join(' · ') || d.reason;
        addMessage('tool', `Call ended by ${d.reason === 'agent' ? 'Steve' : 'an error'}: ${why}`);
        if (d.reason === 'error') toast({ title: 'Voice call dropped', body: why, kind: 'emergency', icon: '!', ms: 15000 });
      }
      if (S.submitted) showResult();
      else if (S.self) { /* switched to the written form */ }
      else if (!S.ended && !hasInput()) endNoInput('The call ended before anything was recorded. You can start again or use the written form.');
      else if (!S.ended && S.intake.chief_complaint) {
        // Call dropped before Steve submitted: send what we have so the doctor isn't left waiting.
        S.ended = true;
        submitCase({}, 'patient').then(() => showResult());
      }
    },
    onMessage: ({ message, role, source, event_id }) => addMessage(role === 'agent' || source === 'ai' ? 'agent' : 'user', message, event_id),
    onModeChange: ({ mode }) => setMode(mode === 'speaking' ? 'speaking' : 'listening'),
    onError: (msg, ctx) => { console.error('ElevenLabs:', msg, ctx); addMessage('tool', `⚠ ${String(msg).slice(0, 160)}`); },
  };
  const session = async () => {
    const s = await api('/api/eleven/session');
    return s.signedUrl ? { signedUrl: s.signedUrl, connectionType: 'websocket' } : { agentId: s.agentId };
  };
  try {
    S.conv = await Conversation.startSession({ ...(await session()), ...callbacks, overrides: { agent: { firstMessage, language: lang } } });
  } catch (e) {
    console.warn('Start with overrides failed, retrying without:', e);
    try { S.conv = await Conversation.startSession({ ...(await session()), ...callbacks }); }
    catch (e2) {
      toast({ title: "Couldn't connect to Steve", body: String(e2.message || e2) + ' · Switched to filling the form yourself.', kind: 'emergency', icon: '!', ms: 12000 });
      return startSelf();
    }
  }
  setMode('listening');
  orbSource = () => ({ out: S.conv?.getOutputVolume?.() || 0, inp: S.conv?.getInputVolume?.() || 0 });
}

function playIntro() {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.className = 'ava-video'; v.src = S.config.nurseIntroVideo; v.playsInline = true; v.autoplay = true;
    $('#ava-stage').appendChild(v);
    setMode('speaking', 'Steve is introducing himself');
    const done = () => { v.remove(); resolve(); };
    v.onended = done; v.onerror = done;
    v.play().catch(done);
  });
}

const clientTools = {
  update_case_file: async (p) => { applyIntake(p); return 'Case file updated.'; },
  request_visual_evidence: async (p) => openCamera(p),
  flag_emergency: async ({ reason }) => { showEmergency(reason); return 'Emergency banner shown and doctor alerted. Tell the patient clearly to call 999 now.'; },
  submit_case: async (p) => submitCase(p),
};

// ============================================================ case file
function applyIntake(p = {}) {
  const changed = [];
  for (const [k] of FIELDS) {
    const v = p[k];
    if (v === undefined || v === null || v === '') continue;
    const val = k === 'severity' ? Number(v) : String(v);
    if (S.intake[k] !== val) { S.intake[k] = val; changed.push(k); }
  }
  if (p.summary) S.intake.summary = p.summary;
  if (changed.length) {
    renderFields(changed);
    addMessage('tool', `✎ Case file: ${changed.map((k) => FIELDS.find((f) => f[0] === k)[1].toLowerCase()).join(', ')}`);
    sync();
  }
}

function renderFields(changed = []) {
  // topic chips
  const topicHtml = TOPICS.map(([label, keys]) => {
    const done = keys.some(has);
    const just = done && keys.some((k) => changed.includes(k));
    return `<span class="topic ${done ? 'done' : ''} ${just ? 'just' : ''}">${label}</span>`;
  }).join('');
  $('#topics').innerHTML = topicHtml;
  const covered = TOPICS.filter(([, keys]) => keys.some(has)).length;
  $('#ring-fg').style.strokeDashoffset = String(125.66 * (1 - covered / TOPICS.length));
  const sp = $('#stage-prog'); if (sp) sp.style.width = `${Math.round((covered / TOPICS.length) * 100)}%`;
  $('#file-sub').textContent = S.submitted ? 'Sent to your doctor ✓' : covered ? `${covered} of ${TOPICS.length} topics covered` : (S.self ? 'Updates as you fill in the form' : 'Steve writes these as you talk');

  // notes: only filled fields, each animates in once, then just updates
  const list = $('#notes');
  const filled = FIELDS.filter(([k]) => has(k));
  if (!filled.length) {
    if (!list.querySelector('.notes-empty')) list.innerHTML = '<div class="notes-empty"><div><div class="dots"><span></span><span></span><span></span></div><p style="margin:12px 0 0">' + (S.self ? 'Your notes will appear here<br/>as you answer.' : 'Steve\'s notes will appear here<br/>as you talk.') + '</p></div></div>';
    return;
  }
  list.querySelector('.notes-empty')?.remove();
  for (const [k, label] of filled) {
    const v = S.intake[k];
    const val = k === 'severity' ? sevMeter(v)
      : k === 'associated_symptoms' ? String(v).split(/,|;/).map((x) => x.trim()).filter(Boolean).map((x) => `<span class="chip">${esc(x)}</span>`).join('')
      : esc(v);
    const warn = (k === 'red_flags' && !/^(no|none|denies)/i.test(String(v).trim())) || (k === 'allergies' && !/^(none|no known|nkda)/i.test(String(v).trim()));
    let el = list.querySelector(`[data-k="${k}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = 'note'; el.dataset.k = k;
      // keep FIELDS order
      const idx = FIELDS.findIndex((f) => f[0] === k);
      const after = [...list.children].find((c) => FIELDS.findIndex((f) => f[0] === c.dataset.k) > idx);
      list.insertBefore(el, after || null);
    } else if (changed.includes(k)) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    el.classList.toggle('warn', warn);
    el.innerHTML = `<small>${label}</small><div>${val}</div>`;
  }
  if (changed.length) list.querySelector(`[data-k="${changed[changed.length - 1]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderMedia() {
  const el = $('#media-strip');
  el.classList.toggle('hidden', !S.media.length);
  patch(el, S.media.map((m) => `<div class="thumb" title="${esc(m.bodyPart)}">${m.kind === 'video' ? `<video src="${m.url}" muted loop autoplay playsinline></video>` : `<img src="${m.url}" alt="">`}</div>`).join('') + `<span class="muted" style="font-size:13px">${S.media.length} photo${S.media.length > 1 ? 's' : ''} for your doctor</span>`);
}

let syncTimer = null, pendingEmergency = null;
function sync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (!S.caseId || S.submitted) return;
    const body = { intake: S.intake, transcript: S.transcript };
    if (pendingEmergency) { body.emergencyFlag = { reason: pendingEmergency }; pendingEmergency = null; }
    api(`/api/cases/${S.caseId}`, { method: 'PATCH', json: body }).catch(() => {});
  }, 500);
}

function showEmergency(reason) {
  S.emergency = reason;
  pendingEmergency = reason;
  const el = $('#emergency');
  el.innerHTML = `<b>Please don't wait for your appointment. Call 999 now.</b>${esc(reason)}. If you can, go to your nearest A&E. <a href="tel:999">Call 999</a>`;
  el.classList.remove('hidden');
  const se = $('#self-emergency'); se.innerHTML = el.innerHTML; se.classList.remove('hidden');
  chime('alert');
  sync();
}

async function submitCase(p, by) {
  applyIntake(p);
  if (S.submitted) return `Case ${S.caseId} was already sent.`;
  S.submitted = true;
  clearTimeout(syncTimer);
  if (!S.intake.summary) S.intake.summary = composeSummary(S.intake);
  if (S.narrative && !S.intake.summary.includes('In their own words')) S.intake.summary += `\n\nIn their own words: “${S.narrative.slice(0, 1500)}”`;
  try {
    S.caseData = await api(`/api/cases/${S.caseId}/submit`, { json: { intake: S.intake, transcript: S.transcript, by, ...(S.self ? { source: 'self' } : {}) } });
  } catch (e) { S.submitted = false; return `The case could not be sent (${e.message}). Ask the patient to try again.`; }
  renderFields([]);
  addMessage('tool', `✓ Case ${S.caseId} sent to ${S.doctor?.name || 'the doctor'}`);
  chime('success');
  // Let Steve say goodbye, then move to the results screen.
  setTimeout(() => { if (!S.ended) { S.conv?.endSession?.(); showResult(); } }, S.demo ? 6000 : 9000);
  return `Notes sent to ${S.doctor?.name || 'the doctor'} for the patient's appointment (${S.patient?.appointment || 'today'}). Say ONE short goodbye sentence: their doctor has everything now, and call 111 if it gets worse.`;
}

// ============================================================ transcript
function addMessage(role, text, eventId) {
  if (!text) return;
  const last = S.transcript[S.transcript.length - 1];
  const isUpdate = role !== 'tool' && eventId !== undefined && last && last.role === role && last.eventId === eventId;
  if (isUpdate) last.text = text;
  else S.transcript.push({ role, text, eventId, t: Date.now() });
  // big live captions
  if (role === 'agent') {
    const c = $('#cap-ava'); c.textContent = text;
    if (!isUpdate) { c.classList.remove('cap-anim'); void c.offsetWidth; c.classList.add('cap-anim'); $('#cap-you').textContent = ''; }
  } else if (role === 'user') {
    const c = $('#cap-you'); c.textContent = text;
    if (!isUpdate) { c.classList.remove('cap-anim'); void c.offsetWidth; c.classList.add('cap-anim'); }
  }
  // full transcript (hidden by default)
  const el = $('#transcript');
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  el.innerHTML = S.transcript.map((m) => m.role === 'tool'
    ? `<div class="msg tool">${esc(m.text)}</div>`
    : `<div class="msg ${m.role}"><small>${m.role === 'agent' ? 'Steve' : esc(firstName(S.patient?.name))}</small>${esc(m.text)}</div>`).join('');
  if (nearBottom) el.scrollTop = el.scrollHeight;
  if (role !== 'tool') sync();
}

function setMode(mode, label) {
  S.mode = mode;
  const st = $('#ava-status');
  st.className = `status ${mode}`;
  st.querySelector('span').textContent = label || { speaking: 'Steve is speaking', listening: 'Listening… go ahead', connecting: 'Connecting…', ended: 'Call ended', idle: 'Ready' }[mode] || mode;
}

// Patient would rather type than talk: stop the voice call and open the written form, keeping anything Steve has already noted.
function switchToForm() {
  if (S.self) return;
  S.demoRunner?.stop();
  try { S.conv?.endSession(); } catch {}
  S.conv = null; S.muted = false; S.ended = false;
  $('#live-pill').classList.add('hidden');
  $('#mute-btn').classList.remove('on');
  setMode('idle', 'Switched to the form');
  orbSource = () => ({ out: 0, inp: 0 });
  startSelf();
  toast({ title: 'Switched to the written form', body: S.intake.chief_complaint ? 'What Steve already noted is filled in. Check it and carry on.' : 'Type your answers, or tap the mic on any box.', icon: '⌨️' });
}

function toggleMute() {
  S.muted = !S.muted;
  S.conv?.setMicMuted?.(S.muted);
  $('#mute-btn').classList.toggle('on', S.muted);
  $('#mute-btn .c').textContent = S.muted ? '🔇' : '🎙️';
  $('#mute-btn .l').textContent = S.muted ? 'Unmute' : 'Mute';
}

// Nothing was said or recorded: stay on the page (the Home button in the top bar leads back to the homepage).
const hasInput = () => !!(S.intake.chief_complaint || S.transcript.some((m) => m.role === 'user'));
function endNoInput(msg = 'Nothing was recorded, so no case was sent.') {
  S.ended = true;
  S.demoRunner?.stop();
  try { S.conv?.endSession?.(); } catch {}
  setMode('ended', 'Call ended');
  toast({ title: 'Consultation ended', body: msg, icon: 'ℹ', ms: 4000 });
}

function endConsultation() {
  S.ended = true;
  S.demoRunner?.stop();
  try { S.conv?.endSession(); } catch {}
  if (S.submitted) showResult();
  else if (S.intake.chief_complaint) submitCase({}, 'patient').then(() => showResult()); // send what Steve has so far
  else endNoInput('Nothing was recorded, so no case was sent.');
}

function composeSummary(i) {
  const parts = [
    i.chief_complaint && `Presents with ${i.chief_complaint}`,
    i.onset && `onset ${i.onset}`,
    i.duration && `duration ${i.duration}`,
    i.character && `${i.character}`,
    i.severity !== undefined && `severity ${i.severity}/10`,
    i.associated_symptoms && `associated: ${i.associated_symptoms}`,
    i.aggravating_relieving && `${i.aggravating_relieving}`,
    i.red_flags && `red flags: ${i.red_flags}`,
  ].filter(Boolean);
  return parts.length ? parts.join('; ') + (S.self ? '. (Written by the patient using the self-service form.)' : '. (Auto-summary: intake ended before Steve summarised.)') : '';
}

// ============================================================ camera
let camStream = null;
function openCamera(p = {}, manual = false) {
  return new Promise(async (resolve) => {
    const modal = $('#camera');
    const part = p.body_part || 'affected area';
    const wantVideo = p.capture_type === 'video';
    $('#cam-title').textContent = manual ? 'Add a photo for your doctor' : `Steve asked to see your ${part}`;
    $('#cam-instr').textContent = p.instructions || 'Hold it in good light, about 20 cm from the camera.';
    modal.classList.remove('hidden');
    addMessage('tool', `📷 Camera opened: ${part}`);
    const view = $('#cam-view');
    const video = $('#cam-video');
    let blob = null, kind = wantVideo ? 'video' : 'photo';

    const finish = (msg) => {
      camStream?.getTracks().forEach((t) => t.stop()); camStream = null;
      modal.classList.add('hidden');
      view.querySelectorAll('.pv').forEach((n) => n.remove());
      video.classList.remove('hidden');
      resolve(msg);
    };
    const actions = (html) => { $('#cam-actions').innerHTML = html; };
    const liveActions = () => {
      actions(`<button class="btn" data-a="photo">📸 Take photo</button><button class="btn" data-a="video">⏺ Record 5 s</button><button class="btn btn-ghost" data-a="skip">Skip</button>`);
    };
    const showPreview = (url) => {
      video.classList.add('hidden');
      view.querySelectorAll('.pv').forEach((n) => n.remove());
      const pv = kind === 'video' ? Object.assign(document.createElement('video'), { src: url, autoplay: true, loop: true, muted: true, playsInline: true }) : Object.assign(document.createElement('img'), { src: url });
      pv.className = 'pv'; view.prepend(pv);
      actions(`<button class="btn" data-a="retake">↺ Retake</button><button class="btn btn-primary" data-a="send">Send to doctor →</button>`);
    };

    $('#cam-actions').onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'skip') return finish('The patient chose not to share an image. Continue the history.');
      if (a === 'retake') { blob = null; view.querySelectorAll('.pv').forEach((n) => n.remove()); video.classList.remove('hidden'); return liveActions(); }
      if (a === 'sample') { kind = 'photo'; blob = await sampleImage(); return showPreview(URL.createObjectURL(blob)); }
      if (a === 'photo') {
        kind = 'photo';
        const c = document.createElement('canvas');
        c.width = video.videoWidth || 1280; c.height = video.videoHeight || 960;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
        flashScreen();
        return showPreview(URL.createObjectURL(blob));
      }
      if (a === 'video') {
        kind = 'video';
        const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
        const rec = new MediaRecorder(camStream, mime ? { mimeType: mime } : undefined);
        const chunks = []; rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
        const count = $('#cam-count'); count.classList.remove('hidden');
        actions('<button class="btn" disabled>Recording…</button>');
        rec.start();
        for (let s = 5; s > 0; s--) { count.textContent = `● REC ${s}s`; await new Promise((r) => setTimeout(r, 1000)); }
        rec.stop(); await new Promise((r) => (rec.onstop = r));
        count.classList.add('hidden');
        blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
        return showPreview(URL.createObjectURL(blob));
      }
      if (a === 'send' && blob) {
        actions('<button class="btn btn-primary" disabled><span class="spinner"></span> Sending…</button>');
        const ext = kind === 'video' ? (blob.type.includes('mp4') ? 'mp4' : 'webm') : 'jpg';
        try {
          const m = await fetch(`/api/cases/${S.caseId}/media?kind=${kind}&ext=${ext}&part=${encodeURIComponent(part)}`, { method: 'POST', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob }).then((r) => r.json());
          S.media.push(m); renderMedia();
          addMessage('tool', `✓ ${kind === 'video' ? 'Video' : 'Photo'} of ${part} attached for the doctor`);
          finish(`The patient sent a ${kind} of their ${part}; it is attached to the case for the doctor to review. Thank them briefly and continue the history. Do not describe the image.`);
        } catch (err) { toast({ title: 'Upload failed', body: err.message, kind: 'emergency' }); liveActions(); }
      }
    };

    try {
      const mobile = matchMedia('(max-width: 900px)').matches;
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mobile ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      video.srcObject = camStream;
      liveActions();
    } catch {
      video.classList.add('hidden');
      actions(`<button class="btn" data-a="sample">Use sample photo (demo)</button><button class="btn btn-ghost" data-a="skip">Skip</button>`);
      toast({ title: 'Camera unavailable', body: 'Allow camera access, or use the sample photo for the demo.', icon: '📷' });
    }
  });
}

function flashScreen() {
  const f = document.createElement('div');
  f.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:99;opacity:.8;transition:opacity .4s;pointer-events:none';
  document.body.appendChild(f); requestAnimationFrame(() => (f.style.opacity = '0')); setTimeout(() => f.remove(), 450);
}

// A generated stand-in image for demos without a camera (clearly not a real photo).
async function sampleImage() {
  const c = document.createElement('canvas'); c.width = 960; c.height = 720;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 960, 720); grd.addColorStop(0, '#e2b49a'); grd.addColorStop(1, '#c99478');
  g.fillStyle = grd; g.fillRect(0, 0, 960, 720);
  g.filter = 'blur(14px)';
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(${200 + Math.random() * 40},${60 + Math.random() * 40},${60 + Math.random() * 30},${0.25 + Math.random() * 0.35})`;
    g.beginPath(); g.arc(300 + Math.random() * 380, 220 + Math.random() * 300, 10 + Math.random() * 40, 0, Math.PI * 2); g.fill();
  }
  g.filter = 'none'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 670, 960, 50);
  g.fillStyle = '#fff'; g.font = '600 22px Manrope, sans-serif'; g.fillText('Sample image · demo mode', 20, 703);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
}

// ============================================================ results screen
function showResult() {
  if (!$('#result').classList.contains('hidden')) return;
  if (S.demo) api(`/api/cases/${S.caseId}`, { method: 'PATCH', json: { callEnded: true } }).catch(() => {});
  S.ended = true;
  S.demoRunner?.stop();
  $('#consult').classList.add('hidden');
  $('#result').classList.remove('hidden');
  renderResult();
  if (!S.contact?.phone) setTimeout(() => askContact(), 600);
}

function onCaseEvent(c) {
  if (c.id !== S.caseId) return;
  S.caseData = c;
  for (const r of c.replies || []) {
    if (r.status === 'ready' && !S.seenReplies.has(r.id)) {
      S.seenReplies.add(r.id);
      chime('success');
      toast({ title: `${S.doctor?.name || 'Your doctor'} sent you a video`, body: 'Tap to watch', icon: '🎬', ms: 9000 });
      if (S.submitted) showResult();
    }
  }
  if (!$('#result').classList.contains('hidden')) renderResult();
}

document.addEventListener('click', (e) => { if (e.target.closest('[data-edit-contact]')) { e.preventDefault(); askContact(true); } });
function renderResult() {
  const c = S.caseData || {};
  const t = c.triage || {};
  const u = t.status === 'done' ? t.urgency : null;
  const reply = (c.replies || [])[(c.replies || []).length - 1];
  const doc = S.doctor || {};
  const docShort = (doc.name || 'your doctor').replace(/^Dr\.?\s*/i, 'Dr ').split(' ').slice(0, 1).concat((doc.name || '').split(' ').slice(-1)).join(' ');
  const appt = S.patient?.appointment ? S.patient.appointment.replace(/^Today, /, 'today at ').replace(/^Tomorrow, /, 'tomorrow at ') : 'your appointment';
  const face = doc.photoUrl ? `<img src="${doc.photoUrl}" alt="">` : avatarSvg(doc.name, 200);

  const steps = [
    { done: true, title: 'Notes sent', sub: 'Just now' },
    { done: t.status === 'done', active: t.status === 'pending', title: 'Checked', sub: t.status === 'done' ? `${t.citations?.length || 0} NHS sources` : 'Against NHS guidance' },
    { done: reply?.status === 'ready' || c.status === 'in_review', active: t.status === 'done', title: 'Doctor read it', sub: docShort },
    { done: reply?.status === 'ready', active: reply?.status === 'processing', title: 'Message', sub: reply?.status === 'ready' ? 'Ready to watch' : 'If needed' },
  ];
  const doneCount = steps.filter((x) => x.done).length;

  let priority = '';
  if (u === 'emergency' || S.emergency) priority = `<div class="priority fade-up" style="--c:var(--emergency)"><b>Please don't wait for your appointment</b>Call 999 or go to A&E now. <a href="tel:999">Call 999</a></div>`;
  else if (u === 'urgent') priority = `<div class="priority fade-up" style="--c:var(--urgent)"><b>Your doctor has been alerted</b>What you described may need attention sooner than ${esc(appt)}. Keep your phone close.</div>`;

  let body;
  if (!reply) {
    body = `<div class="waiting"><div class="dots"><span></span><span></span><span></span></div><h3 style="margin-top:16px">${esc(doc.name)} has your notes</h3><p class="muted" style="max-width:440px;margin:6px 0 0">If they want to tell you anything before your appointment, a video message will appear right here.</p></div>`;
  } else if (reply.status === 'processing') {
    body = `<div class="waiting"><div class="speaking-photo" style="width:110px">${face}</div><h3 style="margin-top:16px">${esc(docShort)} is recording a message for you…</h3><div class="rsteps">${reply.steps.map((st) => `<div class="rstep ${st.status === 'done' ? 'done' : ''}"><span class="s">${st.status === 'done' ? '✓' : st.status === 'running' ? '<span class="spinner"></span>' : st.status === 'error' ? '✕' : '·'}</span>${esc(st.label.split(' · ')[0])}</div>`).join('')}</div></div>`;
  } else if (reply.status === 'error') {
    body = `<div class="caption">${esc(reply.text)}</div>`;
  } else {
    const src = reply.dubbedVideoUrl || reply.videoUrl;
    if (src) {
      const toggle = reply.dubbedVideoUrl ? `<div class="lang-toggle"><button class="btn btn-sm" data-src="${reply.dubbedVideoUrl}">${esc(S.config.languages[reply.language] || reply.language)}</button><button class="btn btn-sm btn-ghost" data-src="${reply.videoUrl}">Original (English)</button></div>` : '';
      body = `${toggle}<video class="reply-video" id="reply-video" src="${src}" controls autoplay playsinline></video><div class="caption"><span class="dim" style="font-size:11.5px;font-weight:800;letter-spacing:.06em">TRANSCRIPT</span><br/>${esc(reply.text)}</div>`;
    } else if (reply.audioUrl) {
      body = `<div class="speaking-photo">${face}</div><audio src="${reply.audioUrl}" controls autoplay style="width:100%;margin-top:18px"></audio><div class="caption">${esc(reply.text)}</div>`;
    } else {
      body = `<div class="speaking-photo">${face}</div><div style="text-align:center;margin-top:16px"><button class="btn" id="play-fallback">▶ Play message</button></div><div class="caption">${esc(reply.text)}</div>`;
    }
  }

  const i = c.intake || S.intake;
  const near = c.nearby || {};
  const showNear = near.status === 'done' && near.results?.length && (u === 'emergency' || u === 'urgent' || u === 'self_care');
  const nearTitle = { 'A&E emergency department': 'Nearest A&E', 'NHS urgent treatment centre or walk-in centre': 'Nearest urgent care', pharmacy: 'Pharmacies nearby', 'GP surgery': 'Nearby' }[near.query] || 'Nearby';

  const html = `
    <div class="done-hero fade-up">
      <svg class="check" viewBox="0 0 72 72"><circle cx="36" cy="36" r="36"/><path d="M22 37 l10 10 l19 -21"/></svg>
      <h1>You're all set, ${esc(firstName(S.patient?.name))}.</h1>
      <p>Your notes have been sent to ${esc(doc.name)} for your appointment ${esc(appt)}.</p>
      ${S.contact?.phone ? `<div class="sent-note"><span style="font-size:20px">📞</span><span><b>${esc(docShort)} will contact you on ${esc(S.contact.phone)}</b>${S.contact.email ? ` or ${esc(S.contact.email)}` : ''} if they need anything before then.</span><a href="#" data-edit-contact>Change</a></div>`
        : `<div class="sent-note"><span style="font-size:20px">📞</span><span><b>Add your phone number</b> so ${esc(docShort)} can contact you.</span><a href="#" data-edit-contact>Add number</a></div>`}
      <div style="margin-top:12px"><a class="btn btn-sm" href="/me">📋 Track this in my dashboard →</a></div>
      ${c.booked && c.booked.status !== 'cancelled' ? `<div class="sent-note booked-note"><span style="font-size:20px">📅</span><span><b>${esc(docShort)} booked you ${c.booked.mode === 'phone' ? 'a phone call' : c.booked.mode === 'video' ? 'a video call' : 'an appointment'}:</b> ${esc(new Date(c.booked.at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} · ${c.booked.duration} min${c.booked.status === 'completed' ? ' · done' : ''}</span></div>` : ''}
    </div>
    ${uploadCardHtml(c, docShort)}
    <div class="card stepper fade-up" style="--d:1"><div class="bar" style="width:${Math.max(0, (doneCount - 1) / 3) * 75}%"></div>
      ${steps.map((st, k) => `<div class="st ${st.done ? 'done' : ''} ${st.active && !st.done ? 'active' : ''}"><div class="b">${st.done ? '✓' : st.active ? '<span class="spinner"></span>' : k + 1}</div><b>${st.title}</b><span>${esc(st.sub)}</span></div>`).join('')}
    </div>
    ${priority}
    <section class="card fade-up" style="--d:2" id="msg-card">
      <div class="doc-head"><div class="doc-ava">${face}</div><div><b>${esc(doc.name)}</b><span>${reply?.status === 'ready' ? 'Sent you a message' : esc(doc.title || '')}</span></div><div class="spacer"></div>${reply?.status === 'ready' ? '<span class="pill ok"><span class="dot"></span>New</span>' : ''}</div>
      ${body}
    </section>
    <div class="grid2 fade-up" style="--d:3">
      <div class="card">
        <div class="card-title">What you told Steve</div>
        <h3 style="font-size:17px;margin-bottom:10px">${esc(i.chief_complaint || 'Your symptoms')}</h3>
        <dl class="kv" style="grid-template-columns:90px 1fr">
          ${i.onset ? `<dt>Started</dt><dd>${esc(i.onset)}</dd>` : ''}
          ${i.severity !== undefined ? `<dt>How bad</dt><dd>${sevMeter(i.severity)}</dd>` : ''}
          ${i.allergies ? `<dt>Allergies</dt><dd>${esc(i.allergies)}</dd>` : ''}
        </dl>
        ${(c.media || S.media).length ? `<div class="media-strip">${(c.media || S.media).map((m) => `<div class="thumb">${m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline></video>` : `<img src="${m.url}">`}</div>`).join('')}</div>` : ''}
      </div>
      ${showNear ? `<div class="card"><div class="card-title">${nearTitle}</div>${near.results.map((p) => `<div class="place"><b>${esc(p.name)}</b><span class="d">${p.distanceKm !== undefined ? `${p.distanceKm} km` : ''}</span><small>${p.openNow ? '<span style="color:var(--self_care);font-weight:700">Open now</span> · ' : ''}<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.address || ''}`)}">Directions</a></small></div>`).join('')}</div>`
        : `<div class="card"><div class="card-title">Before your appointment</div><p style="margin:0 0 10px">Feel worse? Call <b>NHS 111</b> for advice, or <b>999</b> in an emergency.</p><p class="muted" style="margin:0;font-size:14px">You can close this page. We'll keep your notes ready for ${esc(docShort)}.</p></div>`}
    </div>`;
  const el = $('#result');
  // first render animates; later updates only swap the parts that change
  if (!el._built) { el.innerHTML = html; el._built = true; el._html = html; }
  else if (el._html !== html) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    tmp.querySelectorAll('.fade-up').forEach((n) => n.classList.remove('fade-up'));
    const oldCard = el.querySelector('#msg-card'), newCard = tmp.querySelector('#msg-card');
    const keepVideo = oldCard && newCard && oldCard.innerHTML === newCard.innerHTML;
    if (keepVideo) newCard.replaceWith(oldCard);
    el.replaceChildren(...tmp.childNodes); el._html = html;
  }
  bindUploadCard();
  el.querySelectorAll('[data-src]').forEach((b) => (b.onclick = () => { const v = $('#reply-video'); v.src = b.dataset.src; v.play(); }));
  const pf = $('#play-fallback');
  if (pf) { pf.onclick = () => speak(reply.text, { lang: 'en-GB' }); if (!(S.spoken ||= new Set()).has(reply.id)) { S.spoken.add(reply.id); setTimeout(() => speak(reply.text, { lang: 'en-GB' }), 700); } }
}


// ============================================================ photo / video upload on the "all set" screen
function uploadCardHtml(c, docShort) {
  const media = c.media?.length ? c.media : S.media;
  return `<section class="card upl fade-up" style="--d:1" id="upl-card">
    <div class="upl-head"><div><b>Add a photo or video for ${esc(docShort)}</b><span>Optional. A rash, a swelling, a wound or anything easier to show than describe.</span></div>${media.length ? `<span class="pill ok"><span class="dot"></span>${media.length} sent</span>` : ''}</div>
    <label class="dropzone ${S.upl ? 'busy' : ''}" id="upl-drop">
      <input type="file" id="upl-file" accept="image/*,video/*" multiple hidden ${S.upl ? 'disabled' : ''}/>
      ${S.upl ? `<span class="spinner"></span><b>${esc(S.upl)}</b>` : `<span class="dz-ic">⬆</span><b>Choose a photo or video</b><span>or drag it here · JPG, PNG, MP4, MOV up to 50 MB</span>`}
    </label>
    <div class="upl-row">
      <input id="upl-part" placeholder="Which part of the body? e.g. left forearm" value="${esc(S.uplPart || '')}" />
      <button class="btn" id="upl-cam" ${S.upl ? 'disabled' : ''}>📷 Use camera</button>
    </div>
    ${media.length ? `<div class="upl-thumbs">${media.map((m) => `<div class="thumb" title="${esc(m.bodyPart || '')}">${m.kind === 'video' ? `<video src="${m.url}" muted autoplay loop playsinline></video>` : `<img src="${m.url}" alt="">`}<span class="ok-tick">✓</span></div>`).join('')}</div>` : ''}
  </section>`;
}
function bindUploadCard() {
  const file = $('#upl-file'), drop = $('#upl-drop'), part = $('#upl-part'), cam = $('#upl-cam');
  if (!file) return;
  file.onchange = () => { if (file.files.length) uploadFiles([...file.files]); file.value = ''; };
  part.oninput = () => (S.uplPart = part.value);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (!S.upl && e.dataTransfer.files.length) uploadFiles([...e.dataTransfer.files]); };
  cam.onclick = async () => {
    const before = S.media.length;
    await openCamera({ body_part: S.uplPart || 'affected area', instructions: 'Hold it in good light, about 20 cm from the camera.', capture_type: 'photo' }, true);
    syncMedia(); renderResult();
    if (S.media.length > before) toast({ title: 'Sent to your doctor', icon: '✓' });
  };
}
function syncMedia() {
  if (!S.caseData) return;
  S.caseData.media ||= [];
  for (const m of S.media) if (!S.caseData.media.some((x) => x.id === m.id)) S.caseData.media.push(m);
}
async function uploadFiles(files) {
  const ok = files.filter((f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|heic|webp|gif|mp4|mov|webm|m4v)$/i.test(f.name));
  if (ok.length < files.length) toast({ title: 'Some files were skipped', body: 'Only photos and videos can be sent.', icon: '!' });
  const big = ok.filter((f) => f.size > 50 * 1024 * 1024);
  if (big.length) toast({ title: 'File too large', body: 'Please keep each file under 50 MB.', icon: '!' });
  const list = ok.filter((f) => f.size <= 50 * 1024 * 1024);
  if (!list.length || !S.caseId) return;
  const part = (S.uplPart || '').trim();
  let sent = 0;
  for (const [k, f] of list.entries()) {
    S.upl = list.length > 1 ? `Sending ${k + 1} of ${list.length}…` : 'Sending to your doctor…'; renderResult();
    const kind = f.type.startsWith('video') || /\.(mp4|mov|webm|m4v)$/i.test(f.name) ? 'video' : 'photo';
    const ext = (f.name.split('.').pop() || (kind === 'video' ? 'mp4' : 'jpg')).toLowerCase();
    try {
      const r = await fetch(`/api/cases/${S.caseId}/media?kind=${kind}&ext=${ext}&part=${encodeURIComponent(part)}&note=upload`, { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Upload failed (${r.status})`);
      S.media.push(await r.json()); sent++;
    } catch (err) { toast({ title: `Couldn't send ${f.name}`, body: err.message, kind: 'emergency' }); }
  }
  S.upl = null; syncMedia(); renderResult();
  if (sent) toast({ title: sent > 1 ? `${sent} files sent to your doctor` : `${list[0].type.startsWith('video') ? 'Video' : 'Photo'} sent to your doctor`, icon: '✓' });
}

// ============================================================ speech + orb
function pickVoice(lang = 'en-GB', male = false) {
  const vs = speechSynthesis.getVoices();
  const pref = male ? /daniel|google uk english male|oliver|arthur|george|male|rishi/i : /female|serena|kate|libby|sonia|martha|google uk english female|samantha|karen|moira/i;
  return vs.find((v) => v.lang === lang && pref.test(v.name)) || vs.find((v) => v.lang === lang) || vs.find((v) => v.lang.startsWith('en'));
}
function speak(text, { lang = 'en-GB', male = false, rate = 1.03 } = {}) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return setTimeout(resolve, Math.min(9000, text.length * 55));
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = pickVoice(lang, male); u.lang = lang; u.rate = rate; u.pitch = male ? 0.95 : 1.05;
    let done = false;
    const end = () => { if (!done) { done = true; resolve(); } };
    u.onend = end; u.onerror = end;
    setTimeout(end, Math.max(2500, text.length * 85)); // safety net if onend never fires
    speechSynthesis.speak(u);
  });
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();

let orbSource = () => ({ out: S.mode === 'speaking' ? 0.35 + 0.25 * Math.sin(Date.now() / 90) * Math.sin(Date.now() / 37) : 0, inp: S.mode === 'listening' && S.demoTyping ? 0.3 + 0.2 * Math.sin(Date.now() / 70) : 0 });
function drawOrb() {
  const cv = $('#orb'); const g = cv.getContext('2d');
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
  const N = 72, hold = new Array(N).fill(0);
  let smOut = 0, smIn = 0;
  const frame = () => {
    const { out, inp } = orbSource();
    smOut += (Math.min(1, out * 1.6) - smOut) * 0.16;
    smIn += (Math.min(1, inp * 2.2) - smIn) * 0.16;
    const e = Math.max(smOut, smIn), t = Date.now() / 1000, base = W * 0.285;
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    // soft aurora blobs: teal when Steve talks, indigo when the patient does, a warm touch underneath
    const blobs = [
      { col: [185, 240, 210], ph: 0, sp: 0.7, amp: 0.10 + smOut * 0.22, a: 0.30 },
      { col: [95, 207, 165], ph: 2.1, sp: -0.55, amp: 0.10 + smIn * 0.24 + smOut * 0.06, a: 0.28 },
      { col: [197, 242, 107], ph: 4.2, sp: 0.9, amp: 0.07 + e * 0.16, a: 0.20 },
      { col: [120, 200, 220], ph: 1.1, sp: 0.45, amp: 0.05 + e * 0.12, a: 0.16 },
    ];
    for (const L of blobs) {
      g.beginPath();
      for (let i = 0; i <= 140; i++) {
        const a = (i / 140) * Math.PI * 2;
        const n = Math.sin(a * 3 + t * L.sp + L.ph) * 0.5 + Math.sin(a * 5 - t * L.sp * 1.4 + L.ph) * 0.3 + Math.sin(a * 2 + t * 0.8) * 0.2;
        const r = base * (1 + n * L.amp * 1.6) + 6 * Math.sin(t * 1.3 + L.ph);
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      const grd = g.createRadialGradient(cx, cy, base * 0.25, cx, cy, base * 1.45);
      grd.addColorStop(0, `rgba(${L.col},${L.a + e * 0.2})`); grd.addColorStop(1, `rgba(${L.col},0)`);
      g.fillStyle = grd; g.fill();
      g.strokeStyle = `rgba(${L.col},${0.3 + e * 0.4})`; g.lineWidth = 2; g.stroke();
    }
    // radial level bars: the voice made visible
    const inner = base * 1.18; g.lineCap = 'round'; g.lineWidth = 3;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const wob = (Math.sin(i * 0.7 + t * 5) + Math.sin(i * 1.9 - t * 3.3) + 2) / 4;
      hold[i] += (e * wob - hold[i]) * 0.35;
      const idle = S.mode === 'connecting' ? (Math.sin(t * 3 + i * 0.5) + 1) * 2 : 0;
      const len = 4 + hold[i] * base * 0.34 + idle;
      const hue = smIn > smOut ? 75 + (i / N) * 25 : 140 + (i / N) * 30; // patient: blue to lavender, Nura: teal to lavender
      g.strokeStyle = `hsla(${hue},88%,68%,${0.3 + hold[i] * 0.7})`;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      g.lineTo(cx + Math.cos(a) * (inner + len), cy + Math.sin(a) * (inner + len));
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.arc(cx, cy, base * 1.1, 0, Math.PI * 2); g.lineWidth = 1.5; g.strokeStyle = `rgba(255,255,255,${0.10 + e * 0.18})`; g.stroke();
    requestAnimationFrame(frame);
  };
  frame();
}

// ============================================================ scripted demo (no keys / offline safety net)
function runDemo() {
  S.demo = true;
  $('#demo-pill').classList.remove('hidden');
  $('#skip-btn').classList.remove('hidden');
  const name = firstName(S.patient.name);
  const doc = S.doctor?.name || 'the doctor';
  const script = [
    { a: `Hi ${name}, I'm Steve. Before your appointment, tell me what's been bothering you.` },
    { u: "I've got an itchy red rash on my forearm.", tool: ['update_case_file', { chief_complaint: 'Itchy red rash on left forearm', site: 'Left forearm', character: 'Red, raised, itchy' }] },
    { a: 'Got it. When did it start, and how bad is it out of ten?' },
    { u: 'Three days ago, after I changed washing powder. About a six.', tool: ['update_case_file', { onset: '3 days ago, after switching to a new washing powder', duration: '3 days, spreading slowly', severity: 6 }] },
    { a: "Could you show me? I'm opening your camera." },
    { tool: ['request_visual_evidence', { body_part: 'left forearm', instructions: 'Hold your arm in good light, about 20 cm from the camera.', capture_type: 'photo' }] },
    { a: 'Thanks. Any fever, breathing trouble, or swelling of your lips or face?' },
    { u: 'No, nothing like that.', tool: ['update_case_file', { red_flags: 'No fever, no breathing difficulty, no facial swelling', associated_symptoms: 'Itch, dry skin' }] },
    { a: 'Any medical conditions, regular medicines or allergies?' },
    { u: "Hay fever, I take cetirizine, and I'm allergic to penicillin.", tool: ['update_case_file', { medical_history: 'Hay fever', medications: 'Cetirizine 10 mg when needed', allergies: 'Penicillin', patient_concerns: 'Worried it is spreading' }] },
    { tool: ['submit_case', { chief_complaint: 'Itchy red rash on left forearm', summary: `${S.patient.age}-year-old ${S.patient.sex === 'male' ? 'man' : 'woman'} with a 3-day itchy, red, raised rash on the left forearm after switching washing powder. Itch 6/10. No fever, breathing difficulty or facial swelling. Hay fever on cetirizine. Penicillin allergy. Photo attached.`, severity: 6 }] },
    { a: `Thanks ${name}, ${doc} has everything now. If it gets worse, call 111.` },
  ];
  let stopped = false, skipFlag = null;
  S.demoRunner = {
    stop: () => { stopped = true; speechSynthesis?.cancel?.(); },
    skip: () => { speechSynthesis?.cancel?.(); skipFlag?.(); },
  };
  const wait = (ms) => new Promise((r) => { const t = setTimeout(r, ms); skipFlag = () => { clearTimeout(t); r(); }; });
  (async () => {
    setMode('connecting', 'Connecting to Steve…');
    await wait(900);
    $('#live-pill').classList.remove('hidden');
    for (const step of script) {
      if (stopped) return;
      if (step.a) {
        setMode('speaking');
        addMessage('agent', step.a);
        await Promise.race([speak(step.a, { male: true }), new Promise((r) => (skipFlag = r))]);
        await wait(250);
      }
      if (step.u) {
        setMode('listening');
        await wait(700);
        S.demoTyping = true;
        const words = step.u.split(' ');
        let shown = '';
        const id = 'u' + Math.random();
        for (const w of words) { if (stopped) return; shown += (shown ? ' ' : '') + w; addMessage('user', shown, id); await wait(140); }
        S.demoTyping = false;
        await wait(350);
      }
      if (step.tool) {
        const [name, args] = step.tool;
        setMode('listening', name === 'request_visual_evidence' ? 'Waiting for your photo…' : 'Steve is updating your file…');
        await clientTools[name](args);
        await wait(300);
      }
    }
    setMode('ended', 'Call ended');
  })();
}

// ============================================================ self mode: patient fills the notes (speak or type)
const SELF_HINTS = {
  chief_complaint: ['What is the main problem?', 'e.g. a sore throat and fever'],
  onset: ['When did it start?', 'e.g. three days ago, suddenly'],
  duration: ['How long does it last?', 'e.g. constant, or comes and goes for an hour'],
  site: ['Where on your body?', 'e.g. right side of my lower tummy'],
  character: ['What does it feel like?', 'e.g. sharp, burning, throbbing'],
  severity: ['How bad is it right now?', ''],
  associated_symptoms: ['Anything else going on?', 'e.g. nausea, tiredness, a rash (separate with commas)'],
  aggravating_relieving: ['What makes it better or worse?', 'e.g. worse when I move, paracetamol helps a bit'],
  red_flags: ['Any of these: chest pain, trouble breathing, fainting, heavy bleeding, sudden weakness?', 'Type “none” if not'],
  medical_history: ['Any ongoing conditions or past operations?', 'e.g. asthma, or none'],
  medications: ['Medicines you take, including over the counter', 'e.g. ibuprofen 400 mg twice a day, or none'],
  allergies: ['Any allergies?', 'e.g. penicillin, or none known'],
  patient_concerns: ['What are you most worried about, or hoping for?', 'e.g. I want to know if I need antibiotics'],
};
const RED_FLAGS = [
  [/chest (pain|tight)/i, 'Chest pain'],
  [/(can'?t|cannot|struggling to|difficulty|trouble|hard to) breath|short(ness)? of breath|breathless/i, 'Difficulty breathing'],
  [/faint|pass(ed)? out|collaps|unconscious|black(ed)? out/i, 'Fainting or collapse'],
  [/seizure|fitting|convuls/i, 'Seizure'],
  [/face (is )?droop|slurred speech|weak(ness)? (on|down) one side|can'?t move (my )?(arm|leg)|numb(ness)? on one side/i, 'Possible stroke symptoms'],
  [/(heavy|severe|won'?t stop) bleed|cough(ing)? (up )?blood|vomit(ing)? blood/i, 'Serious bleeding'],
  [/anaphyla|throat (is )?(swell|closing)|swollen (tongue|lips|throat)/i, 'Possible severe allergic reaction'],
  [/worst headache|thunderclap/i, 'Sudden severe headache'],
  [/suicid|kill myself|end my life|overdose/i, 'Risk to life'],
];
const NEGATION = /\b(no|not|none|denies|deny|without|never|haven'?t|hasn'?t|don'?t|didn'?t)\b/i;
const LOCALE = { en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', pl: 'pl-PL', tr: 'tr-TR', ro: 'ro-RO', ar: 'ar-SA', hi: 'hi-IN', zh: 'zh-CN', ru: 'ru-RU', uk: 'uk-UA' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const dict = { key: null, rec: null, recorder: null, chunks: [], base: '' };

function startSelf() {
  S.self = true; S.demo = false;
  $('#demo-pill').classList.add('hidden');
  $('#consult').classList.add('self');
  $('#selfcard').classList.remove('hidden');
  $('#notes-title').textContent = `Preview for ${S.doctor?.name || 'your doctor'}`;
  const form = $('#self-form');
  form.innerHTML = FIELDS.map(([k, label, req]) => {
    const [q, ph] = SELF_HINTS[k] || [label, ''];
    if (k === 'severity') return `<div class="sf" data-k="${k}"><label for="sf-${k}">${esc(q)} <span class="hint">0 = none, 10 = worst ever</span></label>
      <div class="sevrow"><input type="range" id="sf-${k}" min="0" max="10" step="1" value="${S.intake.severity ?? 0}"><output id="sev-out">${S.intake.severity !== undefined ? S.intake.severity + '/10' : 'Not set'}</output></div></div>`;
    return `<div class="sf" data-k="${k}"><label for="sf-${k}">${esc(q)}${req && ['chief_complaint'].includes(k) ? ' <span class="req">REQUIRED</span>' : ''}</label>
      <div class="box"><textarea id="sf-${k}" rows="1" placeholder="${esc(ph)}">${esc(S.intake[k] ?? '')}</textarea>
      <button type="button" class="mic" data-mic="${k}" title="Speak your answer" aria-label="Dictate ${esc(label)}">🎙️</button></div>
      <div class="interim" id="int-${k}"></div></div>`;
  }).join('');
  form.addEventListener('input', (e) => {
    const k = e.target.closest('.sf')?.dataset.k;
    if (!k) return;
    if (k === 'severity') { S.intake.severity = Number(e.target.value); $('#sev-out').textContent = `${e.target.value}/10`; }
    else { autoGrow(e.target); S.intake[k] = e.target.value.trim(); if (!S.intake[k]) delete S.intake[k]; }
    selfChanged(k);
  });
  form.addEventListener('click', (e) => { const b = e.target.closest('[data-mic]'); if (b) toggleDictation(b.dataset.mic); });
  form.querySelectorAll('textarea').forEach(autoGrow);
  const canServer = !!S.config.eleven && !!window.MediaRecorder;
  if (!SR && !canServer) {
    form.querySelectorAll('.mic').forEach((b) => b.remove());
    $('#self-tip').textContent = 'Voice typing isn\'t available in this browser. Try Chrome or Safari, or use your keyboard\'s mic key.';
  } else $('#self-tip').textContent = SR ? 'Tip: tap 🎙️ and speak. Tap it again to stop.' : 'Tip: tap 🎙️, speak, then tap again to transcribe.';
  $('#self-photo').onclick = () => openCamera({ body_part: 'affected area', instructions: 'Hold it in good light, about 20 cm from the camera.', capture_type: 'photo' }, true);
  $('#self-submit').onclick = selfSubmit;
  $('#speak-all').onclick = openNarrative;
  initGuide();
  addMessage('tool', 'Patient is filling in the notes themselves (voice dictation or typing)');
  selfProgress();
  if (!SR && !(S.config.eleven && window.MediaRecorder)) setTimeout(() => $('#sf-chief_complaint')?.focus(), 200);
}

function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 220) + 'px'; }

function selfChanged(k) {
  renderFields([k]);
  selfProgress();
  checkRedFlags();
  sync();
}

function selfProgress() {
  const n = FIELDS.filter(([k]) => has(k)).length;
  $('#self-progress').textContent = `${n} / ${FIELDS.length} answered`;
  $('#self-bar').style.width = `${(100 * n) / FIELDS.length}%`;
}

function checkRedFlags() {
  const text = ['chief_complaint', 'character', 'associated_symptoms', 'red_flags', 'patient_concerns'].map((k) => S.intake[k] || '').join('. ');
  for (const [re, label] of RED_FLAGS) {
    const hit = text.split(/[.;,\n]|\bbut\b/i).some((clause) => { const m = clause.match(re); return m && !NEGATION.test(clause.slice(0, m.index)); });
    if (hit && S.emergency !== label) { showEmergency(label); return; }
  }
}

async function toggleDictation(k) {
  if (G.on) pauseGuide('Paused while you dictate. Press resume to carry on with Steve.', false);
  if (dict.key === k) return stopDictation();
  stopDictation();
  const ta = $(`#sf-${k}`), box = ta.closest('.sf');
  dict.key = k; dict.base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
  box.classList.add('listening');
  if (SR) {
    const rec = new SR();
    rec.lang = LOCALE[S.patient?.language] || 'en-GB';
    rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { dict.base += cap(r[0].transcript.trim(), dict.base) + ' '; } else interim += r[0].transcript;
      }
      ta.value = dict.base.trimEnd(); autoGrow(ta);
      $(`#int-${k}`).textContent = interim;
      setField(k, ta.value);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast({ title: 'Microphone blocked', body: 'Allow the microphone in your browser to use voice typing, or type instead.', kind: 'emergency', icon: '🎙️' });
      else if (e.error !== 'no-speech' && e.error !== 'aborted') toast({ title: 'Voice typing stopped', body: e.error, icon: '!' });
    };
    rec.onend = () => { if (dict.rec === rec) stopDictation(); };
    dict.rec = rec;
    try { rec.start(); } catch { stopDictation(); }
    return;
  }
  // Fallback: record, then transcribe on the server with ElevenLabs Scribe.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    dict.chunks = [];
    mr.ondataavailable = (e) => e.data.size && dict.chunks.push(e.data);
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(dict.chunks, { type: mr.mimeType || 'audio/webm' });
      $(`#int-${k}`).textContent = 'Transcribing…';
      try {
        const r = await fetch(`/api/stt?lang=${encodeURIComponent(S.patient?.language || 'en')}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.status);
        if (j.text) { ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + j.text; autoGrow(ta); setField(k, ta.value); }
        $(`#int-${k}`).textContent = '';
      } catch (err) { $(`#int-${k}`).textContent = ''; toast({ title: 'Could not transcribe', body: String(err.message || err), kind: 'emergency', icon: '!' }); }
    };
    dict.recorder = mr; mr.start();
  } catch { stopDictation(); toast({ title: 'Microphone blocked', body: 'Allow the microphone to use voice typing, or type instead.', kind: 'emergency', icon: '🎙️' }); }
}

function cap(t, before) { return !before.trim() || /[.!?]\s*$/.test(before) ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

function setField(k, v) {
  v = v.trim();
  if (v) S.intake[k] = v; else delete S.intake[k];
  selfChanged(k);
}

function stopDictation() {
  if (!dict.key) return;
  const k = dict.key; dict.key = null;
  document.querySelector(`.sf[data-k="${k}"]`)?.classList.remove('listening');
  const intEl = $(`#int-${k}`); if (intEl && intEl.textContent !== 'Transcribing…') intEl.textContent = '';
  const rec = dict.rec; dict.rec = null; try { rec?.stop(); } catch {}
  const mr = dict.recorder; dict.recorder = null; if (mr && mr.state !== 'inactive') mr.stop();
}

async function selfSubmit() {
  stopDictation();
  if (!has('chief_complaint')) {
    toast({ title: 'Tell us the main problem first', body: 'Fill in “What is the main problem?” so your doctor knows why you\'re coming in.', icon: '✎' });
    $('#sf-chief_complaint').focus();
    return;
  }
  if (!S.contact?.phone) { const ok = await askContact(); if (!ok) return; }
  const btn = $('#self-submit');
  btn.disabled = true; btn.textContent = 'Sending…';
  const msg = await submitCase({}, 'patient');
  if (!S.submitted) { btn.disabled = false; btn.textContent = 'Send to my doctor →'; toast({ title: 'Not sent', body: msg, kind: 'emergency', icon: '!' }); return; }
  S.ended = true;
  showResult();
}

// ---- "Say it all in one go": one long answer (e.g. Wispr Flow dictation) sorted into the fields
function openNarrative() {
  stopDictation();
  if (G.on) pauseGuide('Paused. Press resume to carry on with Steve.', false);
  const m = $('#narr'), ta = $('#narr-text');
  $('#narr-qs').innerHTML = ['What is wrong', 'When it started', 'Where', 'What it feels like', 'How bad (0–10)', 'Better / worse', 'Other symptoms', 'Warning signs', 'Conditions', 'Medicines', 'Allergies', 'Your worry'].map((q) => `<span>${q}</span>`).join('');
  if (!ta.value && S.narrative) ta.value = S.narrative;
  const count = () => { const n = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0; $('#narr-count').textContent = `${n} word${n === 1 ? '' : 's'}`; };
  ta.oninput = count; count();
  m.classList.remove('hidden');
  setTimeout(() => ta.focus(), 50);
  const close = () => m.classList.add('hidden');
  $('#narr-cancel').onclick = close;
  m.onclick = (e) => { if (e.target === m) close(); };
  $('#narr-go').onclick = () => {
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    S.narrative = text;
    const got = extractIntake(text);
    const filled = [];
    for (const [k] of FIELDS) {
      if (got[k] === undefined || got[k] === '') continue;
      if (has(k) && k !== 'severity') continue; // never overwrite what the patient already typed
      S.intake[k] = k === 'severity' ? Number(got[k]) : String(got[k]);
      filled.push(k);
      const el = $(`#sf-${k}`);
      if (k === 'severity') { el.value = S.intake.severity; $('#sev-out').textContent = `${S.intake.severity}/10`; }
      else { el.value = S.intake[k]; autoGrow(el); }
      const box = el.closest('.sf'); box.classList.remove('filled'); void box.offsetWidth; box.classList.add('filled');
    }
    if (!has('chief_complaint')) { S.intake.chief_complaint = text.slice(0, 160); $('#sf-chief_complaint').value = S.intake.chief_complaint; filled.push('chief_complaint'); }
    close();
    addMessage('user', text);
    renderFields(filled); selfProgress(); checkRedFlags(); sync();
    toast({ title: `Filled ${filled.length} of ${FIELDS.length} questions`, body: 'Have a quick look, fix anything that is off, then send it to your doctor.', icon: '✓', ms: 7000 });
    const firstEmpty = FIELDS.find(([k]) => !has(k));
    if (firstEmpty) $(`#sf-${firstEmpty[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}

// ============================================================ guided voice questions
// Steve (ElevenLabs voice) asks every question in turn; the patient answers out loud.
// No answer twice, "type", or no working mic → that question switches to typing.
const ASK = {
  chief_complaint: (n) => `${n ? n + ', w' : 'W'}hat's the main problem you'd like the doctor to know about?`,
  onset: () => 'When did it start?',
  duration: () => 'How long does it last? Is it there all the time, or does it come and go?',
  site: () => 'Where on your body is it?',
  character: () => 'What does it feel like? For example sharp, dull, burning or throbbing.',
  severity: () => 'On a scale of zero to ten, where ten is the worst you can imagine, how bad is it right now?',
  associated_symptoms: () => 'Have you noticed any other symptoms?',
  aggravating_relieving: () => 'Does anything make it better or worse?',
  red_flags: () => 'Have you had any chest pain, trouble breathing, fainting, heavy bleeding, or sudden weakness?',
  medical_history: () => 'Do you have any ongoing medical conditions, or have you had any operations?',
  medications: () => 'Are you taking any medicines at the moment, including anything from the pharmacy?',
  allergies: () => 'Do you have any allergies?',
  patient_concerns: () => 'Last one. What are you most worried about, or hoping the doctor can do for you?',
};
const NONE_FOR = { red_flags: 'None', allergies: 'None known', medications: 'None', medical_history: 'None', associated_symptoms: 'None', aggravating_relieving: 'Nothing noticed' };
const WORDNUM = { zero: 0, nought: 0, none: 0, one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const G = { on: false, idx: 0, token: 0, tries: 0, audio: null, rec: null, mr: null, ttsCache: new Map(), canListen: false, voice: 'browser' };

function initGuide() {
  G.canListen = !!SR || (!!S.config.eleven && !!window.MediaRecorder && !!window.AudioContext);
  G.voice = S.config.eleven ? 'eleven' : 'speechSynthesis' in window ? 'browser' : 'none';
  if (!G.canListen || G.voice === 'none') {
    $('#self-tip').textContent = 'Voice questions need Chrome or Safari here. You can type your answers.';
    return;
  }
  $('#guide').classList.remove('hidden');
  $('#g-toggle').onclick = () => (G.on ? pauseGuide('Paused. Press resume when you\'re ready.') : runGuide());
  $('#g-repeat').onclick = () => { if (G.on) askAgain(); };
  $('#g-skip').onclick = () => { if (G.on) nextQuestion(true); };
  $('#g-type').onclick = () => { if (G.on) switchToTyping(G.idx, 'Type your answer below, then press resume for the next question.'); };
  // typing anywhere in the form pauses Steve so he doesn't talk over you
  $('#self-form').addEventListener('keydown', (e) => { if (G.on && e.key.length === 1) pauseGuide('Paused while you type. Press resume to carry on with voice.', false); });
  // Steve stays quiet until the patient chooses to turn the voice on
  setPhase('idle');
  $('#guide').classList.add('ready');
  $('#g-toggle').textContent = '🔊 Start voice questions';
  setGuideText('Want Steve to read the questions out?', 'Tap the button and he’ll ask each one out loud. Or just type below.');
}

function setPhase(p) { $('#guide').dataset.phase = p; }
function setGuideText(step, q, heard = '') { if (step !== null) $('#g-step').textContent = step; if (q !== null) $('#g-q').textContent = q; $('#g-heard').textContent = heard; }
function markCurrent(k, cls = 'current') {
  document.querySelectorAll('.sf.current, .sf.typehere').forEach((el) => el.classList.remove('current', 'typehere'));
  const el = k && document.querySelector(`.sf[data-k="${k}"]`);
  if (el) { el.classList.add(cls); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}

async function runGuide(auto = false) {
  const t = ++G.token;
  G.on = true;
  $('#guide').classList.remove('ready');
  $('#g-toggle').textContent = '⏸ Pause';
  if (!G.started) {
    G.started = true;
    const ok = await gSpeak(`Hi ${firstName(S.patient?.name) || 'there'}, I'm Steve. I'll ask you a few quick questions for your doctor. Just answer out loud after each one, or say skip if you're not sure.`, t, 'Hello');
    if (ok === 'blocked') { G.started = false; G.on = false; setPhase('idle'); $('#guide').classList.add('ready'); $('#g-toggle').textContent = '🔊 Start voice questions'; setGuideText('Steve will ask you each question', 'Press start and answer out loud. Say “skip” if you don’t know.'); return; }
    if (t !== G.token) return;
  }
  // resume from the first unanswered question at or after the current one
  let i = G.idx;
  while (i < FIELDS.length && has(FIELDS[i][0])) i++;
  if (i >= FIELDS.length) i = FIELDS.findIndex(([k]) => !has(k));
  if (i < 0 || i >= FIELDS.length) return finishGuide(t);
  G.idx = i; G.tries = 0;
  ask(t);
}

async function ask(t) {
  const [k, label] = FIELDS[G.idx];
  const q = ASK[k]?.(G.idx === 0 ? firstName(S.patient?.name) : '') || label;
  markCurrent(k);
  setGuideText(`Question ${G.idx + 1} of ${FIELDS.length}`, q);
  prefetch(G.idx + 1);
  const ok = await gSpeak(G.tries ? `Sorry, I didn't catch that. ${q}` : q, t);
  if (t !== G.token || ok === 'blocked') return;
  const heard = await gListen(t, k);
  if (t !== G.token) return;
  handleAnswer(t, k, heard);
}

function askAgain() { const t = ++G.token; stopAudio(); stopListening(); G.tries = 0; ask(t); }

async function handleAnswer(t, k, heard) {
  const text = (heard || '').trim();
  const low = text.toLowerCase().replace(/[.!?,]/g, '').trim();
  if (!text) {
    if (++G.tries < 2) return ask(t);
    return switchToTyping(G.idx, "No problem, you can type that one instead.");
  }
  if (/^(repeat|say (that|it) again|pardon|sorry|what|can you repeat( that)?|come again)$/.test(low)) { G.tries = 0; return ask(t); }
  if (/^(go back|back|previous( question)?)$/.test(low)) { G.idx = Math.max(0, G.idx - 1); delete S.intake[FIELDS[G.idx][0]]; G.tries = 0; return ask(t); }
  if (/^(stop|pause|wait|hold on)$/.test(low)) return pauseGuide('Paused. Press resume when you\'re ready.');
  if (/\b(i'?ll|let me|i want to|i'?d rather) type\b|^type( it)?$/.test(low)) return switchToTyping(G.idx, 'Sure, type it below.');
  if (/^(skip|pass|next|skip it|i don'?t know|don'?t know|not sure|no idea|i'?m not sure|dunno)$/.test(low)) return nextQuestion(true);

  let val = text;
  if (k === 'severity') {
    const m = low.match(/\b(10|[0-9]|zero|nought|none|one|two|three|four|five|six|seven|eight|nine|ten|to|too|for)\b/);
    if (!m) { if (++G.tries < 2) { await gSpeak('Just a number from zero to ten, please.', t); if (t === G.token) { const h = await gListen(t, k); if (t === G.token) handleAnswer(t, k, h); } return; } return switchToTyping(G.idx, 'You can set it with the slider instead.'); }
    val = WORDNUM[m[1]] ?? Number(m[1]);
  } else if (NONE_FOR[k] && /^(no|nope|none|nothing|not really|no i (haven'?t|don'?t)|i don'?t|i haven'?t|no none|nothing at all|none at all|no nothing|not that i know of)$/.test(low)) {
    val = NONE_FOR[k];
  } else {
    val = text.charAt(0).toUpperCase() + text.slice(1);
  }
  fillField(k, val);
  setPhase('thinking');
  setGuideText(null, null, `“${text}”`);
  await new Promise((r) => setTimeout(r, 650));
  if (t !== G.token) return;
  nextQuestion(false);
}

function fillField(k, val) {
  const el = $(`#sf-${k}`);
  if (k === 'severity') { S.intake.severity = Number(val); el.value = val; $('#sev-out').textContent = `${val}/10`; }
  else { const prev = S.intake[k]; S.intake[k] = prev && G.appending === k ? `${prev}. ${val}` : String(val); el.value = S.intake[k]; autoGrow(el); }
  const box = el.closest('.sf'); box.classList.remove('filled'); void box.offsetWidth; box.classList.add('filled');
  addMessage('agent', ASK[k]?.('') || k); addMessage('user', String(val));
  selfChanged(k);
}

function nextQuestion(skipped) {
  const t = ++G.token;
  stopAudio(); stopListening();
  G.idx++; G.tries = 0;
  while (G.idx < FIELDS.length && has(FIELDS[G.idx][0])) G.idx++;
  if (G.idx >= FIELDS.length) return finishGuide(t);
  ask(t);
}

async function finishGuide(t) {
  markCurrent(null);
  G.on = false; G.idx = 0;
  setGuideText('All done', 'Check your answers below, change anything you like, then press “Send to my doctor”.');
  $('#g-toggle').textContent = '↻ Ask again';
  const missing = FIELDS.filter(([k]) => !has(k)).length;
  await gSpeak(missing ? `Thank you. That's everything I need. You skipped ${missing === 1 ? 'one question' : missing + ' questions'}, so you can type ${missing === 1 ? 'it' : 'them'} in if you like. Then press send, and pop in your phone number so the doctor can contact you.` : 'Thank you, that\'s everything. Have a quick look at your answers, then press send and leave your phone number so the doctor can contact you.', t);
  setPhase('done');
  $('#self-submit').scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('#self-submit').classList.add('pulse-once');
}

function pauseGuide(msg, say = true) {
  G.token++; G.on = false;
  stopAudio(); stopListening();
  setPhase('idle');
  $('#g-toggle').textContent = '▶ Resume';
  setGuideText(G.started ? `Paused at question ${G.idx + 1} of ${FIELDS.length}` : null, msg);
  if (!say) markCurrent(null);
}

function switchToTyping(i, msg) {
  const k = FIELDS[i][0];
  G.token++; G.on = false;
  stopAudio(); stopListening();
  setPhase('idle');
  $('#g-toggle').textContent = '▶ Resume voice';
  setGuideText(`Question ${i + 1} of ${FIELDS.length} · typing`, msg);
  markCurrent(k, 'typehere');
  if (G.voice !== 'none') gSpeak(msg, G.token).then(() => { if (!G.on) setPhase('idle'); });
  const el = $(`#sf-${k}`);
  setTimeout(() => el?.focus(), 300);
  G.idx = i + 1; // resume carries on after this one
}

// ---------- speaking (ElevenLabs voice, browser voice as fallback)
async function ttsUrl(text) {
  if (G.ttsCache.has(text)) return G.ttsCache.get(text);
  const p = fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then((b) => URL.createObjectURL(b));
  G.ttsCache.set(text, p);
  p.catch(() => G.ttsCache.delete(text));
  return p;
}
function prefetch(i) { if (G.voice !== 'eleven' || i >= FIELDS.length) return; const [k] = FIELDS[i]; ttsUrl(ASK[k]?.('') || k).catch(() => {}); }

async function gSpeak(text, t, step) {
  if (t !== G.token) return 'cancelled';
  setPhase('speaking');
  if (step) setGuideText(step, text);
  if (G.voice === 'eleven') {
    try {
      const url = await ttsUrl(text);
      if (t !== G.token) return 'cancelled';
      const a = new Audio(url);
      G.audio = a;
      const r = await new Promise((resolve) => {
        a.onended = () => resolve('ok'); a.onerror = () => resolve('error');
        a.play().catch((e) => resolve(e?.name === 'NotAllowedError' ? 'blocked' : 'error'));
      });
      G.audio = null;
      if (r !== 'error') return r;
    } catch { /* fall through to the browser voice */ }
    if (G.voice === 'eleven') { G.voice = 'speechSynthesis' in window ? 'browser' : 'none'; console.warn('ElevenLabs TTS failed; using the browser voice.'); }
  }
  if (G.voice === 'browser') {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB'; u.rate = 1.0; u.pitch = 0.92;
      const v = speechSynthesis.getVoices().find((x) => /en-GB/i.test(x.lang) && /daniel|google uk english male|oliver|arthur|george|male/i.test(x.name)) || speechSynthesis.getVoices().find((x) => /en-GB/i.test(x.lang));
      if (v) u.voice = v;
      let started = false;
      u.onstart = () => { started = true; };
      u.onend = () => resolve('ok'); u.onerror = (e) => resolve(e.error === 'not-allowed' ? 'blocked' : 'ok');
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      setTimeout(() => { if (!started && !speechSynthesis.speaking) resolve('blocked'); }, 2500);
    });
  }
  return 'ok';
}
function stopAudio() { try { G.audio?.pause(); } catch {} G.audio = null; try { speechSynthesis.cancel(); } catch {} }

// ---------- listening (Web Speech API, or record + ElevenLabs Scribe)
function gListen(t, k) {
  setPhase('listening');
  return SR ? listenSR(t) : listenRecord(t);
}

function listenSR(t) {
  return new Promise((resolve) => {
    const rec = new SR();
    rec.lang = LOCALE[S.patient?.language] || 'en-GB';
    rec.continuous = true; rec.interimResults = true;
    let finalText = '', interim = '', done = false, silence = null;
    const finish = () => { if (done) return; done = true; clearTimeout(silence); clearTimeout(noSpeech); try { rec.stop(); } catch {} G.rec = null; resolve((finalText + ' ' + interim).trim()); };
    const noSpeech = setTimeout(finish, 9000);
    rec.onresult = (e) => {
      clearTimeout(noSpeech);
      interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalText += ' ' + r[0].transcript; else interim += r[0].transcript; }
      $('#g-heard').textContent = (finalText + ' ' + interim).trim();
      clearTimeout(silence); silence = setTimeout(finish, 1700);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') {
        done = true; clearTimeout(noSpeech); G.rec = null;
        toast({ title: 'Microphone not available', body: 'Allow the microphone to answer by voice. You can type your answers instead.', kind: 'emergency', icon: '🎙️', ms: 9000 });
        G.canListen = false;
        switchToTyping(G.idx, 'I can\'t hear you, so please type your answers below.');
        $('#guide').classList.add('hidden');
        resolve(null);
      }
    };
    rec.onend = () => { if (!done && t === G.token) { try { rec.start(); } catch { finish(); } } else finish(); };
    G.rec = { stop: () => { done = true; clearTimeout(silence); clearTimeout(noSpeech); try { rec.abort(); } catch {} } };
    try { rec.start(); } catch { finish(); }
  });
}

async function listenRecord(t) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch {
    G.canListen = false;
    toast({ title: 'Microphone not available', body: 'You can type your answers instead.', kind: 'emergency', icon: '🎙️' });
    switchToTyping(G.idx, 'I can\'t hear you, so please type your answers below.');
    return null;
  }
  return new Promise((resolve) => {
    const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 1024; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const mr = new MediaRecorder(stream); const chunks = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    let spoke = false, lastLoud = Date.now(); const t0 = Date.now();
    let stopped = false;
    const end = (send) => {
      if (stopped) return; stopped = true;
      clearInterval(iv);
      mr.onstop = async () => {
        stream.getTracks().forEach((x) => x.stop()); ctx.close();
        if (!send || !spoke) return resolve('');
        $('#g-heard').textContent = 'Transcribing…';
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
          const r = await fetch(`/api/stt?lang=${encodeURIComponent(S.patient?.language || 'en')}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
          const j = await r.json(); resolve(r.ok ? j.text || '' : '');
        } catch { resolve(''); }
      };
      try { mr.stop(); } catch { resolve(''); }
    };
    G.mr = { stop: () => end(false) };
    const iv = setInterval(() => {
      if (t !== G.token) return end(false);
      an.getByteTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += (v - 128) ** 2;
      const rms = Math.sqrt(sum / buf.length);
      if (rms > 6) { spoke = true; lastLoud = Date.now(); $('#g-heard').textContent = '…'; }
      const now = Date.now();
      if (!spoke && now - t0 > 8000) end(false);
      else if (spoke && now - lastLoud > 1500) end(true);
      else if (now - t0 > 25000) end(true);
    }, 100);
    mr.start();
  });
}
function stopListening() { try { G.rec?.stop(); } catch {} G.rec = null; try { G.mr?.stop(); } catch {} G.mr = null; setPhase(G.on ? 'speaking' : 'idle'); }

// ============================================================ contact details (asked at the end)
function askContact(editing = false) {
  return new Promise((resolve) => {
    const m = $('#contact'), ph = $('#ct-phone'), em = $('#ct-email');
    const saved = JSON.parse(localStorage.getItem('fl_patient') || 'null') || {};
    ph.value = S.contact?.phone || saved.phone || (S.demo ? '07700 900123' : '');
    em.value = S.contact?.email || saved.email || '';
    const after = S.submitted;
    $('#ct-sub').textContent = after
      ? `${S.doctor?.name || 'Your doctor'} has your notes. Leave a phone number so they can contact you if they need to before your appointment.`
      : 'Last step. Leave a phone number so your doctor can contact you about these notes.';
    $('#ct-go').textContent = after || editing ? 'Save my number' : 'Send to my doctor →';
    $('#ct-err').textContent = '';
    m.classList.remove('hidden');
    setTimeout(() => ph.focus(), 80);
    const close = (v) => { m.classList.add('hidden'); m.onclick = null; $('#ct-form').onsubmit = null; resolve(v); };
    m.onclick = (e) => { if (e.target === m && (after || editing)) close(false); };
    $('#ct-form').onsubmit = async (e) => {
      e.preventDefault();
      const phone = ph.value.trim(), email = em.value.trim();
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) { $('#ct-err').textContent = 'Please enter a full phone number, e.g. 07700 900123.'; ph.focus(); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('#ct-err').textContent = 'That email doesn\'t look right. You can leave it blank.'; em.focus(); return; }
      S.contact = { phone, email };
      localStorage.setItem('fl_patient', JSON.stringify({ ...saved, ...(S.patient || {}), phone, email }));
      try { if (S.caseId) await api(`/api/cases/${S.caseId}`, { method: 'PATCH', json: { contact: S.contact } }); } catch {}
      if (after || editing) {
        toast({ title: 'Number saved', body: `${S.doctor?.name || 'Your doctor'} will contact you on ${phone}.`, icon: '📞' });
        const r = $('#result'); r._built = false; renderResult();
      }
      close(true);
    };
  });
}
