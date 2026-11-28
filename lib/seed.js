// Sample cases so the doctor queue looks alive before the live demo case lands. Marked `seed: true`.
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const slot = (minAhead) => { const d = new Date(Date.now() + minAhead * 60000); d.setMinutes(Math.round(d.getMinutes() / 10) * 10); return 'Today, ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };

const ev = (min, type, text) => ({ t: ago(min), type, text });

export function seedCases() {
  const list = [
    {
      id: 'FL-2087', seed: true, createdAt: ago(14), status: 'triaged',
      patient: { name: 'James O.', age: 58, sex: 'male', language: 'en', languageName: 'English', location: 'Hackney, London', appointment: slot(50) },
      intake: {
        chief_complaint: 'Chest tightness on exertion',
        summary: '58-year-old man with 2 days of central chest tightness when climbing stairs, easing with rest within 5 minutes. No pain at rest. Mild breathlessness on exertion. Ex-smoker, hypertension on amlodipine. Father had MI at 60.',
        onset: '2 days ago', duration: '2 days, episodic', site: 'Central chest', character: 'Tight, pressing',
        severity: 5, associated_symptoms: 'Breathless on exertion', aggravating_relieving: 'Worse on stairs, better with rest',
        medical_history: 'Hypertension, ex-smoker (20 pack-years)', medications: 'Amlodipine 5 mg', allergies: 'None known',
        red_flags: 'No pain at rest, no syncope, no radiation to arm', patient_concerns: "Worried it's his heart like his father",
      },
      media: [], transcript: [],
      triage: {
        status: 'done', source: 'sample', urgency: 'urgent',
        probabilities: { emergency: 0.21, urgent: 0.64, routine: 0.13, self_care: 0.02 }, confidence: 0.78,
        redFlagProbability: 0.58, specialty: 'cardiology', specialtyProbabilities: { cardiology: 0.86, respiratory: 0.08 },
        citations: [
          { url: 'https://cks.nice.org.uk/topics/angina/', title: 'Angina | NICE CKS', excerpt: 'Suspect stable angina in people with chest discomfort precipitated by physical exertion and relieved by rest within about 5 minutes.' },
          { url: 'https://www.nhs.uk/conditions/angina/', title: 'Angina - NHS', excerpt: 'See a GP if you have chest pain that comes and goes. Call 999 if chest pain does not stop after a few minutes.' },
        ],
      },
      evidence: { status: 'done', source: 'sample', results: [
        { url: 'https://cks.nice.org.uk/topics/angina/', title: 'Angina | NICE CKS', excerpt: 'Refer urgently to a rapid-access chest pain clinic if recent-onset chest pain suggests angina.' },
      ] },
      nearby: { status: 'done', source: 'sample', query: 'NHS urgent treatment centre or walk-in centre', location: 'Hackney, London', results: [
        { name: 'Homerton Urgent Treatment Centre', address: 'Homerton Row, London E9', distanceKm: 1.2, openNow: true },
      ] },
      replies: [],
    },
    {
      id: 'FL-1904', seed: true, createdAt: ago(41), status: 'triaged',
      patient: { name: 'Priya S.', age: 24, sex: 'female', language: 'en', languageName: 'English', location: 'Islington, London', appointment: slot(110) },
      intake: {
        chief_complaint: 'Sore throat and fever',
        summary: '24-year-old woman with 3 days of sore throat, temperature up to 38.2°C, painful swallowing. Eating and drinking. No drooling, no breathing difficulty. No cough.',
        onset: '3 days ago', duration: '3 days, stable', site: 'Throat', character: 'Raw, painful on swallowing',
        severity: 6, associated_symptoms: 'Fever, tender neck glands', aggravating_relieving: 'Worse swallowing, paracetamol helps',
        medical_history: 'None', medications: 'None', allergies: 'Penicillin (rash)',
        red_flags: 'No stridor, no drooling, able to swallow fluids', patient_concerns: 'Wants to know if she needs antibiotics',
      },
      media: [], transcript: [],
      triage: {
        status: 'done', source: 'sample', urgency: 'routine',
        probabilities: { emergency: 0.02, urgent: 0.19, routine: 0.55, self_care: 0.24 }, confidence: 0.69,
        redFlagProbability: 0.06, specialty: 'ent', specialtyProbabilities: { ent: 0.71, general_practice: 0.25 },
        citations: [
          { url: 'https://cks.nice.org.uk/topics/sore-throat-acute/', title: 'Sore throat - acute | NICE CKS', excerpt: 'Use FeverPAIN or Centor criteria to identify people more likely to benefit from an antibiotic.' },
        ],
      },
      evidence: { status: 'done', source: 'sample', results: [] },
      nearby: { status: 'done', source: 'sample', query: 'GP surgery', location: 'Islington, London', results: [] },
      replies: [],
    },
    {
      id: 'FL-1766', seed: true, createdAt: ago(73), status: 'replied',
      patient: { name: 'Tom W.', age: 31, sex: 'male', language: 'en', languageName: 'English', location: 'Bethnal Green, London', appointment: slot(-20) },
      intake: {
        chief_complaint: 'Blocked nose and cough',
        summary: '31-year-old man, 4 days of blocked nose, mild dry cough, no fever. Otherwise well.',
        severity: 3, associated_symptoms: 'Mild headache', medical_history: 'None', medications: 'None', allergies: 'None known',
        red_flags: 'No breathlessness, no chest pain', patient_concerns: 'Wants to know how long it will last',
      },
      media: [], transcript: [],
      triage: {
        status: 'done', source: 'sample', urgency: 'self_care',
        probabilities: { emergency: 0.01, urgent: 0.03, routine: 0.18, self_care: 0.78 }, confidence: 0.84,
        redFlagProbability: 0.02, specialty: 'ent', specialtyProbabilities: { ent: 0.6 }, citations: [],
      },
      evidence: { status: 'done', source: 'sample', results: [] },
      nearby: { status: 'done', source: 'sample', query: 'pharmacy', location: 'Bethnal Green, London', results: [] },
      replies: [{ id: 'r_seed', text: 'Hi Tom, this sounds like a common cold. Rest, fluids and paracetamol should help, and it usually clears within 10 days.', createdAt: ago(60), status: 'ready', kind: 'fallback', steps: [] }],
    },
    {
      id: 'FL-1422', seed: true, createdAt: ago(60 * 24 * 21), status: 'replied',
      patient: { name: 'James O.', age: 58, sex: 'male', language: 'en', languageName: 'English', location: 'Hackney, London', appointment: 'Blood pressure review' },
      intake: {
        chief_complaint: 'Blood pressure check after starting amlodipine',
        summary: '58-year-old man, 4 weeks after starting amlodipine 5 mg. Home readings around 138/86. Mild ankle swelling in the evenings. No chest pain or breathlessness at that time.',
        severity: 2, associated_symptoms: 'Mild ankle swelling', medical_history: 'Hypertension, ex-smoker (20 pack-years)', medications: 'Amlodipine 5 mg', allergies: 'None known',
        red_flags: 'No chest pain, no breathlessness', patient_concerns: 'Whether the ankle swelling is from the tablets',
      },
      media: [], transcript: [], callSeconds: 214,
      triage: { status: 'done', source: 'sample', urgency: 'routine', probabilities: { emergency: 0.01, urgent: 0.05, routine: 0.71, self_care: 0.23 }, confidence: 0.8, redFlagProbability: 0.04, specialty: 'cardiology', citations: [] },
      evidence: { status: 'done', source: 'sample', results: [] }, nearby: { status: 'done', source: 'sample', results: [] },
      replies: [{ id: 'r_seed2', text: 'Hi James, your readings look much better. Ankle swelling is a common side effect of amlodipine; we can talk about options at your review.', createdAt: ago(60 * 24 * 21 - 30), status: 'ready', kind: 'fallback', steps: [] }],
      events: [ev(60 * 24 * 21, 'call', 'Voice call with Ava started'), ev(60 * 24 * 21 - 4, 'call', 'Call ended after 3m 34s'), ev(60 * 24 * 21 - 4, 'submit', 'Ava submitted the notes'), ev(60 * 24 * 21 - 4, 'triage', 'Priority: routine (71%)'), ev(60 * 24 * 21 - 30, 'reply', 'Video message delivered to patient')],
    },
  ];
  // patient ids + a believable event log for every sample case
  for (const c of list) {
    c.patientId = `${c.patient.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${c.patient.age}`;
    if (!c.events) {
      const m = (Date.now() - new Date(c.createdAt)) / 60000;
      c.events = [ev(m, 'call', `Check-in for ${c.patient.appointment}; voice call with Ava started`), ev(m - 3, 'call', 'Call ended after 2m 51s'), ev(m - 3, 'submit', 'Ava submitted the notes'), ev(m - 3, 'triage', `Priority: ${c.triage.urgency} via Parallel Decisions API`)];
      if (c.replies?.length) c.events.push(ev(m - 12, 'reply', 'Video message delivered to patient'));
      c.callSeconds = 171;
    }
  }
  return list;
}
