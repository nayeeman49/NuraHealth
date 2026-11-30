// Nura Health – voice-first virtual triage. Zero dependencies: Node 18+ only.
//   node server.js   ->  http://localhost:3000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, cfg } from './lib/env.js';
loadEnv();

const { db, save, getCase, newCaseId, uid, patientKey, pid, logEvent } = await import('./lib/store.js');
const parallel = await import('./lib/parallel.js');
const research = await import('./lib/research.js');
const routing = await import('./lib/routing.js');
const clinical = await import('./lib/clinical.js');
const eleven = await import('./lib/eleven.js');
const veed = await import('./lib/veed.js');
const { publicUrlFor, candidateUrls } = await import('./lib/publish.js');
const { seedCases } = await import('./lib/seed.js');

const PUBLIC = path.resolve(process.cwd(), 'public');
const MEDIA = path.join(PUBLIC, 'media');
fs.mkdirSync(MEDIA, { recursive: true });

if (cfg().seed && db.cases.length === 0) { db.cases.push(...seedCases()); save(); }

export const LANGUAGES = {
  en: 'English', ar: 'Arabic', hi: 'Hindi', pl: 'Polish', es: 'Spanish', fr: 'French', pt: 'Portuguese',
  tr: 'Turkish', ro: 'Romanian', it: 'Italian', de: 'German', zh: 'Chinese', ru: 'Russian', uk: 'Ukrainian',
};

// ---------------------------------------------------------------- SSE hub
const clients = new Set();
function broadcast(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000);
const touch = (c) => { c.updatedAt = new Date().toISOString(); refreshSuggestion(c); save(); broadcast('case', c); };
function refreshSuggestion(c) {
  if (!db.staff) return;
  c.suggestedRoute = c.status === 'intake' ? null : routing.suggestRoute(c, db.staff, routing.staffLoads(db.cases));
}

// ---------------------------------------------------------------- tiny router
const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
};

function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': isBuf ? 'application/octet-stream' : 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(isBuf ? body : JSON.stringify(body));
}
function readBody(req, limit = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) { const b = await readBody(req, 5 * 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {}; }

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ico': 'image/x-icon',
};
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p === '/') p = '/index.html';
  if (['/patient', '/doctor', '/about', '/admin', '/me'].includes(p)) p += '.html';
  const abs = path.join(PUBLIC, p);
  if (!abs.startsWith(PUBLIC) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) return send(res, 404, { error: 'Not found' });
  const stat = fs.statSync(abs);
  const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range;
  if (range && /^(video|audio)\//.test(type)) { // range support so <video> can seek
    const [s, e] = range.replace(/bytes=/, '').split('-');
    const start = parseInt(s, 10) || 0;
    const end = e ? parseInt(e, 10) : stat.size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    return fs.createReadStream(abs, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': p.startsWith('/media/') ? 'public, max-age=3600' : 'no-cache' });
  fs.createReadStream(abs).pipe(res);
}

// ---------------------------------------------------------------- config + health
function capabilities() {
  const c = cfg();
  return {
    appName: c.appName,
    voiceAgent: !!c.agentId,
    eleven: !!c.elevenKey,
    parallel: !!c.parallelKey,
    veed: !!c.veedKey && !!c.elevenKey,
    publicBaseUrl: !!c.publicBaseUrl,
    resolution: c.veedResolution,
    defaultLocation: c.defaultLocation,
    languages: LANGUAGES,
    nurseIntroVideo: fs.existsSync(path.join(MEDIA, 'nurse-intro.mp4')) ? '/media/nurse-intro.mp4' : null,
    nursePhoto: fs.existsSync(path.join(PUBLIC, 'img', 'nurse.jpg')) ? '/img/nurse.jpg' : null,
  };
}
function doctorProfile() {
  const c = cfg();
  return {
    name: db.doctor.name || c.doctorName,
    title: db.doctor.title || c.doctorTitle,
    photoUrl: db.doctor.photo ? '/' + db.doctor.photo : null,
    defaultFaceUrl: c.defaultFaceUrl,
    voiceId: db.doctor.voiceId || c.doctorVoiceId,
    voiceCloned: !!db.doctor.voiceId,
  };
}

route('GET', '/api/config', (req, res) => send(res, 200, { ...capabilities(), doctor: doctorProfile() }));

route('GET', '/api/check', async (req, res) => {
  const c = cfg();
  const out = {};
  const run = async (name, fn) => { try { out[name] = { ok: true, detail: await fn() }; } catch (e) { out[name] = { ok: false, detail: e.message }; } };
  await Promise.all([
    run('elevenlabs', async () => { if (!c.elevenKey) throw new Error('ELEVENLABS_API_KEY not set'); const s = await eleven.me(); return `${s.tier || 'ok'} · ${s.character_count ?? '?'}/${s.character_limit ?? '?'} chars`; }),
    run('agent', async () => { if (!c.agentId) throw new Error('ELEVENLABS_AGENT_ID not set (run npm run setup-agent)'); if (c.elevenKey) await eleven.signedUrl(c.agentId); return c.agentId; }),
    run('parallel', async () => { if (!c.parallelKey) throw new Error('PARALLEL_API_KEY not set'); const r = await parallel.nearby({ patient: { location: c.defaultLocation } }, 'self_care'); return `${r.results.length} places near ${c.defaultLocation}`; }),
    run('veed', async () => {
      if (!c.veedKey) throw new Error('VEED_API_KEY not set');
      try { await veed.fabric.get('00000000-0000-0000-0000-000000000000'); return 'ok'; } catch (e) { if (e.status === 404 || e.status === 422 || e.status === 400) return 'key accepted'; throw e; }
    }),
  ]);
  out.publicMedia = c.publicBaseUrl ? { ok: true, detail: c.publicBaseUrl } : { ok: true, detail: 'No PUBLIC_BASE_URL: VEED media goes via a temporary file host (tmpfiles → catbox → uguu → litterbox)' };
  send(res, 200, out);
});

route('GET', '/api/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

// ---------------------------------------------------------------- ElevenLabs session
route('GET', '/api/eleven/session', async (req, res) => {
  const c = cfg();
  if (!c.agentId) return send(res, 400, { error: 'No ElevenLabs agent configured. Run `npm run setup-agent` or set ELEVENLABS_AGENT_ID.' });
  if (!c.elevenKey) return send(res, 200, { agentId: c.agentId }); // public agent
  try { send(res, 200, { signedUrl: await eleven.signedUrl(c.agentId), agentId: c.agentId }); }
  catch (e) { send(res, 502, { error: e.message }); }
});

// ---------------------------------------------------------------- cases
route('GET', '/api/cases', (req, res) => send(res, 200, db.cases));
route('GET', '/api/cases/:id', (req, res, { id }) => { const c = getCase(id); c ? send(res, 200, c) : send(res, 404, { error: 'No such case' }); });

route('POST', '/api/cases', async (req, res) => {
  const b = await readJson(req);
  const lang = LANGUAGES[b.patient?.language] ? b.patient.language : 'en';
  const c = {
    id: newCaseId(), createdAt: new Date().toISOString(), status: 'intake', demo: !!b.demo,
    patient: { name: b.patient?.name || 'Patient', age: b.patient?.age || '', sex: b.patient?.sex || '', language: lang, languageName: LANGUAGES[lang], location: b.patient?.location || cfg().defaultLocation, appointment: String(b.patient?.appointment || '').slice(0, 40) },
    intake: {}, transcript: [], media: [], emergencyFlag: null,
    triage: { status: 'waiting' }, evidence: { status: 'waiting' }, nearby: { status: 'waiting' }, replies: [], events: [],
  };
  c.patientId = patientKey(c.patient);
  logEvent(c, 'call', `Check-in for ${c.patient.appointment || 'appointment'}; voice call with Ava started${c.demo ? ' (demo mode)' : ''}`);
  db.cases.unshift(c);
  touch(c);
  broadcast('notify', { kind: 'intake_started', caseId: c.id, title: `${c.patient.name} started a consultation`, body: 'Live intake with Ava' });
  send(res, 201, c);
});

const INTAKE_FIELDS = ['chief_complaint', 'summary', 'onset', 'duration', 'site', 'character', 'severity', 'associated_symptoms', 'aggravating_relieving', 'medical_history', 'medications', 'allergies', 'red_flags', 'patient_concerns'];
function mergeIntake(c, patch = {}) {
  for (const k of INTAKE_FIELDS) {
    if (patch[k] === undefined || patch[k] === null || patch[k] === '') continue;
    c.intake[k] = k === 'severity' ? Math.max(0, Math.min(10, Number(patch[k]) || 0)) : String(patch[k]).slice(0, 2000);
  }
}

route('PATCH', '/api/cases/:id', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  if (b.intake) mergeIntake(c, b.intake);
  if (Array.isArray(b.transcript)) c.transcript = b.transcript.slice(-200);
  if (b.emergencyFlag && !c.emergencyFlag) {
    c.emergencyFlag = { reason: String(b.emergencyFlag.reason || 'Red flag reported'), at: new Date().toISOString() };
    broadcast('notify', { kind: 'emergency', caseId: c.id, title: `Emergency flagged: ${c.patient.name}`, body: c.emergencyFlag.reason });
    logEvent(c, 'alert', `Red flag raised by Ava: ${c.emergencyFlag.reason}`);
  }
  if (b.contact && typeof b.contact === 'object') {
    const phone = String(b.contact.phone || '').replace(/[^\d+ ()-]/g, '').trim().slice(0, 25);
    const email = String(b.contact.email || '').trim().slice(0, 120);
    if (phone) {
      const had = !!c.contact?.phone;
      c.contact = { phone, email, at: new Date().toISOString() };
      c.patient.phone = phone; if (email) c.patient.email = email;
      const id = pid(c); const cur = db.patients[id] || {};
      cur.phone = phone; if (email) cur.email = email; cur.updatedAt = new Date().toISOString(); db.patients[id] = cur;
      logEvent(c, 'contact', `${had ? 'Contact details updated' : 'Patient left contact details'}: ${phone}${email ? ' · ' + email : ''}`);
      broadcast('patient', { id });
    }
  }
  if (typeof b.clinicianNotes === 'string') {
    const text = b.clinicianNotes.trim().slice(0, 10000);
    const first = !c.clinicianNotes?.text;
    c.clinicianNotes = text ? { text, at: new Date().toISOString(), by: doctorProfile().name } : null;
    if (text) logEvent(c, 'note', `${first ? 'Consultation notes written' : 'Consultation notes updated'} by ${doctorProfile().name}`);
  }
  if (b.status && ['intake', 'new', 'triaged', 'in_review', 'replied', 'closed'].includes(b.status)) c.status = b.status;
  if (b.conversationId && !c.conversationId) { c.conversationId = String(b.conversationId).slice(0, 80); logEvent(c, 'call', `ElevenLabs conversation ${c.conversationId}`); }
  if (b.callEnded && !c.callEndedAt) {
    c.callEndedAt = new Date().toISOString();
    const secs = Math.round((new Date(c.callEndedAt) - new Date(c.createdAt)) / 1000);
    c.callSeconds = secs;
    logEvent(c, 'call', `Call ended after ${Math.floor(secs / 60)}m ${secs % 60}s${b.callEnded === 'error' ? ' (dropped)' : ''}`);
  }
  touch(c);
  send(res, 200, c);
});

route('POST', '/api/cases/:id/media', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const u = new URL(req.url, 'http://x');
  const kind = u.searchParams.get('kind') === 'video' ? 'video' : 'photo';
  const ext = (u.searchParams.get('ext') || (kind === 'video' ? 'webm' : 'jpg')).replace(/[^a-z0-9]/gi, '').slice(0, 5);
  const buf = await readBody(req);
  const mid = uid('m_');
  const file = `media/${c.id}_${mid}.${ext}`;
  fs.writeFileSync(path.join(PUBLIC, file), buf);
  const m = { id: mid, kind, url: '/' + file, bodyPart: u.searchParams.get('part') || '', note: u.searchParams.get('note') || '', createdAt: new Date().toISOString() };
  c.media.push(m);
  logEvent(c, 'media', `${kind === 'video' ? 'Video' : 'Photo'} received${m.bodyPart ? ` (${m.bodyPart})` : ''}`);
  touch(c);
  broadcast('notify', { kind: 'media', caseId: c.id, title: `${c.patient.name} sent a ${kind}`, body: m.bodyPart || 'Visual evidence' });
  send(res, 201, m);
});

route('POST', '/api/cases/:id/submit', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  if (b.intake) mergeIntake(c, b.intake);
  if (Array.isArray(b.transcript)) c.transcript = b.transcript.slice(-200);
  c.status = 'new';
  c.submittedAt = new Date().toISOString();
  if (b.source === 'self') c.source = 'self';
  logEvent(c, 'submit', c.source === 'self' ? 'Patient filled in the notes themselves (voice dictation or typing)' : b.by === 'doctor' ? 'Notes submitted by the doctor (call ended early)' : b.by === 'patient' ? 'Notes submitted when the call ended' : 'Ava submitted the notes');
  c.triage = { status: 'pending' }; c.evidence = { status: 'pending' }; c.nearby = { status: 'pending' };
  touch(c);
  broadcast('notify', { kind: 'new_case', caseId: c.id, title: `New case: ${c.patient.name}`, body: c.intake.chief_complaint || 'Case submitted' });
  send(res, 200, c);
  enrich(c); // async: triage -> nearby care, evidence in parallel
});

async function enrich(c) {
  const t0 = Date.now();
  const triageP = parallel.triage(c)
    .then((t) => { c.triage = { ...t, ms: Date.now() - t0 }; c.status = c.status === 'new' ? 'triaged' : c.status; logEvent(c, 'triage', `Priority: ${t.urgency || 'n/a'}${t.probabilities?.[t.urgency] ? ` (${Math.round(t.probabilities[t.urgency] * 100)}%)` : ''} via ${t.source === 'parallel' ? 'Parallel Decisions API' : 'demo estimate'}, ${t.citations?.length || 0} sources`); touch(c); return t; })
    .catch((e) => { console.error(e.message); c.triage = { ...parallel.demoTriage(c), status: 'done', source: 'demo', error: e.message }; touch(c); return c.triage; });
  parallel.evidence(c)
    .then((r) => { c.evidence = { ...r, ms: Date.now() - t0 }; logEvent(c, 'triage', `${r.results?.length || 0} guidance pages found (${r.source === 'parallel' ? 'Parallel Search' : 'demo'})`); touch(c); })
    .catch((e) => { console.error(e.message); c.evidence = { ...parallel.demoEvidence(c), error: e.message }; touch(c); })
    .then(() => startResearch(c));
  const t = await triageP;
  try { c.nearby = { ...(await parallel.nearby(c, t.urgency)), ms: Date.now() - t0 }; }
  catch (e) { console.error(e.message); c.nearby = { ...parallel.demoNearby(parallel.careQuery(t.urgency), c.patient.location), error: e.message }; }
  touch(c);
  if (t.urgency === 'emergency') broadcast('notify', { kind: 'emergency', caseId: c.id, title: `Triage: EMERGENCY · ${c.patient.name}`, body: c.intake.chief_complaint || '' });
}

// ---------------------------------------------------------------- research brief (Parallel Search + Extract + Responses + Task)
const researchRuns = new Map();
function startResearch(c) {
  if (researchRuns.get(c.id)) return researchRuns.get(c.id);
  const urls = [...(c.evidence?.results || []), ...(c.triage?.citations || [])].map((x) => x.url).filter((u) => u && /^https?:/.test(u));
  let last = 0;
  const update = (fields) => {
    c.research = { ...(c.research || {}), ...fields };
    const now = Date.now();
    if (now - last > 250 || fields.status === 'done') { last = now; touch(c); }
  };
  const job = research.runCaseResearch(c, update, urls)
    .then(() => logEvent(c, 'triage', `Research brief ready (${c.research.source === 'parallel' ? 'Parallel Extract, Responses and Task APIs' : 'demo'})`))
    .catch((e) => { console.error('research', e.message); update({ status: 'error', error: e.message }); })
    .finally(() => { researchRuns.delete(c.id); touch(c); });
  researchRuns.set(c.id, job);
  return job;
}
route('POST', '/api/cases/:id/research', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  if (!researchRuns.get(c.id)) { c.research = { status: 'running', steps: [] }; touch(c); startResearch(c); }
  send(res, 202, { ok: true });
});
route('POST', '/api/patients/:id/research', async (req, res, { id }) => {
  const p = patientSummary(id); if (!p) return send(res, 404, { error: 'No such patient' });
  const cur = db.patients[id] || (db.patients[id] = {});
  cur.research = { status: 'running', at: new Date().toISOString() }; save(); broadcast('patient', { id });
  send(res, 202, { ok: true });
  try { cur.research = await research.patientResearch(p); }
  catch (e) { console.error('patient research', e.message); cur.research = { status: 'error', error: e.message, at: new Date().toISOString() }; }
  save(); broadcast('patient', { id });
});

// ---------------------------------------------------------------- care navigation: teams, staff, transfers (admin + GP)
if (!db.staff) { db.staff = routing.DEFAULT_STAFF.map((s) => ({ ...s, active: true })); save(); }
{ const gp = db.staff.find((s) => s.id === 'st_khan'); if (gp && db.doctor.name) gp.name = db.doctor.name.replace(/^Dr\.?\s*/i, 'Dr '); }
for (const c of db.cases) refreshSuggestion(c);

route('GET', '/api/staff', (req, res) => send(res, 200, { teams: routing.TEAMS, staff: db.staff, loads: routing.staffLoads(db.cases) }));
route('POST', '/api/staff', async (req, res) => {
  const b = await readJson(req);
  if (!b.name || !routing.TEAMS[b.team]) return send(res, 400, { error: 'Name and a valid team are required' });
  const s = { id: uid('st_'), name: String(b.name).slice(0, 80), role: String(b.role || routing.TEAMS[b.team].label).slice(0, 80), team: b.team, active: true };
  db.staff.push(s); save(); broadcast('staff', {}); send(res, 201, s);
});
route('PATCH', '/api/staff/:id', async (req, res, { id }) => {
  const s = db.staff.find((x) => x.id === id); if (!s) return send(res, 404, { error: 'No such staff member' });
  const b = await readJson(req);
  if (b.team && routing.TEAMS[b.team]) s.team = b.team;
  if (typeof b.active === 'boolean') s.active = b.active;
  if (b.role) s.role = String(b.role).slice(0, 80);
  save(); broadcast('staff', {}); send(res, 200, s);
});

function assignCase(c, { team, staffId, note = '', priority, by = 'Admin', role = 'admin', auto = false }) {
  if (!routing.TEAMS[team]) throw new Error('Unknown team');
  let s = staffId && staffId !== 'auto' ? db.staff.find((x) => x.id === staffId) : null;
  if (staffId === 'auto') { const loads = routing.staffLoads(db.cases); s = db.staff.filter((x) => x.team === (team === 'urgent_care' ? 'duty_gp' : team) && x.active !== false).sort((a, b) => (loads[a.id] || 0) - (loads[b.id] || 0))[0] || null; }
  const prev = c.assignment || null;
  c.assignment = { team, teamLabel: routing.TEAMS[team].label, staffId: s?.id || null, staffName: s?.name || null, staffRole: s?.role || null, note: String(note).slice(0, 500), priority: ['urgent', 'soon', 'routine'].includes(priority) ? priority : (prev?.priority || null), by, role, auto, at: new Date().toISOString() };
  (c.routing ||= []).push({ at: c.assignment.at, by, role, auto, from: prev ? { team: prev.team, staffName: prev.staffName } : null, to: { team, staffName: s?.name || null }, note: c.assignment.note });
  const toText = `${routing.TEAMS[team].label}${s ? ` · ${s.name}` : ''}`;
  logEvent(c, 'transfer', `${prev ? 'Transferred' : 'Assigned'} to ${toText} by ${by}${auto ? ' (auto-route)' : ''}${note ? `: "${note}"` : ''}`);
  touch(c);
  broadcast('notify', { kind: 'transfer', caseId: c.id, title: `${c.patient.name} → ${toText}`, body: note || c.intake?.chief_complaint || '' });
}
route('POST', '/api/cases/:id/assign', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  try { assignCase(c, b); send(res, 200, c); } catch (e) { send(res, 400, { error: e.message }); }
});
route('POST', '/api/admin/auto-route', async (req, res) => {
  const b = await readJson(req);
  const open = db.cases.filter((c) => !c.assignment && c.status !== 'intake' && !['replied', 'closed'].includes(c.status));
  for (const c of open) { refreshSuggestion(c); const s = c.suggestedRoute; if (s) assignCase(c, { team: s.team, staffId: s.staffId, note: s.why, by: b.by || 'Admin', role: 'admin', auto: true }); }
  send(res, 200, { routed: open.length });
});

// Patient-facing view of their own record: no triage maths, research or staff-only notes.
route('GET', '/api/me/:id', (req, res, { id }) => {
  const p = patientSummary(id); if (!p) return send(res, 404, { error: 'No record yet' });
  const pub = (c) => ({
    id: c.id, createdAt: c.createdAt, status: c.status,
    complaint: c.intake?.chief_complaint || '', intake: { onset: c.intake?.onset, severity: c.intake?.severity, allergies: c.intake?.allergies, medications: c.intake?.medications, medical_history: c.intake?.medical_history },
    urgency: c.triage?.status === 'done' ? (c.emergencyFlag ? 'emergency' : c.triage.urgency) : null,
    with: c.assignment ? { team: c.assignment.teamLabel, icon: routing.TEAMS[c.assignment.team]?.icon, sla: routing.TEAMS[c.assignment.team]?.sla, name: c.assignment.staffName, role: c.assignment.staffRole, at: c.assignment.at } : null,
    media: (c.media || []).map((m) => ({ url: m.url, kind: m.kind, bodyPart: m.bodyPart })),
    replies: (c.replies || []).filter((r) => r.status === 'ready').map((r) => ({ id: r.id, text: r.text, videoUrl: r.dubbedVideoUrl || r.videoUrl, audioUrl: r.audioUrl, at: r.createdAt || r.at })),
    booked: c.booked || null,
    prescriptions: (c.prescriptions || []).map((r) => ({ id: r.id, at: r.at, by: r.by, pharmacy: r.pharmacy, items: r.items, doc: `/api/docs/${c.id}/${r.id}` })),
    referrals: (c.referrals || []).map((r) => ({ id: r.id, at: r.at, specialty: r.specialty, urgency: clinical.REFERRAL_URGENCY[r.urgency], doc: `/api/docs/${c.id}/${r.id}` })),
    fitNotes: (c.fitNotes || []).map((f) => ({ id: f.id, at: f.at, from: f.from, to: f.to, fit: f.fit, doc: `/api/docs/${c.id}/${f.id}` })),
    outcome: c.outcome ? { label: c.outcome.label, safetyNet: c.outcome.safetyNet, followUp: c.outcome.followUp, at: c.outcome.at } : null,
  });
  send(res, 200, {
    id, name: p.name, age: p.age, sex: p.sex, location: p.location,
    contact: { phone: p.admin?.phone || p.phone || '', email: p.admin?.email || p.email || '' },
    health: p.health, visits: p.visits, firstSeen: p.firstSeen,
    cases: p.cases.map(pub),
    appointments: appointmentsFor(id).items.filter((a) => a.kind === 'booked'),
  });
});

route('POST', '/api/cases/:id/retriage', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  c.triage = { status: 'pending' }; c.evidence = { status: 'pending' }; c.nearby = { status: 'pending' };
  touch(c); send(res, 200, c); enrich(c);
});

// ---------------------------------------------------------------- doctor video reply
route('POST', '/api/cases/:id/reply', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  const text = String(b.text || '').trim().slice(0, 1200);
  if (!text) return send(res, 400, { error: 'Write a message first' });
  const C = cfg();
  const mode = C.elevenKey && C.veedKey ? 'veed' : C.elevenKey ? 'audio' : 'fallback';
  const dubTo = b.translate && c.patient.language !== 'en' ? c.patient.language : null;
  const reply = {
    id: uid('r_'), text, createdAt: new Date().toISOString(), status: 'processing', kind: mode,
    language: dubTo || 'en', resolution: C.veedResolution, steps: [],
    estSeconds: Math.max(3, Math.round(text.split(/\s+/).length / 2.6)),
  };
  reply.estCost = mode === 'veed' ? veed.estimateCost(reply.estSeconds, C.veedResolution, !!dubTo) : 0;
  const plan = mode === 'veed'
    ? [['voice', `Speaking in ${doctorProfile().voiceCloned ? "the doctor's cloned voice" : "the doctor's voice"} · ElevenLabs`], ['host', 'Preparing media'], ['face', 'Animating the doctor · VEED Fabric 1.0'], ...(dubTo ? [['dub', `Dubbing into ${LANGUAGES[dubTo]} · VEED Dubbing`]] : []), ['deliver', 'Delivering to patient']]
    : mode === 'audio'
      ? [['voice', "Speaking in the doctor's voice · ElevenLabs"], ['deliver', 'Delivering to patient (no VEED key: audio + photo)']]
      : [['voice', 'Preparing message (demo mode, no API keys)'], ['deliver', 'Delivering to patient']];
  reply.steps = plan.map(([key, label]) => ({ key, label, status: 'pending' }));
  c.replies.push(reply);
  c.status = 'in_review';
  logEvent(c, 'reply', `Video message requested (${mode === 'veed' ? `VEED ${C.veedResolution}` : mode})${dubTo ? `, dubbed to ${LANGUAGES[dubTo]}` : ''}`);
  touch(c);
  send(res, 202, reply);
  runReply(c, reply, { mode, dubTo }).catch((e) => {
    console.error('reply failed:', e.message);
    reply.status = 'error'; reply.error = e.message;
    logEvent(c, 'error', `Video message failed: ${e.message.slice(0, 140)}`);
    const cur = reply.steps.find((s) => s.status === 'running'); if (cur) cur.status = 'error';
    touch(c);
  });
});

async function runReply(c, reply, { mode, dubTo }) {
  const C = cfg();
  const doc = doctorProfile();
  const step = async (key, fn) => {
    const s = reply.steps.find((x) => x.key === key);
    s.status = 'running'; s.startedAt = Date.now(); touch(c);
    const out = await fn(s);
    s.status = 'done'; s.ms = Date.now() - s.startedAt; touch(c);
    return out;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  if (mode === 'fallback') {
    await step('voice', () => sleep(1400));
    await step('deliver', () => sleep(600));
  } else {
    const audioRel = `media/reply_${reply.id}.mp3`;
    await step('voice', async () => {
      const audio = await eleven.tts(reply.text, doc.voiceId);
      fs.writeFileSync(path.join(PUBLIC, audioRel), audio);
      reply.audioUrl = '/' + audioRel;
    });
    if (mode === 'veed') {
      let imageUrl = C.defaultFaceUrl;
      await step('host', async () => { if (db.doctor.photo) imageUrl = await publicUrlFor(db.doctor.photo); });
      let veedVideoUrl = null, lastErr = null;
      const tried = [];
      try {
        await step('face', async (s) => {
          for await (const cand of candidateUrls(audioRel)) {
            tried.push(cand.host);
            console.log(`  VEED inputs → image: ${imageUrl}\n                audio: ${cand.url} (${cand.host})`);
            try {
              const job = await veed.fabric.submit({ image_url: imageUrl, audio_url: cand.url, resolution: C.veedResolution });
              reply.fabricJobId = job.job_id;
              const done = job.status === 'COMPLETED' ? job : await veed.waitFor(veed.fabric, job.job_id, { onTick: (_, ms) => { s.elapsed = ms; touch(c); } });
              veedVideoUrl = done.result?.video?.url;
              if (!veedVideoUrl) throw new Error('VEED finished without a video URL');
              reply.creditsCharged = done.credits_charged;
              break;
            } catch (e) {
              lastErr = e;
              console.log(`  VEED rejected audio from ${cand.host}: ${e.message}`);
              if (!/input_validation|transload_failed|invalid_file/i.test(e.message)) throw e;
              s.label = `Animating the doctor · VEED Fabric 1.0 (retrying with another host)`; touch(c);
            }
          }
          if (!veedVideoUrl) throw lastErr || new Error('No media host was reachable');
          const rel = `media/reply_${reply.id}.mp4`;
          await veed.download(veedVideoUrl, path.join(PUBLIC, rel));
          reply.videoUrl = '/' + rel;
        });
      } catch (e) {
        // Never dead-end the demo: deliver the doctor's voice message instead of the video.
        const s = reply.steps.find((x) => x.key === 'face');
        s.status = 'error'; s.label = 'VEED video unavailable, sending as a voice message';
        reply.kind = 'audio'; reply.videoError = `${e.message}${tried.length ? ` (tried: ${tried.join(', ')})` : ''}`;
        for (const x of reply.steps) if (x.key === 'dub') { x.status = 'error'; x.label = 'Dubbing skipped (no video)'; }
        logEvent(c, 'error', `VEED failed (${reply.videoError.slice(0, 160)}); sent as a voice message`);
        console.log(`  VEED failed after ${tried.length} attempt(s); delivering audio instead.`);
        touch(c);
      }
      if (dubTo && veedVideoUrl) {
        await step('dub', async (s) => {
          const job = await veed.dubbing.submit({ video_url: veedVideoUrl, source_language: 'en', target_language: dubTo });
          const done = job.status === 'COMPLETED' ? job : await veed.waitFor(veed.dubbing, job.job_id, { onTick: (_, ms) => { s.elapsed = ms; touch(c); } });
          const url = done.result?.video?.url;
          if (!url) throw new Error('Dubbing finished without a video URL');
          const rel = `media/reply_${reply.id}_${dubTo}.mp4`;
          await veed.download(url, path.join(PUBLIC, rel));
          reply.dubbedVideoUrl = '/' + rel;
        });
      }
    }
    await step('deliver', () => sleep(300));
  }
  reply.status = 'ready';
  reply.readyAt = new Date().toISOString();
  logEvent(c, 'reply', `Video message delivered to patient${reply.creditsCharged ? ` (${reply.creditsCharged} VEED credits)` : ''}`);
  c.status = 'replied';
  touch(c);
  broadcast('notify', { kind: 'reply_ready', caseId: c.id, title: `${doc.name} replied`, body: reply.text.slice(0, 80) });
}

// ---------------------------------------------------------------- patients (profiles, history, call logs)
const NONE = /^(none|no known|nkda|nil|n\/a|no\b)/i;
function syntheticEvents(c) {
  const ev = [{ t: c.createdAt, type: 'call', text: 'Voice call with Ava started' }];
  for (const m of c.media || []) ev.push({ t: m.createdAt, type: 'media', text: `Photo received${m.bodyPart ? ` (${m.bodyPart})` : ''}` });
  if (c.submittedAt) ev.push({ t: c.submittedAt, type: 'submit', text: 'Notes submitted' });
  if (c.triage?.urgency) ev.push({ t: c.submittedAt || c.createdAt, type: 'triage', text: `Priority: ${c.triage.urgency}` });
  for (const r of c.replies || []) ev.push({ t: r.createdAt, type: 'reply', text: `Video message ${r.status === 'ready' ? 'delivered' : r.status}` });
  return ev;
}
function patientSummary(id) {
  const cases = db.cases.filter((c) => pid(c) === id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (!cases.length) return null;
  const latest = cases[0];
  const uniq = (arr) => [...new Map(arr.filter(Boolean).map((x) => [String(x.v).toLowerCase(), x])).values()];
  const pick = (k) => uniq(cases.map((c) => (c.intake?.[k] && !NONE.test(String(c.intake[k]).trim()) ? { v: c.intake[k], case: c.id, t: c.createdAt } : null)));
  return {
    id, ...latest.patient, patientId: id,
    admin: db.patients[id] || {},
    research: db.patients[id]?.research || null,
    firstSeen: cases[cases.length - 1].createdAt, lastSeen: latest.createdAt,
    visits: cases.length,
    lastComplaint: latest.intake?.chief_complaint || '',
    lastUrgency: cases.find((c) => c.triage?.urgency)?.triage.urgency || null,
    photos: cases.reduce((n, c) => n + (c.media?.length || 0), 0),
    health: { allergies: pick('allergies'), conditions: pick('medical_history'), medications: pick('medications') },
    cases,
    events: cases.flatMap((c) => (c.events?.length ? c.events : syntheticEvents(c)).map((e) => ({ ...e, caseId: c.id }))).sort((a, b) => new Date(b.t) - new Date(a.t)),
  };
}
route('GET', '/api/patients', (req, res) => {
  const ids = [...new Set(db.cases.map(pid))];
  send(res, 200, ids.map((id) => { const s = patientSummary(id); delete s.cases; delete s.events; return s; }).sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen)));
});
route('GET', '/api/patients/:id', (req, res, { id }) => { const s = patientSummary(id); s ? send(res, 200, s) : send(res, 404, { error: 'No such patient' }); });
// ---------- appointments (booked by the GP) + check-in history
const APPT_MODES = { in_person: 'In person', phone: 'Phone call', video: 'Video call' };
function appointmentsFor(id) {
  const booked = (db.patients[id]?.appointments || []).map((a) => ({ ...a, kind: 'booked' }));
  const checkins = db.cases.filter((c) => pid(c) === id).map((c) => ({
    id: c.id, kind: 'checkin', at: c.createdAt, caseId: c.id, slot: c.patient?.appointment || '',
    reason: c.intake?.chief_complaint || '', urgency: c.emergencyFlag ? 'emergency' : c.triage?.urgency || null, status: 'completed',
  }));
  const all = [...booked, ...checkins].sort((a, b) => new Date(b.at) - new Date(a.at));
  // "Clear history" hides past entries from the list; the clinical records themselves are kept.
  const cleared = db.patients[id]?.historyClearedAt;
  const now = Date.now() - 30 * 60000;
  const isUpcoming = (a) => a.kind === 'booked' && a.status === 'booked' && new Date(a.at).getTime() >= now;
  const items = cleared ? all.filter((a) => isUpcoming(a) || new Date(a.at) > new Date(cleared)) : all;
  return { modes: APPT_MODES, items, clearedAt: cleared || null, hidden: all.length - items.length };
}
route('POST', '/api/patients/:id/history/clear', async (req, res, { id }) => {
  id = decodeURIComponent(id);
  const b = await readJson(req);
  const cur = db.patients[id] || {};
  if (b.undo) delete cur.historyClearedAt; else cur.historyClearedAt = new Date().toISOString();
  db.patients[id] = cur; save();
  broadcast('patient', { id });
  send(res, 200, appointmentsFor(id));
});
route('GET', '/api/patients/:id/appointments', (req, res, { id }) => send(res, 200, appointmentsFor(decodeURIComponent(id))));
route('POST', '/api/patients/:id/appointments', async (req, res, { id }) => {
  id = decodeURIComponent(id);
  const b = await readJson(req);
  const at = new Date(b.at);
  if (isNaN(at)) return send(res, 400, { error: 'Pick a date and time.' });
  const appt = {
    id: uid('ap_'), at: at.toISOString(),
    mode: APPT_MODES[b.mode] ? b.mode : 'in_person', duration: Math.max(5, Math.min(60, Number(b.duration) || 10)),
    reason: String(b.reason || '').slice(0, 200), notes: String(b.notes || '').slice(0, 1000),
    caseId: b.caseId || null, status: 'booked', by: doctorProfile().name, createdAt: new Date().toISOString(),
  };
  const cur = db.patients[id] || {};
  (cur.appointments ||= []).push(appt);
  db.patients[id] = cur;
  const label = `${APPT_MODES[appt.mode]} booked for ${at.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })}`;
  const c = appt.caseId && getCase(appt.caseId);
  if (c) { c.booked = appt; logEvent(c, 'appointment', `${label} by ${appt.by}`); touch(c); } else save();
  broadcast('patient', { id });
  send(res, 200, { appointment: appt, ...appointmentsFor(id) });
});
route('POST', '/api/patients/:id/appointments/:aid', async (req, res, { id, aid }) => {
  id = decodeURIComponent(id);
  const b = await readJson(req);
  const a = (db.patients[id]?.appointments || []).find((x) => x.id === aid);
  if (!a) return send(res, 404, { error: 'No such appointment' });
  if (['booked', 'completed', 'cancelled', 'missed'].includes(b.status)) { a.status = b.status; a.updatedAt = new Date().toISOString(); }
  const c = a.caseId && getCase(a.caseId);
  if (c) { if (c.booked?.id === a.id) c.booked = { ...a }; logEvent(c, 'appointment', `Appointment ${a.status}`); touch(c); } else save();
  broadcast('patient', { id });
  send(res, 200, appointmentsFor(id));
});

route('POST', '/api/patients/:id/admin', async (req, res, { id }) => {
  const b = await readJson(req);
  const allowed = ['nhsNumber', 'dob', 'phone', 'email', 'gp', 'notes', 'flags'];
  const cur = db.patients[id] || {};
  for (const k of allowed) if (b[k] !== undefined) cur[k] = String(b[k]).slice(0, k === 'notes' ? 4000 : 200);
  cur.updatedAt = new Date().toISOString();
  db.patients[id] = cur; save();
  broadcast('patient', { id });
  send(res, 200, cur);
});

// ---------------------------------------------------------------- doctor profile + AI twin
route('GET', '/api/doctor', (req, res) => send(res, 200, doctorProfile()));
route('POST', '/api/doctor/profile', async (req, res) => {
  const b = await readJson(req);
  if (b.name) db.doctor.name = String(b.name).slice(0, 80);
  if (b.title) db.doctor.title = String(b.title).slice(0, 80);
  if (b.resetVoice) delete db.doctor.voiceId;
  if (b.resetPhoto) delete db.doctor.photo;
  save(); send(res, 200, doctorProfile());
});
route('POST', '/api/doctor/photo', async (req, res) => {
  const buf = await readBody(req, 15 * 1024 * 1024);
  const ext = (req.headers['content-type'] || '').includes('png') ? 'png' : 'jpg';
  const rel = `media/doctor_${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(PUBLIC, rel), buf);
  db.doctor.photo = rel; save();
  send(res, 200, doctorProfile());
});
route('POST', '/api/doctor/voice', async (req, res) => {
  const buf = await readBody(req, 25 * 1024 * 1024);
  const mime = req.headers['content-type'] || 'audio/webm';
  const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const rel = `media/doctor_voice_${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(PUBLIC, rel), buf);
  if (!cfg().elevenKey) return send(res, 200, { ...doctorProfile(), warning: 'Saved the sample, but no ELEVENLABS_API_KEY is set, so no clone was made.' });
  try {
    db.doctor.voiceId = await eleven.cloneVoice(`${doctorProfile().name} (Nura Health twin)`, buf, mime, `sample.${ext}`);
    save(); send(res, 200, doctorProfile());
  } catch (e) { send(res, 502, { error: e.message }); }
});

// Ava's voice for the guided questions on the self-service form (cached: the same questions repeat).
const ttsCache = new Map();
route('POST', '/api/tts', async (req, res) => {
  const c = cfg();
  if (!c.elevenKey) return send(res, 501, { error: 'Set ELEVENLABS_API_KEY for Ava\'s voice.' });
  const { text } = await readJson(req);
  const t = String(text || '').trim().slice(0, 600);
  if (!t) return send(res, 400, { error: 'No text.' });
  try {
    let buf = ttsCache.get(t);
    if (!buf) {
      buf = await eleven.tts(t, c.nurseVoiceId, c.nurseTtsModel);
      if (ttsCache.size > 300) ttsCache.delete(ttsCache.keys().next().value);
      ttsCache.set(t, buf);
    }
    send(res, 200, buf, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=3600' });
  } catch (e) { send(res, 502, { error: e.message }); }
});

// Dictation fallback for browsers without the Web Speech API (e.g. Firefox): ElevenLabs Scribe.
route('POST', '/api/stt', async (req, res) => {
  if (!cfg().elevenKey) return send(res, 501, { error: 'Set ELEVENLABS_API_KEY to enable server dictation.' });
  const buf = await readBody(req, 15 * 1024 * 1024);
  if (!buf.length) return send(res, 400, { error: 'No audio received.' });
  try {
    const u = new URL(req.url, 'http://x');
    send(res, 200, { text: await eleven.stt(buf, req.headers['content-type'] || 'audio/webm', u.searchParams.get('lang') || undefined) });
  } catch (e) { send(res, 502, { error: e.message }); }
});


// ---------------------------------------------------------------- clinical tools (obs/NEWS2, prescribing, referrals, fit notes, outcome)
const PRACTICE = { name: 'Nura Health Clinic', address: 'Shoreditch, London', phone: '020 7946 0000', ods: 'F00001' };
const clip = (v, n = 400) => String(v ?? '').trim().slice(0, n);
route('GET', '/api/formulary', (req, res) => send(res, 200, { formulary: clinical.FORMULARY, specialties: clinical.SPECIALTIES, urgency: clinical.REFERRAL_URGENCY, outcomes: clinical.OUTCOMES }));
route('POST', '/api/news2', async (req, res) => send(res, 200, clinical.news2(await readJson(req))));
route('POST', '/api/cases/:id/obs', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  const keys = ['rr', 'spo2', 'sbp', 'dbp', 'hr', 'temp', 'weight', 'height', 'glucose', 'peakflow'];
  const o = { id: uid('ob_'), at: new Date().toISOString(), by: doctorProfile().name, source: b.source === 'home' ? 'home' : 'clinic', o2: !!b.o2, avpu: ['A', 'C', 'V', 'P', 'U'].includes(b.avpu) ? b.avpu : '' };
  for (const k of keys) if (b[k] !== '' && b[k] !== undefined && b[k] !== null && !isNaN(+b[k])) o[k] = +b[k];
  if (o.weight && o.height) o.bmi = Math.round((o.weight / (o.height / 100) ** 2) * 10) / 10;
  o.news2 = clinical.news2(o);
  (c.observations ||= []).unshift(o);
  logEvent(c, 'clinical', `Observations recorded (${o.source}): NEWS2 ${o.news2.total}${o.news2.complete ? '' : ' (partial)'}, ${o.news2.risk} risk`);
  if (o.news2.total >= 5) broadcast('notify', { caseId: c.id, title: `NEWS2 ${o.news2.total}: ${c.patient.name}`, body: o.news2.action, kind: 'emergency' });
  touch(c); send(res, 200, o);
});
route('POST', '/api/cases/:id/prescriptions', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  const items = (b.items || []).filter((x) => x?.drug).slice(0, 8).map((x) => ({ drug: clip(x.drug, 120), directions: clip(x.directions, 200), duration: clip(x.duration, 40), quantity: clip(x.quantity, 40) }));
  if (!items.length) return send(res, 400, { error: 'Add at least one medicine' });
  const warnings = clinical.checkPrescription(items, c.intake || {});
  if (warnings.length && !b.override) return send(res, 409, { error: 'Safety check needs review', warnings });
  const rx = { id: uid('rx_'), kind: 'prescription', items, pharmacy: clip(b.pharmacy, 160), warnings, by: doctorProfile().name, at: new Date().toISOString(), status: 'issued' };
  (c.prescriptions ||= []).unshift(rx);
  logEvent(c, 'clinical', `Prescription issued: ${items.map((x) => x.drug).join(', ')}${warnings.length ? ` (${warnings.length} warning${warnings.length > 1 ? 's' : ''} acknowledged)` : ''}`);
  touch(c); send(res, 200, rx);
});
route('POST', '/api/cases/:id/rxcheck', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req); send(res, 200, { warnings: clinical.checkPrescription((b.items || []).filter((x) => x?.drug), c.intake || {}) });
});
route('POST', '/api/cases/:id/referrals', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  if (!b.specialty || !b.reason) return send(res, 400, { error: 'Pick a specialty and give a reason' });
  const urgency = clinical.REFERRAL_URGENCY[b.urgency] ? b.urgency : 'routine';
  const r = { id: uid('rf_'), kind: 'referral', specialty: clip(b.specialty, 80), urgency, reason: clip(b.reason, 600), details: clip(b.details, 2000), obs: clip(b.obs, 600), question: clip(b.question, 400), by: doctorProfile().name, at: new Date().toISOString(), status: 'sent' };
  (c.referrals ||= []).unshift(r);
  logEvent(c, 'clinical', `Referral sent: ${r.specialty} (${clinical.REFERRAL_URGENCY[urgency]})`);
  touch(c); send(res, 200, r);
});
route('POST', '/api/cases/:id/fitnote', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  if (!b.condition || !b.from || !b.to) return send(res, 400, { error: 'Condition and dates are needed' });
  if (new Date(b.to) < new Date(b.from)) return send(res, 400, { error: 'The end date is before the start date' });
  const f = { id: uid('fn_'), kind: 'fitnote', condition: clip(b.condition, 200), fit: b.fit === 'may_be_fit' ? 'may_be_fit' : 'not_fit', adjustments: (b.adjustments || []).filter((x) => ['phased', 'hours', 'duties', 'adaptations'].includes(x)), comments: clip(b.comments, 600), from: b.from, to: b.to, assessed: new Date().toISOString(), method: clip(b.method || 'remote consultation', 60), reassess: !!b.reassess, by: doctorProfile().name, at: new Date().toISOString() };
  (c.fitNotes ||= []).unshift(f);
  logEvent(c, 'clinical', `Fit note issued: ${f.fit === 'not_fit' ? 'not fit for work' : 'may be fit for work'} ${f.from} to ${f.to}`);
  touch(c); send(res, 200, f);
});
route('POST', '/api/cases/:id/outcome', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  const b = await readJson(req);
  if (!clinical.OUTCOMES[b.outcome]) return send(res, 400, { error: 'Pick an outcome' });
  c.outcome = { outcome: b.outcome, label: clinical.OUTCOMES[b.outcome], problem: clip(b.problem, 160), safetyNet: clip(b.safetyNet, 800), followUp: clip(b.followUp, 60), by: doctorProfile().name, at: new Date().toISOString() };
  if (b.close) { c.status = 'closed'; c.closedAt = c.outcome.at; }
  logEvent(c, 'clinical', `Outcome: ${c.outcome.label}${c.outcome.problem ? ` · ${c.outcome.problem}` : ''}${b.close ? ' · request closed' : ''}`);
  touch(c); send(res, 200, c.outcome);
});
route('POST', '/api/cases/:id/reopen', async (req, res, { id }) => {
  const c = getCase(id); if (!c) return send(res, 404, { error: 'No such case' });
  c.status = c.replies?.length ? 'replied' : 'triaged'; delete c.closedAt;
  logEvent(c, 'clinical', `Request reopened by ${doctorProfile().name}`);
  touch(c); send(res, 200, { ok: true });
});
route('GET', '/api/docs/:caseId/:docId', (req, res, { caseId, docId }) => {
  const c = getCase(caseId); if (!c) return send(res, 404, { error: 'No such case' });
  const doc = [...(c.prescriptions || []), ...(c.referrals || []), ...(c.fitNotes || [])].find((d) => d.id === docId);
  if (!doc) return send(res, 404, { error: 'No such document' });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(clinical.renderDoc(c, doc, PRACTICE, doctorProfile()));
});

route('POST', '/api/reset', (req, res) => { db.cases = cfg().seed ? seedCases() : []; db.cases.forEach(refreshSuggestion); save(); broadcast('reset', {}); send(res, 200, { ok: true }); });

// ---------------------------------------------------------------- server
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = u.pathname.match(r.re);
        if (!m) continue;
        const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        return await r.handler(req, res, params);
      }
      return send(res, 404, { error: 'Unknown API route' });
    }
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, u.pathname);
    send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: e.message });
  }
});

const C = cfg();
server.listen(C.port, () => {
  const tick = (b) => (b ? '\x1b[32m✓\x1b[0m' : '\x1b[33m–\x1b[0m');
  console.log(`\n  ${C.appName} is running\n`);
  console.log(`  Patient app      http://localhost:${C.port}/patient`);
  console.log(`  Doctor dashboard http://localhost:${C.port}/doctor\n`);
  console.log(`  ${tick(C.elevenKey)} ElevenLabs key   ${tick(C.agentId)} Voice agent   ${tick(C.parallelKey)} Parallel   ${tick(C.veedKey)} VEED   ${tick(C.publicBaseUrl)} Public URL`);
  if (!C.agentId) console.log('  Patient app will run the scripted demo until ELEVENLABS_AGENT_ID is set (npm run setup-agent).');
  console.log('');
});
