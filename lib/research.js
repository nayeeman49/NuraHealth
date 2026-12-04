// Research briefs for the GP, built from what the patient said.
//   Search API    -> already run by enrich() (c.evidence): NHS / NICE pages for the complaint
//   Extract API   -> pulls the relevant passages out of those guideline pages
//   Responses API -> fast, web-grounded structured summary for the GP (seconds)
//   Task API      -> deeper cited research run in the background (about a minute), with per-field sources
// Everything degrades to a clearly-labelled demo brief when there is no key or a call fails.
import { cfg } from './env.js';
import { caseState, demoTriage, hostname } from './parallel.js';

const BASE = 'https://api.parallel.ai';
async function call(method, pathname, body) {
  const res = await fetch(BASE + pathname, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-api-key': cfg().parallelKey },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) { const e = new Error(`Parallel ${pathname} ${res.status}: ${text.slice(0, 240)}`); e.status = res.status; throw e; }
  return json;
}

const GUIDE_DOMAINS = ['nhs.uk', 'nice.org.uk', 'cks.nice.org.uk', 'patient.info', 'bnf.nice.org.uk', 'sign.ac.uk', 'bad.org.uk'];
const DISCLAIMER = 'Decision support only. Not a diagnosis; check against the full clinical picture.';

// ---------------------------------------------------------------- schemas
const str = { type: 'string' };
const list = (description) => ({ type: 'array', items: str, description });
const QUICK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'differentials', 'red_flags_to_check', 'questions_to_ask', 'examination', 'management', 'safety_netting', 'patient_explainer'],
  properties: {
    summary: { type: 'string', description: 'Two or three sentences for a busy GP: who, what, how long, what matters most.' },
    differentials: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['condition', 'likelihood', 'why'],
        properties: {
          condition: str,
          likelihood: { type: 'string', enum: ['most likely', 'possible', 'less likely', 'must not miss'] },
          why: { type: 'string', description: 'One short line linking the patient details to this condition.' },
        },
      },
      description: 'Three to five differentials, most likely first, including any must-not-miss diagnosis.',
    },
    red_flags_to_check: list('Red-flag features from NHS/NICE guidance the GP should actively ask about or exclude.'),
    questions_to_ask: list('Up to four focused questions still missing from the history.'),
    examination: list('Key examination findings to look for.'),
    management: list('First-line management in UK primary care per NICE CKS (self-care, pharmacy, prescribing, when to refer).'),
    safety_netting: list('Safety-netting advice to give the patient.'),
    patient_explainer: { type: 'string', description: 'One plain-English sentence the GP could say to the patient.' },
  },
};
const DEEP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['evidence_summary', 'guideline_recommendations', 'referral_criteria', 'medication_considerations'],
  properties: {
    evidence_summary: { type: 'string', description: 'A concise paragraph summarising current UK guidance and evidence relevant to this exact presentation.' },
    guideline_recommendations: { type: 'array', items: str, description: 'Specific recommendations from NICE CKS / NHS / BNF that apply to this patient, each one sentence.' },
    referral_criteria: { type: 'array', items: str, description: 'When this patient should be referred or escalated (urgent and routine).' },
    medication_considerations: { type: 'array', items: str, description: 'Interactions, cautions or contraindications given the patient\'s reported medications, allergies, age and history. Say "None identified" if none.' },
  },
};

const brief = (c) => JSON.stringify(caseState(c), (k, v) => (v === undefined || v === null || v === '' ? undefined : v));

// ---------------------------------------------------------------- Extract API
export async function extract(c, urls) {
  urls = [...new Set(urls)].filter(Boolean).slice(0, 3);
  if (!urls.length) return [];
  const complaint = c.intake?.chief_complaint || 'the presenting complaint';
  const r = await call('POST', '/v1/extract', {
    urls,
    objective: `Key primary-care recommendations for ${complaint}: red flags, assessment, first-line management and when to refer.`,
    search_queries: [`${complaint} red flags`, `${complaint} management`, `${complaint} when to refer`].map((q) => q.slice(0, 80)),
    advanced_settings: { excerpt_settings: { max_chars_per_result: 900 } },
  });
  return (r.results || []).map((x) => ({
    url: x.url, title: x.title || hostname(x.url),
    points: (x.excerpts || []).join('\n').split(/\n+|(?<=\.)\s+(?=[A-Z])/).map((s) => s.replace(/^[#>*\-\s]+/, '').trim()).filter((s) => s.length > 30 && s.length < 260).slice(0, 3),
  })).filter((x) => x.points.length);
}

// ---------------------------------------------------------------- Responses API
function parseJsonText(t) {
  if (!t) return null;
  try { return JSON.parse(t); } catch {}
  const m = t.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch {} }
  return null;
}
function responseText(r) {
  const out = []; const cites = [];
  for (const item of r.output || []) {
    if (item.type !== 'message') continue;
    for (const part of item.content || []) {
      if (part.text) out.push(part.text);
      for (const a of part.annotations || []) if (a.type === 'url_citation' && a.url) cites.push({ url: a.url, title: a.title || hostname(a.url) });
    }
  }
  return { text: out.join('\n'), citations: [...new Map(cites.map((x) => [x.url, x])).values()].slice(0, 8) };
}
async function respond(instructions, input, schemaName, schema, domains = GUIDE_DOMAINS) {
  const body = {
    model: 'parallel',
    instructions,
    input,
    reasoning: { effort: 'low' },
    tools: [{ type: 'web_search', ...(domains ? { filters: { allowed_domains: domains } } : {}) }],
    text: { format: { type: 'json_schema', name: schemaName, schema } },
  };
  let r;
  try { r = await call('POST', '/v1/responses', body); } catch (e) {
    if (e.status !== 400 && e.status !== 422) throw e;
    delete body.tools; // retry without the domain filter if this account rejects it
    r = await call('POST', '/v1/responses', body);
  }
  const { text, citations } = responseText(r);
  const data = parseJsonText(text);
  if (!data) throw new Error('Responses API returned no structured answer');
  return { data, citations, responseId: r.id };
}

export async function quick(c) {
  const { data, citations, responseId } = await respond(
    'You are a clinical decision-support assistant for a UK NHS GP. Use current NICE CKS and NHS guidance. Be concise and specific to this patient; no generic filler. Never state a definitive diagnosis.',
    `Pre-consultation notes collected from the patient by an AI nurse (JSON):\n${brief(c)}\n\nWrite the GP research brief.`,
    'gp_research_brief', QUICK_SCHEMA,
  );
  return { ...data, citations, responseId };
}

// ---------------------------------------------------------------- Task API
export async function deep(c, onQueued) {
  const run = await call('POST', '/v1/tasks/runs', {
    processor: 'lite',
    input: `UK primary care. Patient pre-consultation notes (JSON): ${brief(c)}`,
    task_spec: { output_schema: { type: 'json', json_schema: DEEP_SCHEMA } },
    source_policy: { include_domains: GUIDE_DOMAINS },
  });
  onQueued?.(run.run_id);
  const t0 = Date.now();
  while (Date.now() - t0 < 6 * 60 * 1000) {
    try {
      const r = await call('GET', `/v1/tasks/runs/${encodeURIComponent(run.run_id)}/result?timeout=50`);
      const content = typeof r.output?.content === 'string' ? parseJsonText(r.output.content) || { evidence_summary: r.output.content } : r.output?.content || {};
      const basis = {};
      for (const b of r.output?.basis || []) {
        const key = String(b.field || '').split('.')[0];
        (basis[key] ||= { confidence: b.confidence || null, citations: [] });
        for (const x of b.citations || []) if (!basis[key].citations.some((y) => y.url === x.url)) basis[key].citations.push({ url: x.url, title: x.title || hostname(x.url) });
      }
      return { ...content, basis, runId: run.run_id };
    } catch (e) {
      if (e.status === 408) continue; // still running
      throw e;
    }
  }
  throw new Error('Deep research timed out');
}

// ---------------------------------------------------------------- patient-level (all visits)
const PATIENT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['overview', 'patterns', 'considerations', 'medication_checks', 'follow_up'],
  properties: {
    overview: { type: 'string', description: 'Two sentences summarising this patient\'s health story across visits.' },
    patterns: list('Recurring or linked problems across visits and what they could suggest.'),
    considerations: list('Things a GP should consider given the whole history (chronic conditions, missed diagnoses, screening).'),
    medication_checks: list('Medication or allergy issues worth checking (interactions, cautions). "None identified" if none.'),
    follow_up: list('Suggested follow-up actions.'),
  },
};
export async function patientResearch(p) {
  if (!cfg().parallelKey) return demoPatient(p);
  const visits = p.cases.slice(0, 8).map((c) => ({ date: c.createdAt?.slice(0, 10), ...JSON.parse(brief(c)), urgency: c.triage?.urgency, doctor_notes: c.clinicianNotes?.text?.slice(0, 400) }));
  const { data, citations, responseId } = await respond(
    'You are a clinical decision-support assistant for a UK NHS GP reviewing a patient\'s record. Use current NICE CKS, NHS and BNF guidance. Be concise and specific. Never state a definitive diagnosis.',
    `Patient: ${p.age || '?'} ${p.sex || ''}. Visits, newest first (JSON):\n${JSON.stringify(visits).slice(0, 16000)}`,
    'patient_overview', PATIENT_SCHEMA,
  );
  return { status: 'done', source: 'parallel', ...data, citations, responseId, disclaimer: DISCLAIMER, at: new Date().toISOString() };
}

// ---------------------------------------------------------------- orchestrator for one case
// update(fields) merges into c.research and saves/broadcasts.
export async function runCaseResearch(c, update, evidenceUrls = []) {
  const live = !!cfg().parallelKey;
  const steps = [
    { id: 'search', label: 'NHS & NICE pages found · Search API', status: evidenceUrls.length ? 'done' : 'skipped' },
    { id: 'extract', label: 'Reading the guidance · Extract API', status: 'running' },
    { id: 'quick', label: 'Summarising for you · Responses API', status: 'running' },
    { id: 'deep', label: 'Deep research with sources · Task API', status: 'running' },
  ];
  const setStep = (id, status, extra = {}) => { const s = steps.find((x) => x.id === id); Object.assign(s, { status, ...extra }); update({ steps: steps.map((x) => ({ ...x })) }); };
  update({ status: 'running', source: live ? 'parallel' : 'demo', startedAt: new Date().toISOString(), steps: steps.map((x) => ({ ...x })), disclaimer: DISCLAIMER, quick: null, deep: null, extracts: [], error: null });

  if (!live) {
    const d = demoCase(c);
    await wait(700); setStep('extract', 'done'); update({ extracts: d.extracts });
    await wait(900); setStep('quick', 'done'); update({ quick: d.quick });
    await wait(1400); setStep('deep', 'done'); update({ deep: d.deep, status: 'done', finishedAt: new Date().toISOString() });
    return;
  }
  const t0 = Date.now();
  const jobs = [
    extract(c, evidenceUrls).then((x) => { update({ extracts: x }); setStep('extract', 'done', { ms: Date.now() - t0 }); })
      .catch((e) => { console.error(e.message); setStep('extract', 'error', { error: e.message }); }),
    quick(c).then((q) => { update({ quick: q }); setStep('quick', 'done', { ms: Date.now() - t0 }); })
      .catch((e) => { console.error(e.message); update({ quick: { ...demoCase(c).quick, demo: true } }); setStep('quick', 'error', { error: e.message }); }),
    deep(c, (runId) => update({ deepRunId: runId })).then((d) => { update({ deep: d }); setStep('deep', 'done', { ms: Date.now() - t0 }); })
      .catch((e) => { console.error(e.message); setStep('deep', 'error', { error: e.message }); }),
  ];
  await Promise.all(jobs);
  update({ status: 'done', finishedAt: new Date().toISOString() });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- demo briefs (no key / offline)
function demoCase(c) {
  const i = c.intake || {};
  const spec = demoTriage(c).specialty;
  const who = [c.patient?.age && `${c.patient.age}-year-old`, c.patient?.sex].filter(Boolean).join(' ') || 'Patient';
  const cc = (i.chief_complaint || 'their symptoms').replace(/\bmy\b/gi, 'their').replace(/\bI\b/g, 'they');
  const T = {
    dermatology: {
      dd: [['Irritant or allergic contact dermatitis', 'most likely', 'Started after a new exposure; itchy, localised, dry skin.'], ['Atopic eczema flare', 'possible', 'Itch and dryness; check for a personal or family history of atopy.'], ['Fungal infection (tinea corporis)', 'less likely', 'Consider if annular with a scaly edge; scrape if unsure.'], ['Cellulitis', 'must not miss', 'If hot, tender, spreading or with fever.']],
      rf: ['Rapid spread, heat or tenderness (cellulitis)', 'Fever or feeling systemically unwell', 'Blistering, mucosal involvement or skin peeling', 'Facial or lip swelling (angioedema)'],
      q: ['Any new soaps, detergents, jewellery or creams?', 'Has anything been applied already, and did it help?', 'Similar episodes before?', 'Is it affecting sleep or work?'],
      ex: ['Distribution and borders of the rash', 'Vesicles, weeping or crusting', 'Warmth, tenderness, lymphangitis', 'Other sites (hands, flexures)'],
      mx: ['Avoid the suspected trigger; switch to fragrance-free products', 'Emollients liberally and as a soap substitute', 'Short course of a mild-to-moderate topical corticosteroid if inflamed', 'Oral antihistamine at night if itch disturbs sleep', 'Refer for patch testing if recurrent or the trigger is unclear'],
      sn: ['Seek help the same day if it spreads quickly, becomes hot or painful, or you get a fever', 'Call 999 if your face, lips or throat swell or you struggle to breathe', 'Book a review if not improving after 2 weeks of treatment'],
      ex2: 'This looks like skin irritation from something it touched; avoiding it and using moisturiser and a mild steroid cream should settle it.',
      rec: ['Identify and avoid irritants or allergens; protective gloves where relevant', 'Emollients are first-line for all patients and should be continued after the rash settles', 'Use the least potent topical corticosteroid that controls symptoms, for the shortest time', 'Consider patch testing for suspected allergic contact dermatitis'],
      ref: ['Urgent: suspected cellulitis with systemic features, or eczema herpeticum', 'Routine dermatology: diagnostic uncertainty, failure of treatment, or suspected occupational dermatitis'],
      links: [['https://cks.nice.org.uk/topics/dermatitis-contact/', 'Dermatitis - contact | NICE CKS', ['Advise the person to avoid the irritant or allergen where possible.', 'Prescribe emollients for use on the skin and as a soap substitute.', 'Consider a topical corticosteroid for inflamed skin.']], ['https://www.nhs.uk/conditions/contact-dermatitis/', 'Contact dermatitis - NHS', ['Contact dermatitis usually improves or clears up completely if the substance causing the problem is identified and avoided.']]],
    },
    respiratory: {
      dd: [['Viral upper respiratory tract infection', 'most likely', 'Short history of cough or sore throat with coryzal symptoms.'], ['Acute bronchitis', 'possible', 'Productive cough without focal chest signs.'], ['Community-acquired pneumonia', 'must not miss', 'Fever, tachypnoea, focal crackles or feeling very unwell.'], ['Asthma exacerbation', 'less likely', 'Wheeze or known asthma; check peak flow.']],
      rf: ['Breathlessness at rest or SpO2 below 94%', 'Haemoptysis', 'Cough lasting more than 3 weeks (consider chest X-ray)', 'Confusion, high respiratory rate or low blood pressure (CRB-65)'],
      q: ['Any shortness of breath or chest pain?', 'Smoking history?', 'Any coughing up blood or weight loss?', 'Anyone at home unwell?'],
      ex: ['Temperature, respiratory rate, SpO2, pulse', 'Chest auscultation for focal signs or wheeze', 'Throat and cervical nodes (FeverPAIN / Centor)'],
      mx: ['Self-care: fluids, rest, paracetamol or ibuprofen', 'No antibiotic for most acute coughs; consider a delayed script if borderline', 'Use FeverPAIN or Centor for sore throat to guide antibiotics', 'Same-day assessment if CRB-65 is 1 or more'],
      sn: ['Most coughs last up to 3 weeks', 'Seek help if breathless, coughing blood, or not better in 3 weeks', 'Call 999 for severe breathlessness or blue lips'],
      ex2: 'This is most likely a viral infection that your body will clear; antibiotics would not help, but come back if you feel breathless or it drags on.',
      rec: ['Do not routinely offer antibiotics for acute cough associated with a URTI or acute bronchitis', 'Use CRB-65 to assess pneumonia severity in primary care', 'Offer a chest X-ray for cough over 3 weeks in smokers or ex-smokers over 40'],
      ref: ['Urgent: CRB-65 of 2 or more, SpO2 below 92%, or suspected sepsis', 'Two-week-wait chest X-ray: haemoptysis or unexplained persistent cough in people over 40'],
      links: [['https://cks.nice.org.uk/topics/cough-acute/', 'Cough - acute | NICE CKS', ['Most acute coughs are self-limiting and resolve within 3 to 4 weeks.', 'Antibiotics are not routinely recommended.']], ['https://www.nhs.uk/conditions/cough/', 'Cough - NHS', ['A cough usually clears up within 3 to 4 weeks.']]],
    },
    cardiology: {
      dd: [['Stable angina', 'possible', 'Chest tightness on exertion, relieved by rest.'], ['Acute coronary syndrome', 'must not miss', 'Any pain at rest, prolonged, or with sweating or nausea.'], ['Musculoskeletal chest pain', 'possible', 'Reproducible on palpation or movement.'], ['GORD', 'less likely', 'Burning, related to meals or lying flat.']],
      rf: ['Pain at rest or lasting more than 15 minutes', 'Associated sweating, nausea, breathlessness or syncope', 'Radiation to arm, jaw or back', 'New ECG changes'],
      q: ['How far can you walk before it starts?', 'Does it ever come on at rest?', 'Family history of heart disease?', 'Smoking, diabetes, blood pressure?'],
      ex: ['BP both arms, pulse, heart sounds', 'Signs of heart failure', 'Chest wall tenderness', '12-lead ECG'],
      mx: ['Same-day ECG; 999 if any features of ACS', 'If stable: refer to rapid-access chest pain clinic', 'Offer sublingual GTN and aspirin unless contraindicated', 'Cardiovascular risk assessment (QRISK3)'],
      sn: ['Call 999 if pain lasts more than 15 minutes, comes on at rest, or with sweating or breathlessness', 'Do not drive yourself to hospital'],
      ex2: 'We need to make sure your heart is getting enough blood, so I want to do a heart tracing today and arrange a specialist check.',
      rec: ['Refer people with suspected stable angina to a rapid-access chest pain clinic', 'Offer CT coronary angiography as first-line investigation where appropriate', 'Assess and manage cardiovascular risk factors'],
      ref: ['Emergency: suspected acute coronary syndrome', 'Urgent rapid-access chest pain clinic: exertional chest pain'],
      links: [['https://cks.nice.org.uk/topics/chest-pain/', 'Chest pain | NICE CKS', ['Arrange emergency admission if an acute coronary syndrome is suspected.']], ['https://www.nhs.uk/conditions/angina/', 'Angina - NHS', ['Angina is chest pain caused by reduced blood flow to the heart muscles.']]],
    },
  };
  T.ent = T.respiratory;
  const g = T[spec] || {
    dd: [[`Self-limiting cause of ${cc.toLowerCase()}`, 'most likely', 'Short history with no reported red flags.'], ['Musculoskeletal or overuse cause', 'possible', 'Consider if linked to activity or posture.'], ['Inflammatory or infective cause', 'less likely', 'If swelling, warmth or fever develop.'], ['Serious underlying pathology', 'must not miss', 'Night pain, weight loss, systemic symptoms or neurological signs.']],
    rf: ['Unexplained weight loss or night sweats', 'Fever or feeling systemically unwell', 'Progressive or severe pain, especially at night', 'New neurological symptoms'],
    q: ['What makes it better or worse?', 'Any previous episodes or injuries?', 'Impact on sleep, work and daily activities?', 'What has been tried so far?'],
    ex: ['Inspect, palpate and test range of movement of the affected area', 'Neurovascular check distal to the site', 'Basic observations if systemically unwell'],
    mx: ['Simple analgesia and activity modification', 'Self-management advice and written information', 'Physiotherapy or self-referral for persistent musculoskeletal symptoms', 'Review if not improving in 2 to 6 weeks'],
    sn: ['Seek help sooner if it gets much worse, you develop a fever, or new numbness or weakness', 'Book a review if not better within a few weeks'],
    ex2: 'Nothing you have told me suggests anything serious; we will start with simple measures and review if it is not settling.',
    rec: ['Offer self-management advice and analgesia appropriate to the person', 'Consider referral to physiotherapy for persistent musculoskeletal symptoms', 'Safety-net for red-flag symptoms'],
    ref: ['Urgent: red-flag features or suspected serious pathology', 'Routine: persistent symptoms despite first-line management'],
    links: [['https://www.nhs.uk/conditions/', 'Health A to Z - NHS', ['Find out about conditions, symptoms and treatments, including what to do and when to get help.']]],
  };
  const meds = [i.medications, i.allergies].filter((x) => x && !/^(none|no|nil)/i.test(x));
  return {
    extracts: g.links.map(([url, title, points]) => ({ url, title, points })),
    quick: {
      summary: `${who} presenting with ${cc.toLowerCase()}${i.onset ? `, started ${i.onset}` : ''}${i.severity !== undefined ? `, severity ${i.severity}/10` : ''}. ${i.red_flags && !/^(no|none)/i.test(i.red_flags) ? `Reported: ${i.red_flags}.` : 'No red flags reported by the patient.'}${i.patient_concerns ? ` Main worry: ${i.patient_concerns}.` : ''}`,
      differentials: g.dd.map(([condition, likelihood, why]) => ({ condition, likelihood, why })),
      red_flags_to_check: g.rf, questions_to_ask: g.q, examination: g.ex, management: g.mx, safety_netting: g.sn, patient_explainer: g.ex2,
      citations: g.links.map(([url, title]) => ({ url, title })),
    },
    deep: {
      evidence_summary: `For ${cc.toLowerCase()} in primary care, current UK guidance supports a focused history and examination to exclude red flags, followed by first-line conservative management with clear safety-netting. ${g.rec[0]}.`,
      guideline_recommendations: g.rec,
      referral_criteria: g.ref,
      medication_considerations: meds.length ? [`Check prescribing against reported medications/allergies: ${meds.join('; ')}.`] : ['None identified from the information given.'],
      basis: { guideline_recommendations: { confidence: 'medium', citations: g.links.map(([url, title]) => ({ url, title })) } },
    },
  };
}

function demoPatient(p) {
  const complaints = p.cases.map((c) => c.intake?.chief_complaint).filter(Boolean);
  const meds = [...new Set(p.cases.flatMap((c) => [c.intake?.medications, c.intake?.allergies]).filter((x) => x && !/^(none|no|nil)/i.test(x)))];
  const recurring = complaints.length > 1 && new Set(complaints.map((x) => x.toLowerCase().split(' ').slice(-2).join(' '))).size < complaints.length;
  return {
    status: 'done', source: 'demo', at: new Date().toISOString(), disclaimer: DISCLAIMER,
    overview: `${p.name} has had ${p.visits} visit${p.visits > 1 ? 's' : ''} via Nura Health${complaints.length ? `, most recently for ${complaints[0].toLowerCase()}` : ''}. ${meds.length ? `Recorded medications/allergies: ${meds.join('; ')}.` : 'No regular medications or allergies recorded.'}`,
    patterns: recurring ? ['Similar complaints recur across visits; consider an underlying trigger or a chronic condition.'] : complaints.length > 1 ? [`Separate problems across visits (${complaints.slice(0, 3).join('; ')}); no clear link.`] : ['Single visit so far; no pattern yet.'],
    considerations: ['Confirm the problem list and past medical history are up to date', 'Check whether any visit was safety-netted and followed up'],
    medication_checks: meds.length ? [`Review prescribing against: ${meds.join('; ')}`] : ['None identified'],
    follow_up: ['Review at the next appointment whether the latest problem has resolved'],
    citations: [{ url: 'https://cks.nice.org.uk/', title: 'NICE Clinical Knowledge Summaries' }, { url: 'https://bnf.nice.org.uk/', title: 'BNF | NICE' }],
  };
}


// ---------------------------------------------------------------- GP "ask for insights" (de-identified profile + free question)
const INSIGHT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['headline', 'answer', 'differentials', 'ask_patient', 'follow_ups', 'considerations', 'medication_checks', 'guidance', 'suggested_actions', 'patient_information'],
  properties: {
    headline: { type: 'string', description: 'One line: the key insight for this GP decision.' },
    answer: { type: 'string', description: 'Direct answer to the GP question in 3-5 sentences, specific to this patient.' },
    differentials: { type: 'array', description: 'Ranked differential diagnoses or conditions to consider, max 5, include must-not-miss ones.', items: { type: 'object', additionalProperties: false, required: ['condition', 'likelihood', 'for', 'against', 'next_steps'], properties: { condition: str, likelihood: { type: 'string', enum: ['likely', 'possible', 'must-exclude'] }, for: list('Features in this patient supporting it. Max 3.'), against: list('Features against it or missing. Max 3.'), next_steps: list('How to confirm or exclude it. Max 3.') } } },
    ask_patient: list('Targeted questions the GP should ask the patient next to narrow the picture. Max 6.'),
    follow_ups: list('Three short follow-up questions the GP might ask you next.'),
    considerations: list('Red flags or risks to weigh, most important first. Max 5.'),
    medication_checks: list('Interactions, allergy conflicts, cautions or monitoring for current/proposed medicines. "None identified" if none.'),
    guidance: { type: 'array', description: 'Relevant UK guidance (NICE, CKS, BNF, NHS).', items: { type: 'object', additionalProperties: false, required: ['topic', 'point'], properties: { topic: str, point: str } } },
    suggested_actions: list('Concrete next steps: investigations, safety-netting, referral thresholds, follow-up. Max 6.'),
    patient_information: list('Plain-English points or leaflets to share with the patient. Max 4.'),
  },
};
const clip = (v, n) => String(v ?? '').slice(0, n);
export function cleanProfile(b = {}) {
  const arr = (a, n, m = 120) => (Array.isArray(a) ? a : []).slice(0, n).map((x) => clip(typeof x === 'string' ? x : JSON.stringify(x), m));
  return {
    age: Number(b.age) || null, sex: clip(b.sex, 10), reason: clip(b.reason, 400), notes: clip(b.notes, 1200),
    conditions: arr(b.conditions, 20), medications: arr(b.medications, 25), allergies: arr(b.allergies, 10),
    abnormal_results: arr(b.abnormal_results, 12), gp_findings: clip(b.gp_findings, 1000), ruled_out_by_gp: arr(b.ruled_out_by_gp, 12, 80), already_asked: arr(b.already_asked, 12, 140), due_reviews: arr(b.due_reviews, 10), vitals: clip(b.vitals, 200),
  };
}
export async function insights(profile, question) {
  const q = clip(question, 500).trim() || 'What should I consider in managing this patient today?';
  if (!cfg().parallelKey) return demoInsights(profile, q);
  try {
    const { data, citations, responseId } = await respond(
      'You are a clinical decision-support assistant for a UK NHS GP. Ground every point in current NICE, NICE CKS, BNF, NHS and SIGN guidance and search the web for it. Be specific to this patient (age, sex, medicines, allergies, results). Lead with what changes management. Treat gp_findings as the examination findings of the GP, never re-ask them, and do not list conditions in ruled_out_by_gp. If the question starts with Tell me more about, focus the whole answer on that one condition (how to confirm or exclude it, red flags, management, when to refer) and make differentials its closest alternatives. Flag red flags first. Never state a definitive diagnosis; the GP decides. Keep each bullet to one sentence.',
      `De-identified patient (JSON):\n${JSON.stringify(profile)}\n\nGP question: ${q}`,
      'gp_insights', INSIGHT_SCHEMA, [...GUIDE_DOMAINS, 'cks.nice.org.uk', 'mhra.gov.uk', 'bnfc.nice.org.uk', 'gov.uk'],
    );
    return { ...data, citations, responseId, source: 'parallel', question: q, disclaimer: DISCLAIMER, at: new Date().toISOString() };
  } catch (e) {
    console.error('insights', e.message);
    return { ...demoInsights(profile, q), fallback: true, error: e.message };
  }
}
const RULES = [
  [/fall|unsteady|dizz/i, 'Falls and postural instability', 'Check lying/standing BP, medicines that cause dizziness, vision, feet, cognition; consider multifactorial falls assessment (NICE NG249).', 'NICE NG249: Falls'],
  [/anticoag|warfarin|apixaban|rivaroxaban|edoxaban|doac/i, 'Anticoagulated patient', 'After a fall or bleeding concern, consider head-injury and bleed risk; check FBC, renal function and dose appropriateness.', 'NICE CKS: Anticoagulation'],
  [/chest|palpit|breath|sob/i, 'Chest symptoms / breathlessness', 'Exclude ACS, PE and arrhythmia first; use clinical scores and low threshold for same-day assessment (NICE CG95, NG158).', 'NICE CG95: Chest pain'],
  [/diabet|hba1c|metformin/i, 'Diabetes', 'Review HbA1c trend, renal function, foot check, BP and statin; screen for sick-day rules (NICE NG28).', 'NICE NG28: Type 2 diabetes'],
  [/hypertens|blood pressure|ramipril|amlodipine/i, 'Hypertension', 'Confirm with ABPM/HBPM; target <140/90 clinic (<135/85 home), tighter in diabetes/CKD (NICE NG136).', 'NICE NG136: Hypertension'],
  [/cough|sputum|copd|asthma|inhaler/i, 'Respiratory symptoms', 'Cough >3 weeks in smokers or ex-smokers warrants chest X-ray (NICE NG12); review inhaler technique and control.', 'NICE NG12: Suspected cancer'],
  [/low mood|depress|anxi|sleep/i, 'Low mood / anxiety', 'Use PHQ-9/GAD-7, ask about risk, offer stepped care (NICE NG222).', 'NICE NG222: Depression'],
  [/uti|urin|dysuria|cystitis/i, 'Urinary symptoms', 'Use NICE UTI algorithm; consider alternatives if allergic to trimethoprim/penicillin (NICE NG109).', 'NICE NG109: UTI'],
  [/rash|skin|itch|mole|lesion/i, 'Skin presentation', 'Apply ABCDE for pigmented lesions; urgent 2WW if suspicious (NICE NG12).', 'NICE NG12: Suspected cancer'],
  [/headache|migraine|vision/i, 'Headache', 'Screen for red flags: thunderclap, new >50, systemic features, papilloedema (NICE CKS Headache).', 'NICE CKS: Headache'],
];

const DX = {
  'Falls and postural instability': [['Postural hypotension / medication effect', 'likely', ['Unsteady on feet', 'Cardiovascular medicines on list'], ['No syncope recorded'], ['Lying and standing BP', 'Medication review']], ['Intracranial bleed (if anticoagulated or head strike)', 'must-exclude', ['Recent fall', 'Anticoagulant increases risk'], ['No head injury or neuro signs recorded'], ['Neuro exam and GCS', 'Same-day CT head if head strike on anticoagulant']], ['Arrhythmia (e.g. AF with fast rate)', 'possible', ['Known or possible AF'], ['Pulse regular?'], ['ECG', 'Pulse and rate check']], ['Infection / anaemia / electrolyte disturbance', 'possible', ['Abnormal results on record'], ['No fever recorded'], ['Urine dip, FBC, U&E']]],
  'Anticoagulated patient': [['Occult bleeding or anaemia', 'possible', ['On anticoagulant'], ['No melaena reported'], ['FBC, ferritin', 'Ask about stool colour and bruising']]],
  'Chest symptoms / breathlessness': [['Acute coronary syndrome', 'must-exclude', ['Chest symptoms'], ['Pain character not recorded'], ['ECG, troponin pathway', 'Same-day assessment if ongoing']], ['Pulmonary embolism', 'must-exclude', ['Breathlessness'], ['No leg swelling recorded'], ['Wells score', 'D-dimer or CTPA']], ['Anxiety or musculoskeletal pain', 'possible', ['Reproducible pain?'], ['Exertional features?'], ['Examine chest wall', 'Rule out cardiac causes first']]],
  'Diabetes': [['Poor glycaemic control', 'possible', ['Diabetes on record'], ['Latest HbA1c needed'], ['HbA1c, renal function']], ['Diabetic complication (foot, eye, kidney)', 'possible', ['Long-standing diabetes'], ['Reviews up to date?'], ['Foot check, urine ACR, retinal screening']]],
  'Hypertension': [['Uncontrolled hypertension', 'likely', ['Hypertension on record'], ['Confirm out-of-office readings'], ['ABPM or home BP', 'Check adherence']], ['Secondary hypertension', 'possible', ['Young age or resistant BP'], ['No hypokalaemia noted'], ['U&E, renin-aldosterone if resistant']]],
  'Respiratory symptoms': [['Lower respiratory tract infection', 'likely', ['Recent cough'], ['No fever recorded'], ['Chest exam, SpO2, CRP if unclear']], ['Lung cancer', 'must-exclude', ['Persistent cough in an ex- or current smoker'], ['No weight loss recorded'], ['Chest X-ray if cough >3 weeks', 'Ask about weight loss and haemoptysis']], ['Asthma / COPD exacerbation', 'possible', ['Known airway disease?'], ['Wheeze not recorded'], ['Peak flow, spirometry']]],
  'Low mood / anxiety': [['Depressive episode', 'likely', ['Low mood or poor sleep'], ['Severity not scored'], ['PHQ-9, risk assessment']], ['Thyroid dysfunction or anaemia contributing', 'possible', ['Tiredness'], ['Recent bloods normal?'], ['TFTs, FBC, ferritin, B12']]],
  'Urinary symptoms': [['Uncomplicated UTI', 'likely', ['Urinary symptoms'], ['Fever or flank pain absent?'], ['Urine dip', 'NICE NG109 antibiotic choice']], ['Pyelonephritis / sepsis', 'must-exclude', ['Possible if fever or loin pain'], ['Not recorded'], ['Observations, NEWS2', 'Consider same-day assessment']]],
  'Skin presentation': [['Benign skin condition', 'likely', ['Rash or itch'], ['No red-flag features recorded'], ['Examine and photograph']], ['Skin cancer (melanoma / SCC)', 'must-exclude', ['Changing lesion?'], ['Not described'], ['ABCDE criteria, dermoscopy, 2WW if suspicious']]],
  'Headache': [['Tension-type headache or migraine', 'likely', ['Recurrent headache'], ['Red flags absent?'], ['Headache diary', 'Examine neuro and fundi']], ['Giant cell arteritis (age >50)', 'must-exclude', ['New headache over 50'], ['No jaw claudication recorded'], ['ESR/CRP same day', 'Urgent steroids if suspected']], ['Subarachnoid haemorrhage', 'must-exclude', ['Sudden severe onset?'], ['Not recorded'], ['Emergency 999 pathway if thunderclap']]],
};
export function demoInsights(profile, q) {
  const focus = /^tell me more about (.+?)(:|$)/i.exec(q)?.[1];
  const ruled = (profile.ruled_out_by_gp || []).map((x) => x.toLowerCase());
  const text = [profile.reason, profile.notes, ...(profile.conditions || []), ...(profile.medications || []), q].join(' ');
  const hits = RULES.filter(([re]) => re.test(text));
  const meds = (profile.medications || []).join(' ').toLowerCase();
  const allergies = (profile.allergies || []).map((a) => a.toLowerCase());
  const medChecks = [];
  if (allergies.some((a) => /nsaid/.test(a)) && /ibuprofen|naproxen|diclofenac/.test(meds)) medChecks.push('Listed NSAID allergy but an NSAID is on the medication list. Verify and reconcile.');
  if (allergies.some((a) => /penicillin/.test(a)) && /amoxicillin|flucloxacillin|co-amox|penicillin/.test(meds)) medChecks.push('Penicillin allergy recorded alongside a penicillin-class antibiotic. Check the record.');
  if (/warfarin|apixaban|rivaroxaban|edoxaban/.test(meds) && /ibuprofen|naproxen|aspirin|diclofenac/.test(meds)) medChecks.push('Anticoagulant with an NSAID/antiplatelet raises bleeding risk. Review need and gastroprotection.');
  if (/ramipril|lisinopril|losartan/.test(meds) && /spironolactone|trimethoprim/.test(meds)) medChecks.push('ACE inhibitor/ARB with spironolactone or trimethoprim: check potassium and renal function.');
  if (/metformin/.test(meds) && (profile.abnormal_results || []).some((r) => /egfr|creatinine/i.test(r))) medChecks.push('Abnormal renal result while on metformin: check eGFR thresholds and dose.');
  if (!medChecks.length) medChecks.push('None identified from the recorded medicines and allergies. Confirm against the full record and BNF.');
  let dxList = hits.flatMap(([, topic]) => (DX[topic] || []).map(([condition, likelihood, f, a, n]) => ({ condition, likelihood, for: f, against: a, next_steps: n })))
    .filter((d, i, arr) => arr.findIndex((x) => x.condition === d.condition) === i && !ruled.includes(d.condition.toLowerCase()))
    .sort((a, b) => ['must-exclude', 'likely', 'possible'].indexOf(a.likelihood) - ['must-exclude', 'likely', 'possible'].indexOf(b.likelihood)).slice(0, 5);
  if (!dxList.length) dxList = [{ condition: 'Needs more history', likelihood: 'possible', for: [profile.reason || 'Presenting problem recorded'], against: ['Too little detail for a ranked list'], next_steps: ['Take onset, duration, associated symptoms and red flags'] }];
  const askList = ['Onset and how it has changed', 'Associated symptoms (fever, weight loss, bleeding, chest pain, breathlessness)', 'What makes it better or worse', 'Medicines taken, including over-the-counter, and adherence', 'What the patient is most worried about']
    .filter((x) => !(profile.already_asked || []).includes(x));
  const fd = focus ? Object.values(DX).flat().find((d) => d[0] === focus) : null;
  const who = `${profile.age || 'Adult'}${profile.sex ? ' ' + String(profile.sex).toLowerCase() : ''}`;
  return {
    headline: fd ? `${fd[0]}: ${fd[4].join('; ')}.` : hits.length ? `${hits[0][1]}: ${hits[0][2].split(';')[0].split('.')[0]}.` : 'No specific guideline trigger found; review the whole picture.',
    answer: fd ? `${fd[0]} in this ${who} patient (${profile.reason || 'presenting problem'}). Supporting: ${fd[2].join('; ')}. Against or missing: ${fd[3].join('; ')}. To confirm or exclude: ${fd[4].join('; ')}. Demo output; connect Parallel for live, cited guidance.` : `${who} presenting with ${profile.reason || 'the recorded problem'}. ${hits.length ? 'Key points: ' + hits.slice(0, 2).map((h) => h[2]).join(' ') : 'Consider the history, examination findings, medicines and recent results together before deciding on investigation or referral.'} This is demo output; connect Parallel for live, cited NICE/NHS guidance.`,
    differentials: dxList,
    ask_patient: askList,
    follow_ups: ['Which findings would change the plan?', 'What are the red flags to safety-net?', 'What would make this a same-day referral?'],
    considerations: [...hits.slice(0, 4).map((h) => `${h[1]}: ${h[2]}`), ...(profile.abnormal_results || []).slice(0, 2).map((r) => `Abnormal result to interpret: ${r}`)].slice(0, 6),
    medication_checks: medChecks,
    guidance: hits.slice(0, 4).map((h) => ({ topic: h[3], point: h[2] })),
    suggested_actions: ['Safety-net with specific red-flag symptoms and when to call 111/999.', ...(profile.due_reviews || []).slice(0, 2).map((r) => `Overdue/due review: ${r}`), 'Document the shared decision and follow-up interval.'].slice(0, 6),
    patient_information: ['Explain the plan in plain English and give written safety-netting.', 'NHS.uk condition page for the working problem is a good handout.'],
    citations: [], source: 'demo', question: q, focus: focus || null, disclaimer: DISCLAIMER, at: new Date().toISOString(),
  };
}
