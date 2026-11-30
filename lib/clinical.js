// Clinical tools for the GP console: observations + NEWS2, a small formulary with allergy/interaction checks,
// referral letters, fit notes, outcomes, and printable documents.
// Prototype decision support only: every document says so and the prescriber must check the BNF.

// ------------------------------------------------------------------ NEWS2 (Royal College of Physicians, SpO2 scale 1)
export function news2(o) {
  const n = (v) => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);
  const rr = n(o.rr), spo2 = n(o.spo2), sbp = n(o.sbp), hr = n(o.hr), temp = n(o.temp);
  const parts = {};
  if (rr !== null) parts.rr = rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3;
  if (spo2 !== null) parts.spo2 = spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0;
  if (o.o2) parts.o2 = 2;
  if (sbp !== null) parts.sbp = sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3;
  if (hr !== null) parts.hr = hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3;
  if (o.avpu) parts.avpu = o.avpu === 'A' ? 0 : 3;
  if (temp !== null) parts.temp = temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2;
  const keys = Object.keys(parts);
  const total = keys.reduce((s, k) => s + parts[k], 0);
  const single3 = keys.some((k) => parts[k] === 3);
  const complete = ['rr', 'spo2', 'sbp', 'hr', 'avpu', 'temp'].every((k) => k in parts);
  const risk = total >= 7 ? 'high' : total >= 5 ? 'medium' : single3 ? 'low-medium' : 'low';
  const action = {
    high: 'Emergency assessment: call 999 / transfer to hospital.',
    medium: 'Urgent review by a clinician today; consider hospital assessment.',
    'low-medium': 'A single parameter scored 3: urgent clinician review.',
    low: 'Low clinical risk: routine care with safety-netting.',
  }[risk];
  return { total, parts, risk, action, complete };
}

// ------------------------------------------------------------------ formulary (common UK primary-care adult doses, BNF-style wording)
export const FORMULARY = [
  { drug: 'Amoxicillin 500 mg capsules', cls: ['penicillin', 'beta-lactam'], directions: 'One capsule three times a day', duration: '5 days', quantity: '15 capsules' },
  { drug: 'Phenoxymethylpenicillin 500 mg tablets', cls: ['penicillin', 'beta-lactam'], directions: 'One tablet four times a day', duration: '5 days', quantity: '20 tablets' },
  { drug: 'Flucloxacillin 500 mg capsules', cls: ['penicillin', 'beta-lactam'], directions: 'One capsule four times a day, on an empty stomach', duration: '7 days', quantity: '28 capsules' },
  { drug: 'Co-amoxiclav 500/125 mg tablets', cls: ['penicillin', 'beta-lactam'], directions: 'One tablet three times a day', duration: '5 days', quantity: '15 tablets' },
  { drug: 'Cefalexin 500 mg capsules', cls: ['cephalosporin', 'beta-lactam'], directions: 'One capsule twice a day', duration: '7 days', quantity: '14 capsules' },
  { drug: 'Clarithromycin 500 mg tablets', cls: ['macrolide'], directions: 'One tablet twice a day', duration: '5 days', quantity: '10 tablets' },
  { drug: 'Doxycycline 100 mg capsules', cls: ['tetracycline'], directions: 'Two capsules on day 1, then one capsule daily', duration: '5 days', quantity: '6 capsules' },
  { drug: 'Nitrofurantoin 100 mg MR capsules', cls: [], directions: 'One capsule twice a day with food', duration: '3 days', quantity: '6 capsules' },
  { drug: 'Trimethoprim 200 mg tablets', cls: ['trimethoprim'], directions: 'One tablet twice a day', duration: '3 days', quantity: '6 tablets' },
  { drug: 'Paracetamol 500 mg tablets', cls: ['paracetamol'], directions: 'Two tablets up to four times a day (max 8 in 24 hours)', duration: 'As required', quantity: '32 tablets' },
  { drug: 'Ibuprofen 400 mg tablets', cls: ['nsaid'], directions: 'One tablet three times a day with food', duration: '5 days', quantity: '24 tablets' },
  { drug: 'Naproxen 500 mg tablets', cls: ['nsaid'], directions: 'One tablet twice a day with food', duration: '7 days', quantity: '14 tablets' },
  { drug: 'Codeine phosphate 30 mg tablets', cls: ['opioid'], directions: 'One tablet up to four times a day when required', duration: '3 days', quantity: '12 tablets' },
  { drug: 'Omeprazole 20 mg capsules', cls: ['ppi'], directions: 'One capsule once a day before breakfast', duration: '28 days', quantity: '28 capsules' },
  { drug: 'Cetirizine 10 mg tablets', cls: ['antihistamine'], directions: 'One tablet once a day', duration: '30 days', quantity: '30 tablets' },
  { drug: 'Hydrocortisone 1% cream', cls: ['topical steroid'], directions: 'Apply thinly once or twice a day to the affected area', duration: '7 days', quantity: '15 g' },
  { drug: 'Clobetasone butyrate 0.05% cream', cls: ['topical steroid'], directions: 'Apply thinly twice a day to the affected area', duration: '7 days', quantity: '30 g' },
  { drug: 'Emollient cream (e.g. Zerobase)', cls: [], directions: 'Apply liberally and often; use instead of soap', duration: 'Ongoing', quantity: '500 g' },
  { drug: 'Salbutamol 100 micrograms/dose inhaler', cls: ['beta-agonist'], directions: 'One to two puffs when required, via spacer', duration: 'As required', quantity: '1 inhaler' },
  { drug: 'Sertraline 50 mg tablets', cls: ['ssri'], directions: 'One tablet once a day', duration: '28 days', quantity: '28 tablets' },
  { drug: 'Amlodipine 5 mg tablets', cls: ['calcium-channel blocker'], directions: 'One tablet once a day', duration: '28 days', quantity: '28 tablets' },
  { drug: 'Aspirin 75 mg dispersible tablets', cls: ['nsaid', 'antiplatelet'], directions: 'One tablet once a day', duration: '28 days', quantity: '28 tablets' },
  { drug: 'Glyceryl trinitrate 400 micrograms/dose spray', cls: ['nitrate'], directions: 'One to two sprays under the tongue when required for chest pain', duration: 'As required', quantity: '1 spray' },
];

const ALLERGY_MAP = [
  { re: /penicillin|amoxicillin|amoxycillin|flucloxacillin|co-amoxiclav|augmentin/i, cls: 'penicillin', label: 'penicillin', cross: { cls: 'cephalosporin', note: 'Cephalosporins: about 1-2% cross-reactivity; avoid if the penicillin reaction was anaphylaxis or angioedema.' } },
  { re: /cephalosporin|cefalexin|cephalexin/i, cls: 'cephalosporin', label: 'cephalosporin' },
  { re: /nsaid|ibuprofen|naproxen|aspirin|diclofenac/i, cls: 'nsaid', label: 'NSAID' },
  { re: /codeine|morphine|opioid|opiate|tramadol/i, cls: 'opioid', label: 'opioid' },
  { re: /macrolide|clarithromycin|erythromycin|azithromycin/i, cls: 'macrolide', label: 'macrolide' },
  { re: /tetracycline|doxycycline/i, cls: 'tetracycline', label: 'tetracycline' },
  { re: /trimethoprim|septrin|co-trimoxazole/i, cls: 'trimethoprim', label: 'trimethoprim' },
  { re: /sulfa|sulpha|sulphonamide/i, cls: 'trimethoprim', label: 'sulphonamide' },
];
// a few classic primary-care interactions (illustrative, not exhaustive)
const INTERACTIONS = [
  { a: /warfarin|apixaban|rivaroxaban|edoxaban|dabigatran/i, b: 'nsaid', msg: 'Anticoagulant + NSAID: higher bleeding risk.' },
  { a: /warfarin/i, b: 'macrolide', msg: 'Warfarin + clarithromycin: INR may rise; check INR.' },
  { a: /methotrexate/i, b: 'trimethoprim', msg: 'Methotrexate + trimethoprim: risk of bone-marrow suppression. Avoid.' },
  { a: /sildenafil|tadalafil/i, b: 'nitrate', msg: 'PDE-5 inhibitor + nitrate: severe hypotension. Contraindicated.' },
  { a: /simvastatin|atorvastatin/i, b: 'macrolide', msg: 'Statin + clarithromycin: myopathy risk; pause the statin.' },
  { a: /lithium/i, b: 'nsaid', msg: 'Lithium + NSAID: lithium levels may rise.' },
  { a: /sertraline|fluoxetine|citalopram|ssri/i, b: 'nsaid', msg: 'SSRI + NSAID: higher GI bleeding risk; consider a PPI.' },
  { a: /ramipril|lisinopril|losartan|candesartan/i, b: 'nsaid', msg: 'ACE inhibitor/ARB + NSAID: kidney function and BP may worsen.' },
  { a: /asthma/i, b: 'nsaid', msg: 'Asthma: NSAIDs can trigger bronchospasm in some people.', field: 'history' },
];
const NONE = /^\s*(none|no|nil|nkda|n\/a|no known)/i;

export function classOf(drug) {
  const f = FORMULARY.find((x) => x.drug.toLowerCase() === String(drug).toLowerCase());
  if (f) return f.cls;
  const d = String(drug).toLowerCase(), cls = [];
  for (const m of ALLERGY_MAP) if (m.re.test(d)) cls.push(m.cls);
  if (/nitrate|nitrolingual|gtn/.test(d)) cls.push('nitrate');
  return cls;
}

export function checkPrescription(items, intake = {}) {
  const warnings = [];
  const allergies = NONE.test(intake.allergies || '') ? '' : String(intake.allergies || '');
  const meds = NONE.test(intake.medications || '') ? '' : String(intake.medications || '');
  const history = String(intake.medical_history || '');
  for (const it of items) {
    const cls = classOf(it.drug);
    for (const m of ALLERGY_MAP) {
      if (!m.re.test(allergies)) continue;
      if (cls.includes(m.cls)) warnings.push({ level: 'block', drug: it.drug, msg: `Allergy: patient reports ${m.label} allergy ("${allergies}").` });
      else if (m.cross && cls.includes(m.cross.cls)) warnings.push({ level: 'caution', drug: it.drug, msg: m.cross.note });
    }
    for (const x of INTERACTIONS) {
      const hay = x.field === 'history' ? history : meds;
      if (x.a.test(hay) && cls.includes(x.b)) warnings.push({ level: 'caution', drug: it.drug, msg: x.msg });
    }
    const name = it.drug.split(' ')[0].toLowerCase();
    if (name.length > 4 && meds.toLowerCase().includes(name)) warnings.push({ level: 'caution', drug: it.drug, msg: `Already taking ${it.drug.split(' ')[0]}: check this isn't a duplicate.` });
  }
  if (items.filter((i) => classOf(i.drug).includes('nsaid')).length > 1) warnings.push({ level: 'caution', drug: '', msg: 'More than one NSAID on this prescription.' });
  const seen = new Set();
  return warnings.filter((w) => { const k = w.level + w.drug + w.msg; if (seen.has(k)) return false; seen.add(k); return true; });
}

export const SPECIALTIES = ['Cardiology', 'Dermatology', 'Ear, nose and throat (ENT)', 'Gastroenterology', 'General surgery', 'Gynaecology', 'Mental health (IAPT / Talking Therapies)', 'Musculoskeletal (MSK) / Physiotherapy', 'Neurology', 'Ophthalmology', 'Orthopaedics', 'Respiratory', 'Rheumatology', 'Urology', 'Endocrinology / Diabetes', 'Paediatrics', 'Social prescribing'];
export const REFERRAL_URGENCY = { '2ww': 'Urgent suspected cancer (2-week wait)', urgent: 'Urgent', routine: 'Routine', aag: 'Advice & Guidance (no appointment)' };
export const OUTCOMES = { self_care: 'Self-care advice given', prescription: 'Prescription issued', referral: 'Referred', appointment: 'Appointment booked', pharmacy: 'Signposted to community pharmacy', urgent_care: 'Sent to A&E / urgent care', test: 'Tests requested', no_action: 'No action needed' };

// ------------------------------------------------------------------ printable documents
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtD = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
function page(title, body, practice) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escH(title)}</title><style>
  body{font-family:Georgia,'Times New Roman',serif;color:#111;max-width:760px;margin:30px auto;padding:0 28px;line-height:1.5;font-size:15px}
  header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f9b8e;padding-bottom:12px;margin-bottom:22px}
  header b{font-size:20px;font-family:system-ui,sans-serif} header small{display:block;color:#555;font-family:system-ui,sans-serif;font-size:12.5px}
  h1{font-size:21px;margin:0 0 4px;font-family:system-ui,sans-serif} h2{font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:#0b7f75;margin:22px 0 6px;font-family:system-ui,sans-serif}
  table{border-collapse:collapse;width:100%} td,th{border:1px solid #ccc;padding:7px 9px;text-align:left;vertical-align:top;font-size:14px} th{background:#f3f5f9;font-family:system-ui,sans-serif;font-size:12.5px}
  .box{border:1px solid #ccc;border-radius:6px;padding:10px 12px} .muted{color:#666;font-size:13px} .tick{font-family:system-ui;font-weight:700}
  .sig{margin-top:36px;display:flex;justify-content:space-between;gap:20px} .sig div{flex:1;border-top:1px solid #333;padding-top:6px;font-size:13px}
  .proto{margin-top:30px;padding:8px 10px;background:#fff3e0;border-radius:6px;font:12px system-ui,sans-serif;color:#7a4a00}
  .actions{position:fixed;top:12px;right:12px;font-family:system-ui} .actions button{padding:8px 14px;border-radius:8px;border:1px solid #ccc;background:#fff;cursor:pointer;font-weight:700}
  @media print{.actions{display:none} body{margin:0}}
  </style></head><body><div class="actions"><button onclick="print()">🖨 Print / Save as PDF</button></div>
  <header><div><b>${escH(practice.name)}</b><small>${escH(practice.address)}</small><small>Tel ${escH(practice.phone)} · ODS ${escH(practice.ods)}</small></div><div style="text-align:right"><small>${fmtD(new Date())}</small></div></header>
  ${body}<div class="proto">Nura Health prototype document. Not valid for clinical use. Fictional data only.</div></body></html>`;
}
const patientBlock = (c) => `<table><tr><th>Patient</th><td>${escH(c.patient?.name)}</td><th>Age / sex</th><td>${escH(c.patient?.age)} / ${escH(c.patient?.sex || '')}</td></tr>
  <tr><th>Address</th><td>${escH(c.patient?.location || '')}</td><th>Contact</th><td>${escH(c.contact?.phone || c.patient?.phone || '')}</td></tr></table>`;

export function renderDoc(c, doc, practice, doctor) {
  const i = c.intake || {};
  if (doc.kind === 'prescription') {
    return page('Prescription', `<h1>Prescription</h1><p class="muted">Electronic prescription (EPS) · ${escH(doc.id)} · issued ${fmtD(doc.at)}</p>${patientBlock(c)}
      <h2>Items</h2><table><tr><th>Medicine</th><th>Directions</th><th>Duration</th><th>Quantity</th></tr>${doc.items.map((x) => `<tr><td><b>${escH(x.drug)}</b></td><td>${escH(x.directions)}</td><td>${escH(x.duration)}</td><td>${escH(x.quantity)}</td></tr>`).join('')}</table>
      <h2>Allergies</h2><p>${escH(i.allergies || 'None recorded')}</p>
      ${doc.pharmacy ? `<h2>Nominated pharmacy</h2><p>${escH(doc.pharmacy)}</p>` : ''}
      ${doc.warnings?.length ? `<h2>Prescriber acknowledged</h2><ul>${doc.warnings.map((w) => `<li>${escH(w.msg)}</li>`).join('')}</ul>` : ''}
      <div class="sig"><div>${escH(doc.by)}<br>Prescriber</div><div>${fmtD(doc.at)}<br>Date</div></div>`, practice);
  }
  if (doc.kind === 'referral') {
    return page('Referral letter', `<h1>Referral: ${escH(doc.specialty)}</h1><p class="muted">${escH(REFERRAL_URGENCY[doc.urgency] || doc.urgency)} · ref ${escH(doc.id)}</p>
      <p>Dear colleague,</p><p>Thank you for seeing ${escH(c.patient?.name)}, a ${escH(c.patient?.age)}-year-old ${escH(c.patient?.sex || 'patient')}.</p>
      ${patientBlock(c)}
      <h2>Reason for referral</h2><p>${escH(doc.reason)}</p>
      <h2>History</h2><p>${escH(doc.details || i.summary || '')}</p>
      <h2>Examination &amp; observations</h2><p>${escH(doc.obs || 'Not recorded')}</p>
      <h2>Past medical history</h2><p>${escH(i.medical_history || 'Nil of note')}</p>
      <h2>Medication</h2><p>${escH(i.medications || 'None')}</p>
      <h2>Allergies</h2><p>${escH(i.allergies || 'None known')}</p>
      ${doc.question ? `<h2>Question for the specialist</h2><p>${escH(doc.question)}</p>` : ''}
      <p style="margin-top:22px">Yours sincerely,</p><div class="sig"><div>${escH(doc.by)}<br>${escH(doctor.title || 'General Practitioner')}</div><div>${fmtD(doc.at)}</div></div>`, practice);
  }
  if (doc.kind === 'fitnote') {
    const adj = { phased: 'a phased return to work', hours: 'altered hours', duties: 'amended duties', adaptations: 'workplace adaptations' };
    return page('Fit note', `<h1>Statement of Fitness for Work</h1><p class="muted">“Fit note” · ${escH(doc.id)}</p>${patientBlock(c)}
      <h2>Assessment</h2><p>I assessed your case on <b>${fmtD(doc.assessed)}</b> by ${escH(doc.method || 'remote consultation')} and, because of the following condition(s):</p><div class="box">${escH(doc.condition)}</div>
      <h2>Advice</h2><p class="tick">${doc.fit === 'not_fit' ? '☒ you are not fit for work.' : '☒ you may be fit for work taking into account the following advice:'}</p>
      ${doc.fit !== 'not_fit' && doc.adjustments?.length ? `<p>${doc.adjustments.map((a) => `☒ ${escH(adj[a] || a)}`).join('<br>')}</p>` : ''}
      ${doc.comments ? `<div class="box">${escH(doc.comments)}</div>` : ''}
      <h2>Period</h2><p>This will be the case from <b>${fmtD(doc.from)}</b> to <b>${fmtD(doc.to)}</b>.</p><p>${doc.reassess ? '☒ I will need to assess your fitness for work again at the end of this period.' : '☐ I will need to assess your fitness for work again at the end of this period.'}</p>
      <div class="sig"><div>${escH(doc.by)}<br>Doctor / healthcare professional</div><div>${fmtD(doc.at)}<br>Date of statement</div></div>`, practice);
  }
  return page('Document', '<p>Unknown document.</p>', practice);
}
