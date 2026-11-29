// In-memory store persisted to ./data as JSON so a restart mid-demo loses nothing.
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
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

let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFileSync(CASES_FILE, JSON.stringify(db.cases, null, 2));
    fs.writeFileSync(DOCTOR_FILE, JSON.stringify(db.doctor, null, 2));
    fs.writeFileSync(PATIENTS_FILE, JSON.stringify(db.patients, null, 2));
    if (db.staff) fs.writeFileSync(STAFF_FILE, JSON.stringify(db.staff, null, 2));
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
export const pid = (c) => c.patientId || patientKey(c.patient);

export function logEvent(c, type, text) {
  (c.events ||= []).push({ t: new Date().toISOString(), type, text });
}
