// Parallel Web Systems: Decisions API (triage), Search API (clinical evidence), Places API (nearby care).
import { cfg } from './env.js';

const BASE = 'https://api.parallel.ai';

async function pfetch(pathname, body) {
  const res = await fetch(BASE + pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': cfg().parallelKey },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) {
    const err = new Error(`Parallel ${pathname} ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

export const URGENCY = {
  emergency: 'Life-threatening or time-critical. Call 999 or go to A&E now.',
  urgent: 'Needs assessment today: urgent GP appointment, NHS 111 or an urgent treatment centre within hours.',
  routine: 'Should be seen by a GP or pharmacist in the next few days; not dangerous if it waits.',
  self_care: 'Can be safely managed at home with self-care and pharmacy advice, with clear safety-netting.',
};

const SPECIALTY = {
  general_practice: 'General practice / primary care',
  dermatology: 'Skin, hair or nails',
  cardiology: 'Heart and circulation',
  respiratory: 'Lungs and breathing',
  ent: 'Ear, nose and throat',
  gastroenterology: 'Stomach, bowel or digestion',
  musculoskeletal: 'Muscles, joints, bones or injury',
  neurology: 'Brain, nerves, headache or dizziness',
  mental_health: 'Mood, anxiety or mental health',
  ophthalmology: 'Eyes and vision',
};

export function caseState(c) {
  const i = c.intake || {};
  return {
    patient: { age: c.patient?.age, sex: c.patient?.sex },
    presenting_complaint: i.chief_complaint,
    history_of_presenting_complaint: i.summary,
    onset_and_duration: [i.onset, i.duration].filter(Boolean).join(' · '),
    site: i.site,
    character: i.character,
    severity_0_to_10: i.severity,
    associated_symptoms: i.associated_symptoms,
    aggravating_relieving: i.aggravating_relieving,
    red_flags_reported: i.red_flags,
    past_medical_history: i.medical_history,
    medications: i.medications,
    allergies: i.allergies,
    patient_concerns: i.patient_concerns,
    visual_evidence: (c.media || []).map((m) => `${m.kind} of ${m.bodyPart || 'affected area'}`).join('; ') || 'none',
    emergency_flag_raised_during_intake: c.emergencyFlag?.reason || null,
  };
}

// ---------- Triage (Decisions API) ----------
export async function triage(c) {
  if (!cfg().parallelKey) return demoTriage(c);
  const body = {
    state: caseState(c),
    questions: {
      urgency: {
        type: 'choice',
        instructions: 'Using UK NHS 111-style triage guidance, how urgently does this patient need to be assessed by a clinician?',
        criteria: URGENCY,
      },
      red_flag: {
        type: 'noul',
        instructions: 'The presentation includes at least one red-flag feature from NHS or NICE guidance that warrants immediate in-person assessment.',
      },
      specialty: {
        type: 'choice',
        instructions: 'Which clinical area does this presentation most likely belong to?',
        criteria: SPECIALTY,
      },
    },
    advanced_settings: { location: 'GB' },
  };
  const r = await pfetch('/v1/decisions', body);
  const u = r.answers?.urgency || {};
  const s = r.answers?.specialty || {};
  const rf = r.answers?.red_flag || {};
  return {
    status: 'done',
    source: 'parallel',
    decisionId: r.decision_id,
    urgency: u.type === 'choice' ? u.choice : null,
    probabilities: u.type === 'choice' ? u.probabilities : null,
    confidence: u.confidence ?? null,
    refused: u.type === 'refusal',
    redFlagProbability: rf.type === 'noul' ? rf.noul : null,
    specialty: s.type === 'choice' ? s.choice : null,
    specialtyProbabilities: s.type === 'choice' ? s.probabilities : null,
    specialtyLabels: SPECIALTY,
    citations: (r.citations || []).slice(0, 6).map((x) => ({ url: x.url, title: x.title || hostname(x.url), excerpt: (x.excerpts || [])[0] || '' })),
  };
}

// ---------- Evidence (Search API) ----------
export async function evidence(c) {
  if (!cfg().parallelKey) return demoEvidence(c);
  const i = c.intake || {};
  const complaint = i.chief_complaint || 'symptoms';
  const body = {
    objective: `Find current UK clinical guidance (NHS, NICE CKS) for a ${c.patient?.age || ''} ${c.patient?.sex || ''} patient presenting with: ${complaint}. Associated: ${i.associated_symptoms || 'none reported'}. Focus on red flags, likely causes and recommended management.`,
    search_queries: [`${complaint} NHS`, `${complaint} NICE CKS management`, `${complaint} red flags`].map((q) => q.slice(0, 80)),
    mode: 'fast',
    advanced_settings: {
      max_results: 5,
      source_policy: { include_domains: ['nhs.uk', 'nice.org.uk', 'cks.nice.org.uk', 'patient.info', 'bad.org.uk'] },
    },
  };
  let r;
  try { r = await pfetch('/v1/search', body); } catch (e) {
    if (e.status !== 422 && e.status !== 400) throw e;
    delete body.advanced_settings.source_policy; // retry without the domain filter
    r = await pfetch('/v1/search', body);
  }
  return {
    status: 'done', source: 'parallel',
    results: (r.results || []).slice(0, 5).map((x) => ({ url: x.url, title: x.title || hostname(x.url), excerpt: (x.excerpts || []).join(' ').slice(0, 420), publishDate: x.publish_date })),
  };
}

// ---------- Nearby care (Places API) ----------
export function careQuery(urgency) {
  return {
    emergency: 'A&E emergency department',
    urgent: 'NHS urgent treatment centre or walk-in centre',
    routine: 'GP surgery',
    self_care: 'pharmacy',
  }[urgency] || 'pharmacy';
}

export async function nearby(c, urgency) {
  const location = c.patient?.location || cfg().defaultLocation;
  const query = careQuery(urgency);
  if (!cfg().parallelKey) return demoNearby(query, location);
  const r = await pfetch('/v1/places/search', { query, location, mode: 'fast', advanced_settings: { max_results: 3 } });
  return {
    status: 'done', source: 'parallel', query, location,
    results: (r.results || []).slice(0, 3).map((p) => ({ name: p.name, address: p.address, distanceKm: p.distance_km, url: p.url, phone: p.phone, openNow: p.open_now, rating: p.rating, lat: p.latitude, lng: p.longitude })),
  };
}

export function hostname(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } }

// ---------- Demo fallbacks (no key / offline). Clearly marked as demo data in the UI. ----------
function text(c) {
  const i = c.intake || {};
  const rf = /^\s*(no|none|denies)\b/i.test(i.red_flags || '') ? '' : i.red_flags;
  return [i.chief_complaint, i.summary, i.associated_symptoms, rf, c.emergencyFlag?.reason].join('. ').toLowerCase()
    .replace(/\b(no|without|denies|not)\b[^.;]*/g, ' '); // drop negated phrases ("no fever, no breathing difficulty")
}

export function demoTriage(c) {
  const t = text(c);
  let urgency = 'routine', spec = 'general_practice';
  if (/chest|breathless|short of breath|faint|stroke|slurred|unconscious|anaphyla|throat swelling|severe bleeding/.test(t)) urgency = 'emergency';
  else if (/(?<!hay )fever|high temperature|vomit|severe|spreading fast|infection|worsening/.test(t)) urgency = 'urgent';
  else if (/common cold|blocked nose|sore throat|cough/.test(t)) urgency = 'self_care';
  if (/rash|skin|itch|eczema|hives|spot/.test(t)) spec = 'dermatology';
  else if (/chest|heart|palpit/.test(t)) spec = 'cardiology';
  else if (/cough|breath|wheez/.test(t)) spec = 'respiratory';
  else if (/throat|ear|sinus/.test(t)) spec = 'ent';
  else if (/head|dizz|numb/.test(t)) spec = 'neurology';
  const base = { emergency: 0.04, urgent: 0.16, routine: 0.62, self_care: 0.18 };
  const shaped = { ...base };
  const keys = Object.keys(base);
  keys.forEach((k) => { shaped[k] = k === urgency ? 0.66 : (1 - 0.66) / 3; });
  return {
    status: 'done', source: 'demo', urgency, probabilities: shaped, confidence: 0.71,
    redFlagProbability: urgency === 'emergency' ? 0.83 : urgency === 'urgent' ? 0.31 : 0.07,
    specialty: spec, specialtyProbabilities: { [spec]: 0.74 }, specialtyLabels: SPECIALTY,
    citations: demoLinks(spec),
  };
}

function demoLinks(spec) {
  const map = {
    dermatology: [
      { url: 'https://www.nhs.uk/conditions/contact-dermatitis/', title: 'Contact dermatitis - NHS', excerpt: 'Contact dermatitis is a type of eczema triggered by contact with a particular substance.' },
      { url: 'https://cks.nice.org.uk/topics/dermatitis-contact/', title: 'Dermatitis - contact | NICE CKS', excerpt: 'Covers the diagnosis and management of irritant and allergic contact dermatitis in primary care.' },
      { url: 'https://www.nhs.uk/conditions/rashes-babies-and-children/', title: 'Skin rashes - NHS', excerpt: 'When to get urgent help for a rash, including rashes that do not fade under a glass.' },
    ],
    cardiology: [
      { url: 'https://www.nhs.uk/conditions/chest-pain/', title: 'Chest pain - NHS', excerpt: 'Call 999 if you have sudden chest pain that spreads to your arms, back, neck or jaw.' },
      { url: 'https://cks.nice.org.uk/topics/chest-pain/', title: 'Chest pain | NICE CKS', excerpt: 'Assessment of people presenting with chest pain in primary care, including red flags.' },
    ],
  };
  return map[spec] || [
    { url: 'https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-use-111/', title: 'When to use NHS 111', excerpt: 'NHS 111 can help if you have an urgent medical problem and you are not sure what to do.' },
    { url: 'https://www.nhs.uk/conditions/', title: 'Health A to Z - NHS', excerpt: 'Find out about conditions, symptoms and treatments.' },
  ];
}

export function demoEvidence(c) {
  const t = demoTriage(c);
  return { status: 'done', source: 'demo', results: t.citations };
}

export function demoNearby(query, location) {
  const names = {
    'pharmacy': ['Boots Pharmacy, Shoreditch High St', 'Shoreditch Pharmacy', 'Superdrug Pharmacy, Old Street'],
    'GP surgery': ['Shoreditch Park Surgery', 'Hoxton Health Centre', 'The Spitalfields Practice'],
    'NHS urgent treatment centre or walk-in centre': ['Homerton Urgent Treatment Centre', 'St Leonard\'s Walk-in Centre', 'Royal London UTC'],
    'A&E emergency department': ['Royal London Hospital A&E', 'Homerton University Hospital A&E', 'St Thomas\' Hospital A&E'],
  }[query] || ['Nearby clinic'];
  return {
    status: 'done', source: 'demo', query, location,
    results: names.map((n, k) => ({ name: n, address: location, distanceKm: +(0.4 + k * 0.7).toFixed(1), openNow: true })),
  };
}
