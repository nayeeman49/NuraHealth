// Nura Health data store.
// The app works on an in-memory `db` object. On every save() it is:
//   1. written to ./data/*.json (local backup, works with no setup), and
//   2. synced to Supabase when SUPABASE_URL + SUPABASE_SECRET_KEY are set (see lib/supabase.js).
// On startup the data is loaded from Supabase if it is configured, otherwise from ./data.
import fs from 'node:fs';
import path from 'node:path';
import * as sb from './supabase.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const CASES_FILE = path.join(DATA_DIR, 'cases.json');
const DOCTOR_FILE = path.join(DATA_DIR, 'doctor.json');
const PATIENTS_FILE = path.join(DATA_DIR, 'patients.json');
const STAFF_FILE = path.join(DATA_DIR, 'staff.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

export const db = {
  cases: readJson(CASES_FILE, []),
  doctor: readJson(DOCTOR_FILE, {}),
  patients: readJson(PATIENTS_FILE, {}), // admin details per patient id
  staff: readJson(STAFF_FILE, null), // practice team (seeded from lib/routing.js on first run)
};

// ---------------------------------------------------------------- Supabase
// mode: 'local' (no keys) · 'supabase' (loaded + syncing) · 'error' (keys set but unreachable: local only this run)
export const storage = { mode: 'local', lastSyncAt: null, lastError: null };
const synced = new Map(); // "table:id" -> JSON of the row as last written to Supabase
const uploaded = new Set(); // object paths already in the bucket
const TABLES = [['patients', 'id'], ['cases', 'id'], ['appointments', 'id'], ['media', 'id'], ['messages', 'id'], ['staff', 'id'], ['settings', 'key']];
const DELETABLE = new Set(['cases', 'appointments', 'media', 'messages', 'staff']);

function remember(rows) {
  for (const [table, pk] of TABLES) for (const r of rows[table]) synced.set(`${table}:${r[pk]}`, JSON.stringify(r));
}

async function loadFromSupabase() {
  const [cases, patients, staff, settings] = await Promise.all([
    sb.selectAll('cases', 'data', 'created_at.desc'),
    sb.selectAll('patients', 'id,data'),
    sb.selectAll('staff', 'id,data'),
    sb.selectAll('settings', 'key,value'),
  ]);
  try { for (const p of await sb.listObjects('media')) uploaded.add(p); } catch (e) { console.warn('[supabase] could not list bucket:', e.message); }

  if (!cases.length && !patients.length && !staff.length) {
    // Empty database: keep what we loaded from ./data and push all of it up on the first sync.
    const n = db.cases.length;
    console.log(`[supabase] database is empty — importing ${n} case${n === 1 ? '' : 's'} from ./data`);
    return true;
  }
  const set = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  db.cases = cases.map((r) => r.data);
  db.patients = Object.fromEntries(patients.filter((r) => r.data && Object.keys(r.data).length).map((r) => [r.id, r.data]));
  const order = Array.isArray(set.staff_order) ? set.staff_order : [];
  db.staff = staff.length ? staff.map((r) => r.data).sort((a, b) => ((order.indexOf(a.id) + 1) || 1e9) - ((order.indexOf(b.id) + 1) || 1e9)) : null;
  db.doctor = set.doctor || db.doctor || {};
  remember(sb.toRows(db, pid));
  console.log(`[supabase] loaded ${db.cases.length} cases, ${patients.length} patients from Supabase`);
  return false;
}

let syncing = null; let again = false;
async function syncToSupabase() {
  if (syncing) { again = true; return syncing; }
  syncing = (async () => {
    do {
      again = false;
      const rows = sb.toRows(db, pid);
      const changed = {}; const gone = {};
      for (const [table, pk] of TABLES) {
        changed[table] = rows[table].filter((r) => synced.get(`${table}:${r[pk]}`) !== JSON.stringify(r));
        if (DELETABLE.has(table)) {
          const live = new Set(rows[table].map((r) => `${table}:${r[pk]}`));
          gone[table] = [...synced.keys()].filter((k) => k.startsWith(`${table}:`) && !live.has(k)).map((k) => k.slice(table.length + 1));
        }
      }
      try {
        // Parents first (cases reference patients; media/messages reference cases), deletions last.
        await sb.upsert('patients', changed.patients);
        await sb.upsert('cases', changed.cases);
        await Promise.all([
          sb.upsert('appointments', changed.appointments), sb.upsert('media', changed.media),
          sb.upsert('messages', changed.messages), sb.upsert('staff', changed.staff),
          sb.upsert('settings', changed.settings, 'key'),
        ]);
        for (const table of ['media', 'messages', 'appointments', 'staff', 'cases']) {
          if (gone[table]?.length) await sb.remove(table, gone[table]);
          for (const id of gone[table] || []) synced.delete(`${table}:${id}`);
        }
        for (const [table, pk] of TABLES) for (const r of changed[table]) synced.set(`${table}:${r[pk]}`, JSON.stringify(r));
        for (const p of rows.files) {
          if (uploaded.has(p)) continue;
          const abs = path.join(PUBLIC_DIR, p);
          if (!fs.existsSync(abs)) continue;
          await sb.uploadFile(p, abs);
          uploaded.add(p);
        }
        storage.lastSyncAt = new Date().toISOString(); storage.lastError = null;
      } catch (e) {
        storage.lastError = e.message;
        console.error('[supabase] sync failed (data is still saved locally):', e.message);
      }
    } while (again);
    syncing = null;
  })();
  return syncing;
}

if (sb.enabled()) {
  try {
    const importLocal = await loadFromSupabase();
    storage.mode = 'supabase';
    if (importLocal) await syncToSupabase();
  } catch (e) {
    // Never overwrite cloud data from a stale local copy: stay local-only for this run.
    storage.mode = 'error'; storage.lastError = e.message;
    console.error('[supabase] could not load, running on local ./data only this session:', e.message);
  }
} else {
  console.log('[store] Supabase not configured (SUPABASE_URL / SUPABASE_SECRET_KEY) — saving to ./data only');
}

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFileSync(CASES_FILE, JSON.stringify(db.cases, null, 2));
    fs.writeFileSync(DOCTOR_FILE, JSON.stringify(db.doctor, null, 2));
    fs.writeFileSync(PATIENTS_FILE, JSON.stringify(db.patients, null, 2));
    if (db.staff) fs.writeFileSync(STAFF_FILE, JSON.stringify(db.staff, null, 2));
    if (storage.mode === 'supabase') syncToSupabase();
  }, 150);
}

export function getCase(id) { return db.cases.find((c) => c.id === id); }

export function newCaseId() {
  let id;
  do { id = 'FL-' + Math.floor(1000 + Math.random() * 9000); } while (getCase(id));
  return id;
}

export function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function resetCases() { db.cases = []; save(); }

// One profile per person: same name + age = same patient (good enough for a demo; a real system would use NHS number).
export function patientKey(p = {}) {
  const slug = String(p.name || 'patient').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'patient'}-${p.age || 'na'}`;
}
export function pid(c) { return c.patientId || patientKey(c.patient); }

export function logEvent(c, type, text) {
  (c.events ||= []).push({ t: new Date().toISOString(), type, text });
}
