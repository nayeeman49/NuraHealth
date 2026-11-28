// Turns one long dictated answer (e.g. via Wispr Flow) into the intake fields.
// Rule-based, runs in the browser, no API needed. The patient reviews the result before sending.

const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const BODY = 'lower back|upper back|back|head|forehead|temples?|face|eyes?|ears?|nose|sinuses|mouth|jaw|teeth|tooth|gums?|tongue|throat|neck|shoulders?|arms?|elbows?|wrists?|hands?|fingers?|thumb|chest|breasts?|ribs?|spine|stomach|tummy|abdomen|belly|sides?|hips?|groin|bottom|legs?|thighs?|knees?|calf|calves|shins?|ankles?|feet|foot|heels?|toes?|skin|scalp|bladder|bowels?|pelvis';
const SITE_RE = new RegExp(`\\b(?:in|on|around|behind|under|across|at|near) (?:my|the|his|her) ((?:(?:left|right|lower|upper|top|bottom|middle|front|inner|outer|back)\\s+)*(?:back of (?:my|the) )?(?:${BODY})(?: of (?:my|the) (?:${BODY}))?)\\b`, 'i');
const SITE_RE2 = new RegExp(`\\bmy ((?:(?:left|right|lower|upper)\\s+)?(?:${BODY}))\\b(?= (?:is|are|has|have|hurts?|aches?|feels?|keeps|gets|been))`, 'i');
const CHARACTER = ['sharp', 'dull', 'burning', 'throbbing', 'stabbing', 'aching', 'achy', 'cramping', 'crampy', 'shooting', 'tight', 'tightness', 'pressure', 'pounding', 'tender', 'stinging', 'itchy', 'itching', 'scratchy', 'raw', 'sore', 'tingling', 'numb', 'heavy', 'gnawing', 'squeezing', 'pins and needles'];
const SYMPTOMS = ['fever', 'high temperature', 'temperature', 'chills', 'shivers', 'sweats', 'sweating', 'night sweats', 'nausea', 'feeling sick', 'vomiting', 'being sick', 'diarrhoea', 'diarrhea', 'constipation', 'cough', 'coughing', 'sneezing', 'runny nose', 'blocked nose', 'sore throat', 'headache', 'headaches', 'dizziness', 'dizzy', 'lightheaded', 'tiredness', 'tired', 'fatigue', 'exhausted', 'rash', 'swelling', 'swollen', 'bruising', 'itching', 'loss of appetite', 'weight loss', 'blurred vision', 'ringing in my ears', 'earache', 'back pain', 'joint pain', 'muscle aches', 'body aches', 'wheezing', 'palpitations', 'heartburn', 'bloating', 'stiffness', 'numbness', 'tingling', 'trouble sleeping', 'insomnia', 'anxiety', 'low mood', 'burning when i pee', 'peeing more', 'blood in my urine', 'discharge'];
const RED = /chest (pain|tight)|breath|faint|pass(ed)? out|collaps|unconscious|black(ed)? out|seizure|fit\b|slurred|droop|weak(ness)? (on|down) one side|bleed|blood|anaphyla|throat (is )?(swell|closing)|worst headache|thunderclap|suicid|warning signs?|red flags?/i;
const NEG = /\b(no|not|none|denies|without|never|haven'?t|hasn'?t|don'?t|didn'?t|isn'?t|aren'?t|nothing like)\b/i;

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const clean = (s) => s.replace(/^[\s,;:-]*(and|but|so|also|um+|uh+|like|well|basically|actually|okay|ok)\b[\s,]*/i, '').replace(/[\s,;]+$/, '').trim();
const join = (a, b) => (a ? `${a.replace(/[.\s]+$/, '')}. ${b}` : b);

export function extractIntake(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return {};
  const sentences = text.split(/(?<=[.!?])\s+|\s*;\s*/).map((s) => s.trim()).filter((s) => s.length > 2);
  const out = {};
  const used = new Set();
  const put = (k, v, i) => { if (!v) return; out[k] = out[k] ? join(out[k], v) : cap(v); if (i !== undefined) used.add(i); };

  sentences.forEach((s, i) => {
    const low = s.toLowerCase();
    // ---- whole-sentence fields, most specific first
    if (/allerg/.test(low)) {
      if (/\b(no|not|don'?t have any|none)\b[^.]*allerg|not allergic|allergic to nothing/.test(low)) put('allergies', 'None known', i);
      else { const m = s.match(/allergic to ([^.]+)/i); put('allergies', clean(m ? m[1] : s), i); }
      return;
    }
    if (/\b(worried|worry|worrying|concerned|scared|afraid|anxious|frightened|hoping|i want to|i'?d like|i would like|need to know|wondering|is it serious)\b/.test(low)) { put('patient_concerns', clean(s), i); return; }
    if (/\b(medication|medicines?|tablets?|pills?|inhaler|\d+ ?mg|prescri|paracetamol|ibuprofen|co-?codamol|antibiotics?|antihistamine|cream|ointment|on the pill|contracepti|statin|metformin|insulin|sertraline|omeprazole)\b/.test(low) && !/\b(worse|better|helps?|eases?)\b/.test(low)) {
      if (/\b(not|don'?t|no)\b[^.]*\b(medication|medicines?|tablets|pills|anything)\b/.test(low) && !/\b(mg|paracetamol|ibuprofen)\b/.test(low)) put('medications', 'None', i);
      else put('medications', clean(s), i);
      return;
    }
    if (/\b(history of|diagnosed|condition|operation|surgery|asthma|diabetes|diabetic|epilepsy|thyroid|eczema|migraines|blood pressure|hypertension|copd|arthritis|depression|heart (condition|problem|disease)|pregnan)\b/.test(low)) {
      if (/\b(no|don'?t have any|haven'?t (got|had) any)\b[^.]*\b(conditions?|history|problems|operations?)\b|otherwise (fit and )?healthy/.test(low)) put('medical_history', 'None', i);
      else put('medical_history', clean(s), i);
      return;
    }
    if (RED.test(low) && (NEG.test(low) || /warning|red flag/.test(low)) && !/^(i'?ve|i have|it'?s|i'?m)\s+(got|been having|having)\b/.test(low)) { put('red_flags', clean(s), i); return; }
    if (RED.test(low) && !NEG.test(low)) put('red_flags', clean(s)); // positive red flag: keep the sentence for the complaint too
    if (/\b(worse|better|helps?|eases?|relieves?|makes it|triggers?|aggravat|when i (move|walk|eat|breathe|lie|bend|swallow|stand|sit|cough))\b/.test(low)) { put('aggravating_relieving', clean(s), i); }
  });

  // short negatives that hide inside list-like sentences ("No allergies, not on any medication, otherwise healthy")
  if (!out.allergies && /\bno (known )?allergies|not allergic to anything/i.test(text)) out.allergies = 'None known';
  if (!out.medications && /\b(no|not on any|not taking any|don'?t take any) (regular )?(medications?|medicines?|tablets)\b/i.test(text)) out.medications = 'None';
  if (!out.medical_history && /otherwise (fit and )?healthy|\bno (other |ongoing )?(medical )?(conditions|problems|history)\b/i.test(text)) out.medical_history = 'None';

  // ---- phrase-level fields, from anywhere in the text
  const onset = text.match(/\b(?:started|began|came on|kicked off|first noticed(?: it)?|since|been going on(?: for)?)\b[^.,;!?]{2,60}/i)
    || text.match(/\b(?:(?:a|an|one|two|three|four|five|six|seven|\d+|a few|a couple of) (?:hours?|days?|weeks?|months?|years?) ago|yesterday(?: \w+)?|last (?:night|week|month|weekend)|this (?:morning|week)|over the weekend)\b/i);
  if (onset) out.onset = cap(clean(onset[0]));
  const dur = text.match(/\b(?:constant(?:ly)?|all the time|comes and goes|on and off|off and on|every (?:day|night|morning)|lasts? (?:for )?[^.,;!?]{2,40}|for (?:about |around |nearly |over |the last |the past )?(?:a|an|one|two|three|four|five|six|seven|\d+|a few|a couple of) (?:minutes?|hours?|days?|weeks?|months?))\b/i);
  if (dur && (!onset || !onset[0].includes(dur[0]))) out.duration = cap(clean(dur[0]));
  const site = text.match(SITE_RE) || text.match(SITE_RE2);
  if (site) out.site = cap(site[1].toLowerCase());
  const sev = text.match(/\b(\d{1,2}|zero|one|two|three|four|five|six|seven|eight|nine|ten)(?: and a half)?\s*(?:out of|\/|over)\s*(?:10|ten)\b/i);
  if (sev) { const n = NUM[sev[1].toLowerCase()] ?? Number(sev[1]); if (n >= 0 && n <= 10) out.severity = n; }
  else if (/\b(unbearable|excruciating|worst pain|agony|really severe)\b/i.test(text)) out.severity = 9;
  else if (/\b(severe|really bad|very bad|really painful)\b/i.test(text)) out.severity = 7;
  else if (/\bmoderate\b/i.test(text)) out.severity = 5;
  else if (/\b(mild|not too bad|slight|a little)\b/i.test(text)) out.severity = 3;
  const chars = CHARACTER.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(text));
  if (chars.length) out.character = cap(chars.slice(0, 4).join(', '));

  // ---- chief complaint: the first sentence that describes the problem
  const firstIdx = sentences.findIndex((s, i) => !used.has(i) && !/^(hi|hello|hey|good (morning|afternoon|evening))\b|^my name is|^i'?m \w+(,| and)? (i'?m )?\d+|^i am \w+ and/i.test(s.trim()) && s.split(' ').length > 2);
  if (firstIdx >= 0) {
    let cc = sentences[firstIdx]
      .replace(/^((so|basically|right|okay|ok|well|um+|uh+)[,\s]+)+/i, '')
      .replace(/^(i'?m (here|calling|coming in) (because|about|for)|the reason i'?m (here|coming in) is( that)?|i'?ve (got|been having|been getting|had)|i have( got)?|i'?m having|i'?ve been suffering (with|from)|i'?m suffering (with|from)|i'?ve been)\s+/i, '')
      .replace(/[.!?]+$/, '');
    if (cc.length > 160) cc = cc.slice(0, 157).replace(/\s+\S*$/, '') + '…';
    out.chief_complaint = cap(cc);
  }

  // ---- associated symptoms: known symptom words, minus whatever is in the main complaint
  const ccLow = (out.chief_complaint || '').toLowerCase();
  const sym = [...new Set(SYMPTOMS.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(text) && !ccLow.includes(w))
    .map((w) => ({ diarrhea: 'diarrhoea', coughing: 'cough', dizzy: 'dizziness', tired: 'tiredness', 'feeling sick': 'nausea', 'being sick': 'vomiting', swollen: 'swelling', headaches: 'headache', temperature: 'fever', 'high temperature': 'fever', exhausted: 'tiredness' }[w] || w)))];
  if (sym.length) out.associated_symptoms = sym.slice(0, 8).join(', ');
  return out;
}
