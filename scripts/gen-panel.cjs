// Regenerate the GP command-centre demo panel (public/demo/panel.json + public/img/patients/*.svg).
// Usage: npm i --no-save @dicebear/core @dicebear/collection && node scripts/gen-panel.cjs public
// Generates public/demo/panel.json + public/img/patients/*.svg for the Nura Health GP command centre.
// All patients are fictional. NHS numbers use the 999 test range with a valid check digit.
const fs = require('fs');
const path = require('path');
const { createAvatar } = require('@dicebear/core');
const { personas } = require('@dicebear/collection');

const OUT = process.argv[2] || './out';
fs.mkdirSync(path.join(OUT, "demo"), { recursive: true });
fs.mkdirSync(path.join(OUT, 'img/patients'), { recursive: true });

// deterministic RNG
let seed = 20261130;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ri = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const rf = (a, b, dp = 1) => +(a + rnd() * (b - a)).toFixed(dp);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

function nhsNumber() {
  for (;;) {
    const d = [9, 9, 9, ...Array.from({ length: 6 }, () => ri(0, 9))];
    const sum = d.reduce((s, x, i) => s + x * (10 - i), 0);
    const chk = 11 - (sum % 11);
    if (chk === 10) continue;
    d.push(chk === 11 ? 0 : chk);
    const s = d.join('');
    return `${s.slice(0, 3)} ${s.slice(3, 6)} ${s.slice(6)}`;
  }
}

// ---------- condition library: label, meds, lab effects, recalls, vitals effects
const C = {
  htn: { label: 'Hypertension', meds: [['Amlodipine', '5 mg', 'Once daily']], bp: [146, 90], recalls: ['Blood pressure review'], labs: ['eGFR', 'Sodium', 'Potassium'] },
  htn2: { label: 'Hypertension', meds: [['Ramipril', '5 mg', 'Once daily'], ['Indapamide', '2.5 mg', 'Once daily']], bp: [152, 94], recalls: ['Blood pressure review'], labs: ['eGFR', 'Potassium'] },
  t2dm: { label: 'Type 2 diabetes', meds: [['Metformin', '1 g', 'Twice daily'], ['Empagliflozin', '10 mg', 'Once daily']], recalls: ['Diabetes annual review', 'Diabetic eye screening', 'Diabetic foot check'], labs: ['HbA1c', 'eGFR', 'Total cholesterol', 'Urine ACR'] },
  t1dm: { label: 'Type 1 diabetes', meds: [['Insulin glargine', '22 units', 'At night'], ['Insulin aspart', 'Per carb ratio', 'With meals']], recalls: ['Diabetes annual review', 'Diabetic eye screening'], labs: ['HbA1c', 'eGFR', 'TSH'] },
  asthma: { label: 'Asthma', meds: [['Clenil Modulite', '100 mcg, 2 puffs', 'Twice daily'], ['Salbutamol inhaler', '100 mcg', 'As needed']], recalls: ['Asthma review', 'Flu vaccination'], labs: [] },
  copd: { label: 'COPD', meds: [['Trimbow', '2 puffs', 'Twice daily'], ['Salbutamol inhaler', '100 mcg', 'As needed']], spo2: [92, 95], recalls: ['COPD review', 'Flu vaccination', 'Pneumococcal vaccine'], labs: ['Haemoglobin'] },
  hypo: { label: 'Hypothyroidism', meds: [['Levothyroxine', '75 mcg', 'Once daily']], recalls: ['Thyroid function test'], labs: ['TSH', 'Free T4'] },
  af: { label: 'Atrial fibrillation', meds: [['Apixaban', '5 mg', 'Twice daily'], ['Bisoprolol', '2.5 mg', 'Once daily']], hr: [78, 96], recalls: ['Anticoagulation review'], labs: ['eGFR', 'Haemoglobin'] },
  ckd: { label: 'Chronic kidney disease (stage 3a)', meds: [], recalls: ['CKD monitoring bloods'], labs: ['eGFR', 'Urine ACR', 'Potassium'] },
  lipid: { label: 'High cholesterol', meds: [['Atorvastatin', '20 mg', 'At night']], recalls: ['Lipid review'], labs: ['Total cholesterol', 'LDL cholesterol', 'ALT'] },
  ihd: { label: 'Ischaemic heart disease', meds: [['Aspirin', '75 mg', 'Once daily'], ['Atorvastatin', '80 mg', 'At night'], ['GTN spray', '400 mcg', 'As needed']], recalls: ['CHD annual review'], labs: ['Total cholesterol', 'LDL cholesterol'] },
  hf: { label: 'Heart failure', meds: [['Furosemide', '40 mg', 'Morning'], ['Bisoprolol', '5 mg', 'Once daily'], ['Sacubitril/valsartan', '49/51 mg', 'Twice daily']], recalls: ['Heart failure review'], labs: ['NT-proBNP', 'eGFR', 'Potassium', 'Sodium'] },
  dep: { label: 'Depression', meds: [['Sertraline', '50 mg', 'Once daily']], recalls: ['Mental health review'], labs: [] },
  anx: { label: 'Generalised anxiety', meds: [], recalls: ['Mental health review'], labs: [] },
  oa: { label: 'Osteoarthritis (knee)', meds: [['Paracetamol', '1 g', 'Up to four times daily'], ['Ibuprofen gel', '5%', 'Three times daily']], recalls: [], labs: [] },
  gord: { label: 'Reflux (GORD)', meds: [['Omeprazole', '20 mg', 'Once daily']], recalls: [], labs: [] },
  mig: { label: 'Migraine', meds: [['Sumatriptan', '50 mg', 'As needed']], recalls: [], labs: [] },
  ecz: { label: 'Eczema', meds: [['Epimax cream', 'Apply', 'Twice daily'], ['Hydrocortisone 1% cream', 'Apply thinly', 'As needed']], recalls: [], labs: [] },
  osteo: { label: 'Osteoporosis', meds: [['Alendronic acid', '70 mg', 'Weekly'], ['Adcal-D3', '1 tablet', 'Twice daily']], recalls: ['Falls risk review'], labs: ['Vitamin D', 'Calcium'] },
  gout: { label: 'Gout', meds: [['Allopurinol', '200 mg', 'Once daily']], recalls: [], labs: ['Urate', 'eGFR'] },
  pso: { label: 'Psoriasis', meds: [['Dovobet gel', 'Apply', 'Once daily']], recalls: [], labs: [] },
  ibs: { label: 'Irritable bowel syndrome', meds: [['Mebeverine', '135 mg', 'Three times daily']], recalls: [], labs: [] },
  pcos: { label: 'Polycystic ovary syndrome', meds: [], recalls: [], labs: ['HbA1c', 'Testosterone'] },
  dem: { label: 'Mild dementia', meds: [['Donepezil', '10 mg', 'At night']], recalls: ['Dementia care plan review'], labs: ['Vitamin B12'] },
  pd: { label: "Parkinson's disease", meds: [['Co-careldopa', '25/100 mg', 'Three times daily']], recalls: ['Medication review'], labs: [] },
  epi: { label: 'Epilepsy', meds: [['Levetiracetam', '500 mg', 'Twice daily']], recalls: ['Epilepsy review'], labs: [] },
  anaem: { label: 'Iron-deficiency anaemia', meds: [['Ferrous fumarate', '210 mg', 'Once daily']], recalls: ['Repeat full blood count'], labs: ['Haemoglobin', 'Ferritin'] },
  bph: { label: 'Benign prostate enlargement', meds: [['Tamsulosin', '400 mcg', 'Once daily']], recalls: [], labs: ['PSA'] },
  preg: { label: 'Pregnancy (24 weeks)', meds: [['Folic acid', '400 mcg', 'Once daily'], ['Vitamin D', '10 mcg', 'Once daily']], recalls: ['Antenatal check', 'Whooping cough vaccine'], labs: ['Haemoglobin'] },
  obes: { label: 'Obesity', meds: [], recalls: ['Weight management review'], labs: ['HbA1c'] },
  smoke: { label: 'Current smoker', meds: [], recalls: ['Stop smoking support'], labs: [] },
};

// lab reference data: unit, range, normal generator, abnormal generator by condition
const LAB = {
  HbA1c: { unit: 'mmol/mol', lo: 20, hi: 41, normal: () => ri(32, 40), by: { t2dm: () => ri(54, 78), t1dm: () => ri(56, 72), pcos: () => ri(39, 46), obes: () => ri(40, 47) } },
  eGFR: { unit: 'mL/min/1.73m²', lo: 90, hi: 200, normal: () => ri(78, 102), by: { ckd: () => ri(46, 57), hf: () => ri(48, 64) } },
  'Total cholesterol': { unit: 'mmol/L', lo: 0, hi: 5, normal: () => rf(3.9, 5.2), by: { lipid: () => rf(5.4, 6.9), ihd: () => rf(3.4, 4.6), t2dm: () => rf(4.4, 5.9) } },
  'LDL cholesterol': { unit: 'mmol/L', lo: 0, hi: 3, normal: () => rf(1.9, 3.2), by: { lipid: () => rf(3.3, 4.6), ihd: () => rf(1.6, 2.4) } },
  'Urine ACR': { unit: 'mg/mmol', lo: 0, hi: 3, normal: () => rf(0.4, 2.4), by: { ckd: () => rf(4, 18), t2dm: () => rf(1.2, 6.5) } },
  Sodium: { unit: 'mmol/L', lo: 133, hi: 146, normal: () => ri(136, 143), by: { hf: () => ri(132, 138) } },
  Potassium: { unit: 'mmol/L', lo: 3.5, hi: 5.3, normal: () => rf(3.8, 4.9), by: { ckd: () => rf(4.6, 5.5), hf: () => rf(4.4, 5.4) } },
  Haemoglobin: { unit: 'g/L', lo: 120, hi: 160, normal: () => ri(126, 152), by: { anaem: () => ri(98, 112), preg: () => ri(108, 122), copd: () => ri(140, 162) } },
  Ferritin: { unit: 'µg/L', lo: 30, hi: 300, normal: () => ri(45, 180), by: { anaem: () => ri(6, 18) } },
  TSH: { unit: 'mU/L', lo: 0.3, hi: 4.2, normal: () => rf(0.8, 3.4), by: { hypo: () => rf(2.4, 6.8) } },
  'Free T4': { unit: 'pmol/L', lo: 12, hi: 22, normal: () => rf(13, 19), by: { hypo: () => rf(11, 16) } },
  ALT: { unit: 'U/L', lo: 0, hi: 40, normal: () => ri(14, 36), by: { lipid: () => ri(22, 48) } },
  'NT-proBNP': { unit: 'ng/L', lo: 0, hi: 400, normal: () => ri(40, 180), by: { hf: () => ri(900, 2400) } },
  'Vitamin D': { unit: 'nmol/L', lo: 50, hi: 200, normal: () => ri(52, 90), by: { osteo: () => ri(32, 58) } },
  Calcium: { unit: 'mmol/L', lo: 2.2, hi: 2.6, normal: () => rf(2.25, 2.5, 2) },
  Urate: { unit: 'µmol/L', lo: 200, hi: 420, normal: () => ri(260, 380), by: { gout: () => ri(390, 520) } },
  PSA: { unit: 'µg/L', lo: 0, hi: 4, normal: () => rf(0.6, 3.2), by: { bph: () => rf(2.2, 5.1) } },
  Testosterone: { unit: 'nmol/L', lo: 0.3, hi: 2.4, normal: () => rf(0.6, 1.8), by: { pcos: () => rf(2.1, 3.4) } },
  'Vitamin B12': { unit: 'ng/L', lo: 197, hi: 771, normal: () => ri(240, 600) },
  CRP: { unit: 'mg/L', lo: 0, hi: 5, normal: () => ri(1, 4) },
};

// ---------- the patients (fictional). [name, age, sex, skin(0-6), hair, hairColour, facialHair, eyes, conditions, today|null, extras]
const HAIR = { black: '2c1b18', dkbrown: '4a312c', brown: '724133', auburn: 'a55728', blonde: 'd6b370', grey: 'b8b8b8', white: 'e8e8e8', ginger: 'c93305', pink: 'f59797', blue: '6a8caf' };
const P = [
  ['Margaret Ellison', 82, 'F', 0, 'bobCut', 'white', null, 'glasses', ['htn', 'osteo', 'oa', 'af'], { t: '08:00', type: 'Long appointment', reason: 'Fall at home last week, now unsteady on feet', mode: 'in_person', len: 20 }, { lives: 'Alone, daughter visits daily', occ: 'Retired librarian', lang: 'English', flags: ['Falls risk', 'Hearing aid'] }],
  ['Rahim Chowdhury', 64, 'M', 4, 'balding', 'grey', 'beardMustache', 'glasses', ['t2dm', 'htn', 'ckd'], { t: '08:20', type: 'Chronic disease review', reason: 'Diabetes annual review: HbA1c rising', mode: 'in_person', len: 15 }, { lives: 'With wife and son', occ: 'Restaurant owner', lang: 'Bengali', flags: ['Interpreter: Bengali'] }],
  ['Chloe Hartley', 29, 'F', 0, 'long', 'blonde', null, 'open', ['asthma'], { t: '08:35', type: 'Routine', reason: 'Asthma waking her at night twice a week', mode: 'video', len: 10 }, { lives: 'With partner', occ: 'Primary school teacher', lang: 'English' }],
  ['Kwabena Asante', 47, 'M', 6, 'buzzcut', 'black', 'goatee', 'open', ['htn2', 'gout'], { t: '08:45', type: 'Routine', reason: 'Painful swollen big toe since yesterday', mode: 'in_person', len: 10 }, { lives: 'With wife and two children', occ: 'Bus driver', lang: 'English' }],
  ['Sofia Moreno', 34, 'F', 2, 'curlyBun', 'dkbrown', null, 'happy', ['preg'], { t: '09:00', type: 'Antenatal', reason: '24-week antenatal check and whooping cough jab', mode: 'in_person', len: 15 }, { lives: 'With husband', occ: 'Architect', lang: 'Spanish, English' }],
  ['Arthur Pennington', 77, 'M', 1, 'bald', 'white', 'walrus', 'glasses', ['hf', 'af', 'ckd'], { t: '09:15', type: 'Long appointment', reason: 'Ankles more swollen, 2 kg weight gain this week', mode: 'in_person', len: 20 }, { lives: 'With wife', occ: 'Retired engineer', lang: 'English', flags: ['Housebound some days'] }],
  ['Aisha Begum', 41, 'F', 3, 'straightBun', 'black', null, 'open', ['hypo', 'anaem'], { t: '09:35', type: 'Results', reason: 'Discuss blood results: tired all the time', mode: 'phone', len: 10 }, { lives: 'With husband and three children', occ: 'Pharmacy dispenser', lang: 'English, Urdu' }],
  ['Daniel Okafor', 22, 'M', 5, 'curlyHighTop', 'black', null, 'open', ['ecz'], { t: '09:45', type: 'Routine', reason: 'Eczema flare on hands, cracked and sore', mode: 'video', len: 10 }, { lives: 'University halls', occ: 'Engineering student', lang: 'English' }],
  ['Helen Fraser', 58, 'F', 1, 'bobBangs', 'auburn', null, 'glasses', ['lipid', 'gord', 'mig'], { t: '10:00', type: 'Routine', reason: 'Migraines more frequent since menopause', mode: 'in_person', len: 10 }, { lives: 'With husband', occ: 'Solicitor', lang: 'English' }],
  ['Tomasz Nowak', 39, 'M', 0, 'fade', 'brown', 'shadow', 'open', ['smoke', 'anx'], { t: '10:10', type: 'Routine', reason: 'Wants help to stop smoking', mode: 'phone', len: 10 }, { lives: 'With partner', occ: 'Electrician', lang: 'Polish, English' }],
  ['Grace Mensah', 69, 'F', 6, 'curly', 'grey', null, 'glasses', ['t2dm', 'htn', 'oa'], { t: '10:20', type: 'Chronic disease review', reason: 'Knee pain limiting walking; diabetes check', mode: 'in_person', len: 15 }, { lives: 'With husband', occ: 'Retired nurse', lang: 'English, Twi' }],
  ['Oliver Bennett', 6, 'M', 0, 'shortCombover', 'blonde', null, 'happy', ['asthma'], { t: '10:35', type: 'Child', reason: 'Cough for 3 weeks, worse at night (mum attending)', mode: 'in_person', len: 10 }, { lives: 'With parents and sister', occ: 'Year 2 pupil', lang: 'English', flags: ['Under 16'] }],
  ['Priya Raman', 31, 'F', 3, 'extraLong', 'black', null, 'open', ['pcos'], { t: '10:45', type: 'Routine', reason: 'Irregular periods; trying for a baby', mode: 'video', len: 10 }, { lives: 'With husband', occ: 'Data analyst', lang: 'English, Tamil' }],
  ['George Whitfield', 71, 'M', 0, 'balding', 'grey', 'shadow', 'open', ['copd', 'smoke'], { t: '11:00', type: 'Urgent', reason: 'More breathless and green sputum for 4 days', mode: 'in_person', len: 15 }, { lives: 'Alone', occ: 'Retired builder', lang: 'English', flags: ['Rescue pack'] }],
  ['Fatima Al-Sayed', 52, 'F', 2, 'long', 'dkbrown', null, 'glasses', ['t2dm', 'obes', 'dep'], { t: '11:15', type: 'Routine', reason: 'Low mood review; sertraline 8 weeks', mode: 'phone', len: 10 }, { lives: 'With sister', occ: 'Cleaner', lang: 'Arabic, English', flags: ['Interpreter: Arabic'] }],
  ['Liam O\'Connor', 26, 'M', 0, 'sideShave', 'ginger', 'beardMustache', 'open', [], { t: '11:25', type: 'Minor illness', reason: 'Sprained ankle playing football, still swollen', mode: 'in_person', len: 10 }, { lives: 'House share', occ: 'Barista', lang: 'English' }],
  ['Mei Lin Zhang', 45, 'F', 1, 'bobCut', 'black', null, 'open', ['pso', 'lipid'], { t: '11:40', type: 'Routine', reason: 'Psoriasis spreading to scalp', mode: 'video', len: 10 }, { lives: 'With husband and daughter', occ: 'Accountant', lang: 'Mandarin, English' }],
  ['Samuel Adeyemi', 58, 'M', 5, 'buzzcut', 'grey', 'goatee', 'glasses', ['ihd', 'htn', 't2dm'], { t: '11:50', type: 'Chronic disease review', reason: 'Occasional chest tightness on hills again', mode: 'in_person', len: 15 }, { lives: 'With wife', occ: 'Taxi driver', lang: 'English, Yoruba' }],
  ['Isabella Rossi', 19, 'F', 1, 'pigtails', 'brown', null, 'open', ['mig', 'anx'], { t: '14:00', type: 'Routine', reason: 'Panic attacks before exams', mode: 'video', len: 10 }, { lives: 'With parents', occ: 'A-level student', lang: 'English, Italian' }],
  ['Edward Clarke', 66, 'M', 0, 'shortComboverChops', 'grey', null, 'glasses', ['bph', 'htn'], { t: '14:10', type: 'Results', reason: 'PSA result follow-up, getting up at night', mode: 'phone', len: 10 }, { lives: 'With wife', occ: 'Retired bank manager', lang: 'English' }],
  ['Nadia Hussain', 36, 'F', 3, 'bunUndercut', 'dkbrown', null, 'open', ['ibs', 'anx'], { t: '14:20', type: 'Routine', reason: 'Bloating and change in bowel habit', mode: 'in_person', len: 10 }, { lives: 'With husband and son', occ: 'Nurse (A&E)', lang: 'English, Bengali' }],
  ['Winston Campbell', 81, 'M', 6, 'bald', 'white', 'beardMustache', 'glasses', ['pd', 'htn', 'bph'], { t: '14:30', type: 'Long appointment', reason: 'Tremor worse; more falls; medication review', mode: 'in_person', len: 20 }, { lives: 'With wife (main carer)', occ: 'Retired postman', lang: 'English', flags: ['Falls risk', 'Carer: wife'] }],
  ['Emily Thompson', 24, 'F', 0, 'long', 'pink', null, 'open', ['dep'], { t: '14:50', type: 'Routine', reason: 'Wants to come off antidepressants', mode: 'video', len: 10 }, { lives: 'House share', occ: 'Graphic designer', lang: 'English' }],
  ['Joseph Kamara', 43, 'M', 6, 'fade', 'black', 'shadow', 'open', ['epi'], { t: '15:00', type: 'Routine', reason: 'Fit-to-drive letter: seizure free 2 years', mode: 'in_person', len: 10 }, { lives: 'With wife and daughter', occ: 'IT support', lang: 'English, Krio' }],
  ['Dorothy Simmons', 88, 'F', 0, 'curlyBun', 'white', null, 'glasses', ['dem', 'htn', 'osteo'], { t: '15:10', type: 'Home visit', reason: 'More confused this week; ?urine infection', mode: 'home', len: 30 }, { lives: 'Care home (Willow Court)', occ: 'Retired seamstress', lang: 'English', flags: ['Lasting power of attorney', 'DNACPR on file'] }],
  ['Yusuf Patel', 55, 'M', 3, 'shortCombover', 'grey', 'beardMustache', 'glasses', ['t2dm', 'lipid', 'gord'], { t: '15:45', type: 'Chronic disease review', reason: 'Numb tingling feet in the evenings', mode: 'in_person', len: 15 }, { lives: 'With wife and mother', occ: 'Shop owner', lang: 'Gujarati, English' }],
  ['Hannah Goldberg', 49, 'F', 0, 'curly', 'auburn', null, 'glasses', ['hypo'], { t: '16:00', type: 'Routine', reason: 'Hot flushes and poor sleep; HRT options', mode: 'video', len: 10 }, { lives: 'With husband and twins', occ: 'University lecturer', lang: 'English' }],
  ['Marcus Reid', 37, 'M', 5, 'curlyHighTop', 'black', 'pyramid', 'open', ['htn'], { t: '16:10', type: 'Routine', reason: 'Home BP readings 150s/95', mode: 'phone', len: 10 }, { lives: 'With partner', occ: 'Personal trainer', lang: 'English' }],
  ['Ruth Evans', 74, 'F', 0, 'bobCut', 'grey', null, 'glasses', ['af', 'hypo', 'ckd'], null, { lives: 'With husband', occ: 'Retired headteacher', lang: 'English' }],
  ['Ahmed Rahman', 61, 'M', 4, 'bald', 'grey', 'beardMustache', 'open', ['copd', 'htn', 'lipid'], null, { lives: 'With wife and son', occ: 'Former machinist', lang: 'Bengali, English', flags: ['Interpreter: Bengali'] }],
  ['Zara Ali', 17, 'F', 3, 'long', 'black', null, 'open', ['asthma', 'ecz'], null, { lives: 'With parents and brothers', occ: 'Sixth-form student', lang: 'English', flags: ['Under 18'] }],
  ['Patrick Doyle', 52, 'M', 0, 'shortCombover', 'brown', 'shadow', 'open', ['obes', 'htn', 'smoke'], null, { lives: 'With wife', occ: 'Lorry driver', lang: 'English' }],
  ['Amara Nwosu', 28, 'F', 5, 'curly', 'black', null, 'happy', ['anaem'], null, { lives: 'With flatmate', occ: 'Junior doctor', lang: 'English, Igbo' }],
  ['Kenji Watanabe', 40, 'M', 1, 'fade', 'black', null, 'glasses', ['gord', 'mig'], null, { lives: 'With wife and son', occ: 'Software engineer', lang: 'Japanese, English' }],
  ['Beatrice Lawson', 93, 'F', 1, 'bobBangs', 'white', null, 'glasses', ['hf', 'osteo', 'dem'], null, { lives: 'Care home (Willow Court)', occ: 'Retired pianist', lang: 'English', flags: ['DNACPR on file', 'Frailty: severe'] }],
  ['Ravi Sharma', 33, 'M', 3, 'sideShave', 'black', 'beardMustache', 'open', ['t1dm'], null, { lives: 'With wife', occ: 'Chef', lang: 'Hindi, English' }],
  ['Olivia Grant', 63, 'F', 0, 'straightBun', 'blonde', null, 'glasses', ['lipid', 'osteo'], null, { lives: 'With husband', occ: 'Retired nurse', lang: 'English' }],
  ['Ibrahim Yilmaz', 48, 'M', 2, 'balding', 'dkbrown', 'walrus', 'open', ['htn2', 't2dm', 'gout'], null, { lives: 'With wife and daughters', occ: 'Kebab shop owner', lang: 'Turkish, English', flags: ['Interpreter: Turkish'] }],
  ['Leah Brooks', 30, 'F', 1, 'bobCut', 'blue', null, 'open', ['ibs', 'dep'], null, { lives: 'With partner', occ: 'Nursery worker', lang: 'English' }],
  ['Francis Mwangi', 72, 'M', 6, 'buzzcut', 'white', 'goatee', 'glasses', ['ihd', 'ckd', 'bph'], null, { lives: 'With wife', occ: 'Retired lecturer', lang: 'English, Swahili' }],
];

const AREAS = ['Hackney', 'Bethnal Green', 'Shoreditch', 'Dalston', 'Stoke Newington', 'Clapton', 'Bow', 'Mile End', 'Homerton', 'Hoxton', 'Islington', 'Whitechapel'];
const STREETS = ['Mare St', 'Wilton Way', 'Columbia Rd', 'Kingsland Rd', 'Church St', 'Lower Clapton Rd', 'Roman Rd', 'Victoria Park Rd', 'Morning Ln', 'Hoxton St', 'Essex Rd', 'Vallance Rd'];
const CLIN = ['Dr Amara Khan', 'Dr James Patel', 'Nurse Joy Adebayo', 'Dr Sarah Lewis', 'Pharmacist Omar Haddad', 'HCA Kelly Brown'];
const ACUTE = [
  ['Chest infection', 'Productive cough and fever. Chest crackles left base. Amoxicillin 500 mg TDS 5 days. Safety-netted.'],
  ['Urinary tract infection', 'Dysuria and frequency 2 days. Dip positive nitrites. Nitrofurantoin 3 days.'],
  ['Viral sore throat', 'FeverPAIN 1. Self-care advice, no antibiotics.'],
  ['Lower back pain', 'Mechanical back pain after gardening. No red flags. Advised to keep active, ibuprofen, physio self-referral.'],
  ['Conjunctivitis', 'Sticky red eye, vision normal. Advised bathing; chloramphenicol drops from pharmacy.'],
  ['Insomnia', 'Poor sleep with work stress. Sleep hygiene discussed, referred to talking therapies.'],
  ['Flu vaccination', 'Seasonal influenza vaccine given left deltoid. No immediate reaction.'],
  ['Medication review', 'All repeats reviewed with patient. Adherence good. No changes.'],
  ['Sinusitis', 'Facial pain 9 days. Saline rinses and steroid nasal spray. Review if >3 weeks.'],
  ['Rash', 'Itchy erythematous rash on forearms, likely contact dermatitis. Emollients and 1% hydrocortisone.'],
];
const ALLERGY = [['Penicillin', 'Rash', 'Moderate'], ['NSAIDs', 'Wheeze', 'Severe'], ['Codeine', 'Vomiting', 'Mild'], ['Latex', 'Skin irritation', 'Mild'], ['Trimethoprim', 'Rash', 'Moderate'], ['Peanuts', 'Anaphylaxis', 'Severe'], ['Sulfonamides', 'Hives', 'Moderate']];

const out = [];
P.forEach(([name, age, sex, skin, hair, hairCol, facial, eyes, conds, today, ex], i) => {
  const id = 'p' + String(i + 1).padStart(3, '0');
  // portrait
  const opts = {
    seed: name, skinColor: [personas.schema.properties.skinColor.items.enum?.[skin] || ['eeb4a4', 'e7a391', 'e5a07e', 'd78774', 'b16a5b', '92594b', '623d36'][skin]],
    hair: [hair], hairColor: [HAIR[hairCol]], eyes: [eyes], mouth: [pick(['smile', 'bigSmile', 'smirk', 'lips'])], nose: [pick(['mediumRound', 'smallRound', ...(age > 65 ? ['wrinkles', 'wrinkles'] : [])])],
    body: [pick(['squared', 'rounded', 'small', 'checkered'])], facialHairProbability: facial ? 100 : 0, ...(facial ? { facialHair: [facial] } : {}),
    clothingColor: [pick(['456dff', '54d7c7', 'e278b3', 'f3b63a', '7555ca', '6dbb58', 'f55d81', 'e8e8e8', '2b2d42'])],
    backgroundColor: [pick(['c9f1ea', 'e1defe', 'ffe5d4', 'fde2ef', 'dbeafe', 'fef3c7', 'dcfce7'])],
  };
  fs.writeFileSync(path.join(OUT, 'img/patients', id + '.svg'), createAvatar(personas, opts).toString());

  const dobYear = 2026 - age - (rnd() < 0.5 ? 1 : 0);
  const dob = `${String(ri(1, 28)).padStart(2, '0')}/${String(ri(1, 12)).padStart(2, '0')}/${dobYear}`;
  const height = sex === 'M' ? ri(166, 188) : ri(152, 174);
  const childAdj = age < 16 ? 0.6 : 1;
  let bmi = conds.includes('obes') ? rf(31, 37) : conds.includes('t2dm') ? rf(27, 33) : age > 85 ? rf(19, 23) : rf(20.5, 28);
  const h = age < 16 ? 118 : height;
  const weight0 = age < 16 ? 22 : +(bmi * (h / 100) ** 2).toFixed(1);

  // meds (dedupe by name)
  const medMap = new Map();
  for (const k of conds) for (const [n, dose, freq] of C[k].meds) if (!medMap.has(n)) medMap.set(n, { name: n, dose, freq, for: C[k].label, repeat: !/As needed/.test(freq) || rnd() < 0.5, lastIssued: -ri(3, 52), qty: pick(['28', '56', '84', '1 inhaler', '1 tube', '30']) });
  const meds = [...medMap.values()];
  meds.forEach((m) => { m.nextDue = m.lastIssued + (m.qty === '56' ? 56 : m.qty === '84' ? 84 : 28); if (m.nextDue < -2) m.nextDue = ri(-6, 21); });
  // problems
  const problems = [...new Map(conds.map((k) => [C[k].label, { label: C[k].label, since: 2026 - ri(1, Math.max(2, Math.min(25, age - 15))), active: true }])).values()];
  if (age > 25 && rnd() < 0.5) problems.push({ label: pick(['Appendicectomy', 'Fractured wrist', 'Tonsillectomy', 'Caesarean section', 'Cholecystectomy', 'Hernia repair']), since: 2026 - ri(5, Math.max(6, age - 10)), active: false });
  if (problems.length && problems.some((p) => p.label.startsWith('Caesarean')) && sex === 'M') problems.pop();
  // allergies
  const allergies = rnd() < 0.42 ? [pick(ALLERGY)].map(([substance, reaction, severity]) => ({ substance, reaction, severity })) : [];
  if (conds.includes('asthma') && !allergies.find((a) => a.substance === 'NSAIDs') && rnd() < 0.3) allergies.push({ substance: 'NSAIDs', reaction: 'Wheeze', severity: 'Severe' });

  // vitals history (6 points over ~18 months)
  const bpBase = conds.reduce((acc, k) => (C[k].bp ? C[k].bp : acc), age > 60 ? [134, 80] : [122, 76]);
  const vitals = [];
  for (let j = 5; j >= 0; j--) {
    const d = -(j * ri(70, 100)) - ri(0, 6);
    const drift = conds.includes('htn') || conds.includes('htn2') ? (j - 2.5) * 1.6 : 0;
    vitals.push({
      d, sys: age < 16 ? ri(95, 108) : Math.round(bpBase[0] + drift + ri(-7, 7)), dia: age < 16 ? ri(58, 68) : Math.round(bpBase[1] + drift / 2 + ri(-5, 5)),
      hr: conds.includes('af') ? ri(...C.af.hr) : age < 16 ? ri(84, 102) : ri(60, 84),
      spo2: conds.includes('copd') ? ri(...C.copd.spo2) : ri(96, 99), temp: rf(36.3, 37.1),
      weight: +(weight0 * childAdj ** 0 + (conds.includes('hf') && j === 0 ? 2.1 : 0) + (conds.includes('obes') ? (j - 2) * 0.8 : rf(-1.2, 1.2))).toFixed(1),
      rr: conds.includes('copd') ? ri(18, 22) : ri(12, 17),
    });
  }
  // acute today vitals
  if (today && /breathless|sputum/i.test(today.reason)) Object.assign(vitals[5], { spo2: 91, temp: 37.9, rr: 24, hr: 104 });
  if (today && /confused/i.test(today.reason)) Object.assign(vitals[5], { temp: 37.8, hr: 96 });

  // labs
  const labNames = new Set(['Haemoglobin', 'eGFR', 'CRP']);
  conds.forEach((k) => C[k].labs.forEach((l) => labNames.add(l)));
  if (age > 40) labNames.add('Total cholesterol');
  if (age < 16) { labNames.clear(); }
  const labs = [...labNames].slice(0, 9).map((n) => {
    const L = LAB[n];
    const gen = conds.map((k) => L.by?.[k]).find(Boolean) || L.normal;
    const trend = Array.from({ length: 4 }, (_, j) => ({ d: -(3 - j) * ri(85, 120) - ri(2, 12), v: gen() }));
    if (n === 'HbA1c' && (conds.includes('t2dm'))) trend.forEach((t, j) => (t.v = 52 + j * 5 + ri(-2, 2)));
    if (n === 'eGFR' && conds.includes('ckd')) trend.forEach((t, j) => (t.v = 60 - j * 3 + ri(-1, 1)));
    const v = trend[3].v;
    const flag = v > L.hi ? 'H' : v < L.lo ? 'L' : '';
    return { name: n, unit: L.unit, lo: L.lo, hi: L.hi, value: v, flag, d: trend[3].d, trend };
  });
  // results awaiting review: a couple of patients
  const pendingResults = rnd() < 0.35 && labs.length ? [labs[ri(0, labs.length - 1)].name] : [];

  // encounters
  const enc = [];
  const n = ri(3, 7);
  for (let j = 0; j < n; j++) {
    const d = -ri(8, 640);
    const chronic = conds.length && rnd() < 0.5;
    if (chronic) {
      const k = pick(conds);
      enc.push({ d, type: pick(['Face to face', 'Telephone', 'Video']), clinician: pick(CLIN.slice(0, 4)), title: `${C[k].label} review`, note: `${C[k].label} reviewed. ${C[k].meds.length ? `Continues ${C[k].meds.map((m) => m[0]).join(', ')}.` : 'Lifestyle advice given.'} Bloods requested. Review in 6–12 months.` });
    } else {
      const [t, note] = pick(ACUTE);
      enc.push({ d, type: pick(['Face to face', 'Telephone', 'Video', 'Online consultation']), clinician: pick(CLIN), title: t, note });
    }
  }
  enc.sort((a, b) => b.d - a.d);

  // recalls / care gaps
  const recalls = [...new Set(conds.flatMap((k) => C[k].recalls))].map((what) => {
    const due = ri(-60, 120);
    return { what, due, status: due < 0 ? 'overdue' : due < 30 ? 'due' : 'upcoming' };
  });
  if (age >= 65 && !recalls.find((r) => r.what === 'Flu vaccination')) recalls.push({ what: 'Flu vaccination', due: ri(-30, 10), status: 'due' });
  if (sex === 'F' && age >= 25 && age <= 64 && rnd() < 0.4) recalls.push({ what: 'Cervical screening', due: ri(-90, 60), status: 'due' });
  if (age >= 50 && age <= 74 && rnd() < 0.3) recalls.push({ what: 'Bowel cancer screening', due: ri(-40, 90), status: 'upcoming' });
  recalls.forEach((r) => (r.status = r.due < 0 ? 'overdue' : r.due < 30 ? 'due' : 'upcoming'));

  // risk scores
  const vascular = conds.some((k) => ['htn', 'htn2', 't2dm', 'ihd', 'lipid', 'smoke', 'af', 'hf'].includes(k));
  const risk = {
    qrisk: age < 25 ? null : +(Math.min(48, (age - 25) * 0.42 + (vascular ? 6 : 0) + (conds.includes('smoke') ? 5 : 0) + (sex === 'M' ? 2 : 0) + rf(-2, 2))).toFixed(1),
    frailty: age < 65 ? 'Fit' : age > 85 || conds.includes('dem') ? 'Severe' : conds.length >= 3 ? 'Moderate' : 'Mild',
    admission: Math.min(95, Math.round(conds.length * 7 + Math.max(0, age - 55) * 0.9 + (conds.includes('hf') || conds.includes('copd') ? 14 : 0) + ri(0, 6))),
    cha2ds2vasc: conds.includes('af') ? Math.min(9, (age >= 75 ? 2 : age >= 65 ? 1 : 0) + (sex === 'F' ? 1 : 0) + (conds.some((k) => k.startsWith('htn')) ? 1 : 0) + (conds.includes('hf') ? 1 : 0) + (conds.includes('t2dm') ? 1 : 0)) : null,
  };

  const area = pick(AREAS);
  const imms = [];
  if (age >= 65 || conds.some((k) => ['copd', 'asthma', 't2dm', 'hf', 'ckd'].includes(k))) imms.push({ name: 'Influenza', d: -ri(20, 380) });
  if (age >= 18) imms.push({ name: 'COVID-19 booster', d: -ri(40, 420) });
  if (age >= 65) imms.push({ name: 'Pneumococcal (PPV23)', d: -ri(400, 2400) });
  if (age >= 70 && age <= 80) imms.push({ name: 'Shingles (Shingrix)', d: -ri(100, 900) });
  if (age < 16) imms.push({ name: 'MMR (2nd dose)', d: -ri(400, 1200) }, { name: 'Nasal flu (child)', d: -ri(20, 300) });
  if (conds.includes('preg')) imms.push({ name: 'Pertussis (pregnancy)', d: 0, due: true });

  out.push({
    id, name, age, sex, dob, nhs: nhsNumber(), photo: `/img/patients/${id}.svg`,
    phone: `07${ri(100, 999)} ${ri(100000, 999999)}`, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@example.com`,
    address: `${ri(2, 180)} ${pick(STREETS)}, ${area}, London E${ri(1, 9)}`, area,
    language: ex.lang, occupation: ex.occ, lives: ex.lives, flags: ex.flags || [],
    usualGp: pick(['Dr Amara Khan', 'Dr Amara Khan', 'Dr James Patel', 'Dr Sarah Lewis']), registered: 2026 - ri(1, Math.min(30, age)),
    smoking: conds.includes('smoke') ? `Current, ${ri(8, 25)}/day` : age < 16 ? 'Never' : pick(['Never', 'Never', 'Ex-smoker', 'Never']),
    alcohol: age < 18 ? '0 units' : `${pick([0, 0, 2, 4, 6, 8, 12, 16])} units/week`,
    height: h, bmi: age < 16 ? null : +(vitals[5].weight / (h / 100) ** 2).toFixed(1),
    problems, meds, allergies, vitals, labs, pendingResults, encounters: enc, recalls, risk, immunisations: imms,
    nextOfKin: /alone/i.test(ex.lives) ? 'Daughter (see contacts)' : /wife/i.test(ex.lives) ? 'Wife' : /husband/i.test(ex.lives) ? 'Husband' : /parents/i.test(ex.lives) ? 'Mother' : /partner/i.test(ex.lives) ? 'Partner' : 'Sibling',
    today: today ? { time: today.t, type: today.type, reason: today.reason, mode: today.mode, len: today.len } : null,
  });
});

// ---------- inbox: results, prescriptions, letters, messages, tasks
const inbox = [];
let k = 1;
for (const p of out) {
  for (const r of p.pendingResults) {
    const l = p.labs.find((x) => x.name === r);
    inbox.push({ id: 'in' + k++, kind: 'result', pid: p.id, title: `${r}: ${l.value} ${l.unit}${l.flag ? ` (${l.flag === 'H' ? 'high' : 'low'})` : ''}`, from: 'Homerton Pathology', mins: ri(20, 900), priority: l.flag ? 'high' : 'normal' });
  }
  const due = p.meds.filter((m) => m.repeat && m.nextDue <= 3);
  if (due.length) inbox.push({ id: 'in' + k++, kind: 'rx', pid: p.id, title: `Repeat request: ${due.map((m) => m.name).join(', ')}`, from: 'NHS App', mins: ri(30, 1400), priority: 'normal' });
}
const letters = [
  ['p006', 'Cardiology clinic letter: echo shows EF 35%, uptitrate sacubitril/valsartan', 'Royal London Hospital', 'high'],
  ['p002', 'Diabetic eye screening: background retinopathy both eyes, routine recall', 'NE London DESP', 'normal'],
  ['p014', 'A&E discharge summary: COPD exacerbation, prednisolone course given', 'Homerton A&E', 'high'],
  ['p020', 'Urology: PSA 5.1, routine 2WW not needed, repeat in 3 months', 'Barts Urology', 'normal'],
  ['p025', 'Care home: new skin tear left forearm, dressed by staff', 'Willow Court', 'normal'],
  ['p035', 'Discharge summary: admitted with fluid overload, furosemide increased', 'Royal London Hospital', 'high'],
  ['p030', 'Respiratory clinic: spirometry FEV1 54% predicted', 'Mile End Hospital', 'normal'],
  ['p022', 'Neurology clinic letter: Parkinson\'s progression, add rasagiline', 'Barts Neurology', 'normal'],
];
for (const [pid, title, from, priority] of letters) inbox.push({ id: 'in' + k++, kind: 'letter', pid, title, from, mins: ri(60, 2800), priority });
const msgs = [
  ['p003', 'Peak flow diary attached, best 410 L/min', 'normal'], ['p015', 'Can I take sertraline with my diabetes tablets?', 'normal'],
  ['p031', 'Need a letter for school about using my inhaler', 'normal'], ['p027', 'Thank you, the HRT leaflet was really helpful', 'low'],
  ['p036', 'Hypos twice this week before lunch, what should I change?', 'high'], ['p039', 'Can I get a sick note extended for another 2 weeks?', 'normal'],
];
for (const [pid, title, priority] of msgs) inbox.push({ id: 'in' + k++, kind: 'message', pid, title, from: 'Patient message', mins: ri(15, 1800), priority });
const tasks = [
  ['p001', 'Refer to falls clinic and arrange home OT assessment', 'Dr Amara Khan', 'high'], ['p025', 'Sign DNACPR review form', 'Care coordinator', 'normal'],
  ['p011', 'Request knee X-ray (weight-bearing)', 'Dr Amara Khan', 'normal'], ['p018', 'Chase rapid-access chest pain clinic appointment', 'Reception', 'high'],
  ['p029', 'Complete insurance medical report', 'Admin team', 'low'], ['p024', 'DVLA medical form (epilepsy)', 'Admin team', 'normal'],
];
for (const [pid, title, from, priority] of tasks) inbox.push({ id: 'in' + k++, kind: 'task', pid, title, from, mins: ri(30, 3000), priority });
inbox.sort((a, b) => a.mins - b.mins);

// ---------- practice analytics (12 weeks)
const weeks = Array.from({ length: 12 }, (_, i) => ({ w: i - 11, f2f: ri(190, 240), phone: ri(120, 170), video: ri(28, 60), online: ri(70, 140), dna: rf(3.2, 6.8) }));
const panel = {
  generated: '2026-11-30', practice: { name: 'Nura Health Clinic', ods: 'F84999', listSize: 11842, clinicians: CLIN },
  patients: out, inbox, analytics: { weeks, demandByHour: [6, 14, 22, 26, 24, 19, 11, 9, 16, 21, 23, 18, 12, 7].map((v, i) => ({ h: 8 + Math.floor(i / 1.4), v })) },
};
fs.writeFileSync(path.join(OUT, "demo/panel.json"), JSON.stringify(panel));
console.log('patients', out.length, 'today', out.filter((p) => p.today).length, 'inbox', inbox.length, 'bytes', JSON.stringify(panel).length);
