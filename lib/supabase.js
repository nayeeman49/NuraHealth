// Supabase persistence for Nura Health. Zero dependencies: talks to PostgREST + Storage over fetch.
// Enabled when SUPABASE_URL and SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) are set in .env.
// The secret key bypasses Row Level Security, so it must only ever be used here, on the server.
import fs from 'node:fs';
import path from 'node:path';

export const BUCKET = 'firstlook-media';
const baseUrl = () => (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const key = () => (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
export const enabled = () => !!(baseUrl() && key());

const authHeaders = (extra = {}) => ({ apikey: key(), Authorization: `Bearer ${key()}`, ...extra });

async function rest(method, pathAndQuery, body, prefer) {
  const headers = authHeaders({ 'Content-Type': 'application/json' });
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${baseUrl()}/rest/v1/${pathAndQuery}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${method} ${pathAndQuery.split('?')[0]} → ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

export async function selectAll(table, columns = '*', order = '') {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = await rest('GET', `${table}?select=${columns}${order ? `&order=${order}` : ''}&limit=1000&offset=${from}`);
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

const dedupe = (rows, pk) => [...new Map(rows.map((r) => [r[pk], r])).values()];
export async function upsert(table, rows, pk = 'id') {
  rows = dedupe(rows, pk);
  for (let i = 0; i < rows.length; i += 200) {
    await rest('POST', `${table}?on_conflict=${pk}`, rows.slice(i, i + 200), 'resolution=merge-duplicates,return=minimal');
  }
}

const inList = (ids) => `(${ids.map((id) => `"${encodeURIComponent(String(id).replace(/"/g, ''))}"`).join(',')})`;
export async function remove(table, ids, pk = 'id') {
  for (let i = 0; i < ids.length; i += 100) await rest('DELETE', `${table}?${pk}=in.${inList(ids.slice(i, i + 100))}`);
}

// ---------------------------------------------------------------- storage
export async function listObjects(prefix) {
  const names = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${baseUrl()}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefix, limit: 1000, offset }),
    });
    if (!res.ok) throw new Error(`Supabase storage list → ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const items = await res.json();
    names.push(...items.filter((x) => x.id).map((x) => `${prefix}/${x.name}`));
    if (items.length < 1000) return names;
  }
}

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', webm: 'video/webm', mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg' };
export async function uploadFile(objectPath, absFile) {
  const ext = path.extname(absFile).slice(1).toLowerCase();
  const res = await fetch(`${baseUrl()}/storage/v1/object/${BUCKET}/${objectPath.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': MIME[ext] || 'application/octet-stream', 'x-upsert': 'true' }),
    body: fs.readFileSync(absFile),
  });
  if (!res.ok) throw new Error(`Supabase upload ${objectPath} → ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// ---------------------------------------------------------------- app objects → table rows
const iso = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toISOString() : null; };
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : null);
const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
const str = (v) => (v === undefined || v === null || v === '' ? null : String(v));
const rel = (url) => (typeof url === 'string' && url.startsWith('/media/') ? url.slice(1) : null);

export function toRows(db, pid) {
  const now = new Date().toISOString();
  const latestCase = {};
  for (const c of db.cases) {
    const id = pid(c);
    if (!latestCase[id] || new Date(c.createdAt) > new Date(latestCase[id].createdAt)) latestCase[id] = c;
  }
  const patientIds = new Set([...Object.keys(db.patients || {}), ...Object.keys(latestCase)]);

  const patients = [...patientIds].map((id) => {
    const p = latestCase[id]?.patient || {};
    const a = db.patients?.[id] || {};
    return {
      id, full_name: str(a.name || p.name), age: str(a.age ?? p.age), sex: str(a.sex || p.sex),
      dob: isoDate(a.dob || p.dob), nhs_number: str(a.nhsNumber || p.nhsNumber),
      phone: str(a.phone || p.phone), email: str(a.email || p.email),
      language: str(p.languageName || p.language), location: str(p.location),
      data: a,
    };
  });

  const appointments = [];
  for (const [patient_id, a] of Object.entries(db.patients || {})) {
    for (const ap of a.appointments || []) {
      if (!ap?.id) continue;
      appointments.push({
        id: ap.id, patient_id, case_id: str(ap.caseId), starts_at: iso(ap.at), mode: str(ap.mode),
        duration_min: num(ap.duration), reason: str(ap.reason), notes: str(ap.notes), status: str(ap.status),
        booked_by: str(ap.by), data: ap, created_at: iso(ap.createdAt) || now,
      });
    }
  }

  const cases = []; const media = []; const messages = [];
  for (const c of db.cases) {
    cases.push({
      id: c.id, patient_id: pid(c), status: str(c.status), demo: !!c.demo,
      urgency: str(c.triage?.urgency), red_flag_probability: num(c.triage?.redFlagProbability),
      specialty: str(c.triage?.specialty), chief_complaint: str(c.intake?.chief_complaint),
      assigned_to: str(c.assignment?.staffName || c.assignment?.teamLabel),
      data: c, created_at: iso(c.createdAt) || now,
    });
    for (const m of c.media || []) {
      if (!m?.id) continue;
      media.push({ id: m.id, case_id: c.id, kind: str(m.kind), body_part: str(m.bodyPart), note: str(m.note), local_url: str(m.url), storage_path: rel(m.url), created_at: iso(m.createdAt) || now });
    }
    for (const r of c.replies || []) {
      if (!r?.id) continue;
      messages.push({ id: r.id, case_id: c.id, kind: str(r.kind), status: str(r.status), language: str(r.language), body: str(r.text), audio_url: str(r.audioUrl), video_url: str(r.videoUrl), data: r, created_at: iso(r.createdAt) || now });
    }
  }

  const staff = (db.staff || []).map((s) => ({ id: s.id, name: str(s.name), role: str(s.role), team: str(s.team), active: s.active !== false, data: s }));
  const settings = [
    { key: 'doctor', value: db.doctor || {} },
    { key: 'staff_order', value: (db.staff || []).map((s) => s.id) },
  ];

  // Files the app serves from public/media that should be backed up to the private bucket.
  const files = new Set();
  for (const m of media) if (m.storage_path) files.add(m.storage_path);
  for (const r of messages) { for (const u of [r.audio_url, r.video_url]) { const p = rel(u); if (p) files.add(p); } }
  if (db.doctor?.photo && String(db.doctor.photo).startsWith('media/')) files.add(db.doctor.photo);

  return { patients, cases, appointments, media, messages, staff, settings, files: [...files] };
}
