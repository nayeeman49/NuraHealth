// Care navigation: teams, staff, and a rule-based suggestion for who should handle each request.
// Admins (and GPs) can accept the suggestion or transfer to any team or professional.

export const TEAMS = {
  duty_gp: { label: 'Duty GP', short: 'Duty GP', icon: '🚨', desc: 'Same-day urgent problems and anything with red flags', sla: 'Within 2 hours' },
  gp: { label: 'GP team', short: 'GP', icon: '🩺', desc: 'New or complex problems that need a doctor', sla: 'Within 2 working days' },
  nurse: { label: 'Practice nurse', short: 'Nurse', icon: '💉', desc: 'Wounds, dressings, blood pressure, vaccines, chronic disease reviews', sla: 'Within 1 week' },
  pharmacist: { label: 'Clinical pharmacist', short: 'Pharmacist', icon: '💊', desc: 'Medication questions, side effects, minor illness (Pharmacy First)', sla: 'Within 2 working days' },
  physio: { label: 'First contact physio', short: 'Physio', icon: '🦴', desc: 'Back, joint and muscle problems', sla: 'Within 1 week' },
  mental_health: { label: 'Mental health practitioner', short: 'Mental health', icon: '🧠', desc: 'Low mood, anxiety, stress', sla: 'Within 1 week' },
  skin: { label: 'Skin clinic (GP extended role)', short: 'Skin clinic', icon: '🧴', desc: 'Rashes, moles, eczema, skin lesions', sla: 'Within 2 weeks' },
  social: { label: 'Social prescriber', short: 'Social', icon: '🤝', desc: 'Loneliness, housing, money, carers, lifestyle', sla: 'Within 2 weeks' },
  reception: { label: 'Care navigation', short: 'Reception', icon: '📋', desc: 'Admin, fit notes, letters, booking', sla: 'Within 1 working day' },
  urgent_care: { label: 'Urgent care (A&E / 999)', short: 'A&E', icon: '🏥', desc: 'Signpost immediately: life-threatening symptoms', sla: 'Immediately' },
};

export const DEFAULT_STAFF = [
  { id: 'st_khan', name: 'Dr Amara Khan', role: 'GP partner', team: 'gp' },
  { id: 'st_okafor', name: 'Dr James Okafor', role: 'Duty GP', team: 'duty_gp' },
  { id: 'st_rossi', name: 'Dr Sofia Rossi', role: 'GP, extended role in dermatology', team: 'skin' },
  { id: 'st_patel_gp', name: 'Dr Ravi Patel', role: 'Salaried GP', team: 'gp' },
  { id: 'st_mensah', name: 'Grace Mensah', role: 'Practice nurse', team: 'nurse' },
  { id: 'st_hughes', name: 'Tom Hughes', role: 'Advanced nurse practitioner', team: 'duty_gp' },
  { id: 'st_rahman', name: 'Aisha Rahman', role: 'Clinical pharmacist', team: 'pharmacist' },
  { id: 'st_carter', name: 'Ben Carter', role: 'First contact physiotherapist', team: 'physio' },
  { id: 'st_price', name: 'Hannah Price', role: 'Mental health practitioner', team: 'mental_health' },
  { id: 'st_ali', name: 'Omar Ali', role: 'Social prescribing link worker', team: 'social' },
  { id: 'st_evans', name: 'Chloe Evans', role: 'Care navigator', team: 'reception' },
];

const RULES = [
  { team: 'mental_health', re: /\b(anxi|depress|low mood|panic|stress|can'?t sleep|insomnia|suicid|self.?harm|grief|burn.?out|mental health)/, why: 'Mentions mood, anxiety or stress' },
  { team: 'pharmacist', re: /\b(prescription|repeat|medication review|side.?effect|dose|tablets?|inhaler|contracepti|pill)/, why: 'A medication or prescription question' },
  { team: 'physio', re: /\b(back pain|knee|shoulder|hip|ankle|wrist|neck pain|joint|sprain|strain|muscle|tendon|sciatica)/, why: 'Sounds like a joint or muscle problem' },
  { team: 'skin', re: /\b(rash|eczema|psoriasis|mole|skin|itch|acne|hives|spot|lesion|wart)/, why: 'Sounds like a skin problem' },
  { team: 'nurse', re: /\b(dressing|wound|stitches|blood pressure|bp check|vaccin|jab|injection|smear|blood test|ear wax|diabetes review|asthma review)/, why: 'A nursing task (dressing, BP, vaccine, bloods)' },
  { team: 'social', re: /\b(lonely|loneliness|isolat|housing|benefit|money worries|debt|carer|food bank)/, why: 'A social or wellbeing need' },
  { team: 'reception', re: /\b(fit note|sick note|letter|form|appointment change|results? letter|referral letter)/, why: 'An admin request' },
];

const SPECIALTY_TEAM = { dermatology: 'skin', musculoskeletal: 'physio', mental_health: 'mental_health' };

export function suggestRoute(c, staff, loads = {}) {
  const i = c.intake || {};
  const t = c.triage || {};
  const urgency = c.emergencyFlag ? 'emergency' : t.urgency;
  const text = [i.chief_complaint, i.summary, i.associated_symptoms].filter(Boolean).join('. ').toLowerCase();
  let team, why, confidence = 'medium';
  if (urgency === 'emergency') { team = 'urgent_care'; why = 'Triage says emergency: signpost to 999 / A&E and alert the duty GP'; confidence = 'high'; }
  else if (urgency === 'urgent') { team = 'duty_gp'; why = 'Triage says urgent: needs a same-day clinician'; confidence = 'high'; }
  else {
    const cc = String(i.chief_complaint || '').toLowerCase();
    const rule = RULES.find((r) => r.re.test(cc)) || RULES.find((r) => r.re.test(text));
    if (rule) { team = rule.team; why = rule.why; }
    else if (SPECIALTY_TEAM[t.specialty]) { team = SPECIALTY_TEAM[t.specialty]; why = `Triage suggests ${t.specialty.replace(/_/g, ' ')}`; }
    else if (urgency === 'self_care') { team = 'pharmacist'; why = 'Triage says self-care: suitable for Pharmacy First / clinical pharmacist'; }
    else { team = 'gp'; why = urgency ? 'Routine problem that needs a doctor' : 'Not triaged yet: default to the GP team'; confidence = urgency ? 'medium' : 'low'; }
    if (rule && t.urgency) confidence = 'high';
  }
  const pool = staff.filter((s) => s.team === (team === 'urgent_care' ? 'duty_gp' : team) && s.active !== false);
  const pick = pool.sort((a, b) => (loads[a.id] || 0) - (loads[b.id] || 0))[0];
  return { team, staffId: team === 'urgent_care' ? pick?.id || null : pick?.id || null, staffName: pick?.name || null, why, confidence };
}

export function staffLoads(cases) {
  const loads = {};
  for (const c of cases) if (c.assignment?.staffId && !['replied', 'closed'].includes(c.status)) loads[c.assignment.staffId] = (loads[c.assignment.staffId] || 0) + 1;
  return loads;
}
