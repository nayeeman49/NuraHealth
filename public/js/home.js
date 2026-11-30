// Nura Health landing page
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let cfg = {};
try { cfg = await fetch('/api/config').then((r) => r.json()); } catch {}

// ---------- service status
const chips = [
  ['Voice nurse', cfg.voiceAgent, cfg.voiceAgent ? 'ElevenLabs live' : 'not set up'],
  ['Dictation', cfg.eleven || 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window, cfg.eleven ? 'ElevenLabs' : 'browser'],
  ['Triage', cfg.parallel, cfg.parallel ? 'Parallel' : 'demo data'],
  ['Video replies', cfg.veed, cfg.veed ? 'VEED' : 'voice only'],
];
$('#status').innerHTML = chips.map(([n, on, s]) => `<span class="st ${on ? 'on' : ''}"><i></i>${n} <small>${esc(s)}</small></span>`).join('');

// ---------- patient start: two choices
// If the patient has checked in before on this device, skip the details step.
let saved = null; try { saved = JSON.parse(localStorage.getItem('fl_patient') || 'null'); } catch {}
const go = saved?.name && saved?.age ? '&go=1' : '';
const liveHref = `/patient?mode=live${go}`, selfHref = `/patient?mode=self${go}`;
$('#go-ava').href = liveHref; $('#go-form').href = selfHref;
$$('[data-ava]').forEach((a) => (a.href = liveHref)); $$('[data-form]').forEach((a) => (a.href = selfHref));
if (saved?.name) $('.start-h p').textContent = `Welcome back, ${saved.name.split(' ')[0]}. Choose how you'd like to tell us.`;
if (cfg && Object.keys(cfg).length && !cfg.voiceAgent) {
  $('#go-ava').classList.add('off');
  $('#ava-sub').textContent = 'The live voice agent isn’t set up on this server yet, so Ava will ask each question out loud and you answer.';
}

// ---------- nav
const nav = $('#nav');
const onScroll = () => nav.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
$('#burger').onclick = () => nav.classList.toggle('open');
$$('.links a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));

// ---------- reveal on scroll + counters
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); io.unobserve(e.target);
  $$('[data-count]', e.target).forEach(countUp);
}), { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
$$('.rv').forEach((el) => io.observe(el));
function countUp(el) {
  const to = +el.dataset.count, t0 = performance.now(), dur = 1300;
  (function f(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(f); })(t0);
}

// ---------- live transcript demo
const SCRIPT = [
  ['ava', "Hi Sarah, I'm Ava, the nurse assistant at your practice. What's been bothering you?"],
  ['pt', "I've had an <mark>itchy red rash on my left forearm</mark>.", { pc: 'Itchy red rash, left forearm' }],
  ['ava', 'I’m sorry to hear that. When did it start?'],
  ['pt', 'About <mark>three days ago</mark>. It’s got a bit bigger since.', { on: '3 days, slowly spreading' }],
  ['ava', 'On a scale of one to ten, how much is it bothering you?'],
  ['pt', 'Maybe a <mark>four</mark>. Mostly itchy, not really painful.', { sev: '4 / 10, itch more than pain' }],
  ['ava', 'Any fever, swelling of your lips or face, or trouble breathing?'],
  ['pt', '<mark>No</mark>, nothing like that.', { rf: 'None: no fever, angioedema or breathing difficulty' }],
  ['ava', 'Thank you. Are you allergic to any medicines?'],
  ['pt', 'Just <mark>penicillin</mark>. It gives me a rash.', { al: 'Penicillin (rash)' }],
  ['ava', "Thanks Sarah. I've sent this to your practice and they'll be in touch soon.", { done: true }],
];
const brief = $('#brief'), body = $('#tx-body');
let txStart = 0;
function resetBrief() {
  $$('dd', brief).forEach((d) => { d.textContent = '—'; d.classList.remove('fill'); });
  $$('.urg-bar i').forEach((i) => (i.style.width = '0'));
  $('#urg-label').textContent = 'Assessing'; $('#br-state').textContent = 'Writing…'; $('#br-state').classList.remove('done');
  $('#route-out b').textContent = '—'; body.innerHTML = ''; txStart = performance.now();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function typeLine(who, html) {
  const ln = document.createElement('div'); ln.className = `ln ${who}`;
  ln.innerHTML = `<span class="spk">${who === 'ava' ? 'Ava' : 'Sarah'}</span><span class="say"></span>`;
  body.appendChild(ln); while (body.children.length > 7) body.firstElementChild.remove();
  const say = ln.querySelector('.say'), foot = $('.tx-foot');
  foot.classList.toggle('pt', who === 'pt'); $('#tx-who').textContent = who === 'ava' ? 'Ava is speaking…' : 'Sarah is speaking…';
  // type word by word, keeping <mark> tags intact
  const tokens = html.match(/<mark>.*?<\/mark>[.,]?\s*|\S+\s*/g) || [];
  let out = '';
  for (const tk of tokens) { out += tk; say.innerHTML = out + '<span class="caret"></span>'; await sleep(who === 'ava' ? 55 : 75); }
  say.innerHTML = out;
}
async function runTranscript() {
  for (;;) {
    resetBrief();
    for (const [who, html, fill] of SCRIPT) {
      await typeLine(who, html);
      if (fill) {
        for (const [k, v] of Object.entries(fill)) { const dd = brief.querySelector(`[data-k=${k}]`); if (dd) { dd.textContent = v; dd.classList.add('fill'); } }
        if (fill.rf) { const w = { e: 3, u: 9, r: 70, s: 18 }; for (const [k, v] of Object.entries(w)) $(`.urg-bar .${k}`).style.width = v + '%'; $('#urg-label').textContent = 'Routine · 70%'; }
        if (fill.al) $('#route-out b').textContent = '🧴 Skin clinic · Dr Sofia Rossi';
        if (fill.done) { $('#br-state').textContent = 'Brief ready'; $('#br-state').classList.add('done'); $('#tx-who').textContent = 'Check-in complete'; }
      }
      await sleep(who === 'ava' ? 500 : 750);
    }
    await sleep(4200);
  }
}
setInterval(() => { const s = Math.round((performance.now() - txStart) / 1000); $('#tx-time').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 500);
const txObs = new IntersectionObserver((es) => { if (es[0].isIntersecting) { txObs.disconnect(); runTranscript(); } }, { threshold: 0.3 });
txObs.observe($('#transcript'));

// ---------- product tour
const TOUR = [
  { img: 'gp-overview.jpg', url: 'nurahealth.app/gp', title: 'The GP command centre', text: 'Your whole session on one screen: who’s next, who’s waiting, live Nura Health check-ins, inbox and the patients who need attention.', pts: ['Live triage queue from Ava', 'Day schedule with arrival status', 'Results, prescriptions and letters inbox', 'Search any patient in a keystroke'], href: '/gp.html', cta: 'Open the GP view' },
  { img: 'gp-record.jpg', url: 'nurahealth.app/gp/patient', title: 'Rich patient records', text: 'Problems, medication, allergies, vitals trends and results in a single drawer, with consultation notes and dictation built in.', pts: ['NEWS2 vitals and lab trends', 'Prescribing with allergy and interaction checks', 'Referrals, recalls and care plans', 'Full timeline of every contact'], href: '/gp.html#patients', cta: 'Explore records' },
  { img: 'admin-board.jpg', url: 'nurahealth.app/admin', title: 'Practice operations', text: 'Every request in one queue. Nura Health suggests the right team and clinician; the practice team accepts it, transfers it or auto-routes the lot.', pts: ['Suggested routing with one-click accept', 'Drag-and-drop board by care team', 'Response-time targets for every team', 'Bulk actions and a full audit log'], href: '/admin', cta: 'Open operations' },
  { img: 'admin-rota.jpg', url: 'nurahealth.app/admin/appointments', title: 'Appointments & rota', text: 'See every clinician’s day side by side. Book from a request, check patients in, reschedule, cancel or mark a DNA.', pts: ['Clinician-by-clinician day grid', 'Click any free slot to book', 'Waiting room and live bookings', 'Utilisation for every clinician'], href: '/admin#appointments', cta: 'View the rota' },
];
function setTour(i) {
  const t = TOUR[i];
  $$('[data-tour]').forEach((b) => b.classList.toggle('on', +b.dataset.tour === i));
  $('#tour-copy').innerHTML = `<h3>${t.title}</h3><p>${t.text}</p><ul>${t.pts.map((p) => `<li>${p}</li>`).join('')}</ul><a class="btn" href="${t.href}">${t.cta} →</a>`;
  const img = $('#tour-img'); img.classList.add('swap');
  setTimeout(() => { img.src = `/img/site/${t.img}`; img.alt = t.title; $('#tour-url').textContent = t.url; img.onload = () => img.classList.remove('swap'); if (img.complete) img.classList.remove('swap'); }, 200);
}
$$('[data-tour]').forEach((b) => (b.onclick = () => { setTour(+b.dataset.tour); clearInterval(tourTimer); }));
setTour(0);
let ti = 0; const tourTimer = setInterval(() => { if (document.hidden) return; ti = (ti + 1) % TOUR.length; setTour(ti); }, 7000);
TOUR.forEach((t) => { const im = new Image(); im.src = `/img/site/${t.img}`; });

// ---------- demo corner box
const box = $('#demo-box');
let userTouched = false;
addEventListener('scroll', () => { if (!userTouched && scrollY > innerHeight * 0.8) box.classList.add('min'); }, { passive: true });
try { if (localStorage.getItem('fl_demo_min') === '1' || innerWidth < 760) box.classList.add('min'); } catch {}
$('#demo-tog').onclick = () => { userTouched = true; box.classList.toggle('min'); $('#demo-tog').setAttribute('aria-expanded', !box.classList.contains('min')); try { localStorage.setItem('fl_demo_min', box.classList.contains('min') ? '1' : '0'); } catch {} };
$('#demo-both').onclick = (e) => {
  e.preventDefault();
  const w = Math.floor(screen.availWidth / 2), h = screen.availHeight;
  window.open('/gp.html#triage', 'fl_doctor', `left=${w},top=0,width=${w},height=${h}`);
  location.href = '/patient?demo=1';
};

// ---------- staff log in (GP / admin)
const login = $('#login');
function setTab(t) {
  $('#ltabs').dataset.tab = t;
  $('#gp-pane').classList.toggle('hidden', t !== 'gp'); $('#admin-pane').classList.toggle('hidden', t !== 'admin');
}
function openLogin(t = 'gp') { setTab(t); login.classList.remove('hidden'); setTimeout(() => $(`#${t === 'gp' ? 'g' : 'a'}-name`).focus(), 60); history.replaceState(null, '', '#' + t); }
function closeLogin() { login.classList.add('hidden'); if (['#gp', '#admin'].includes(location.hash)) history.replaceState(null, '', location.pathname); }
$$('[data-login]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); openLogin(b.dataset.login); }));
$('#lt-gp').onclick = () => setTab('gp'); $('#lt-admin').onclick = () => setTab('admin');
login.addEventListener('click', (e) => { if (e.target === login || e.target.closest('[data-close]')) closeLogin(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !login.classList.contains('hidden')) closeLogin(); });
if (['#gp', '#admin'].includes(location.hash)) openLogin(location.hash.slice(1));

try { $('#g-name').value = localStorage.getItem('fl_gp_name') || cfg.doctor?.name || ''; } catch {}
$('#g-title').value = cfg.doctor?.title || '';
$('#gp-pane').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#g-name').value.trim(), title = $('#g-title').value.trim();
  if (!name) return;
  try { localStorage.setItem('fl_gp_name', name); } catch {}
  try { await fetch('/api/doctor/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ...(title ? { title } : {}) }) }); } catch {}
  location.href = '/gp.html';
});
try { const a = JSON.parse(localStorage.getItem('fl_admin') || 'null'); if (a) { $('#a-name').value = a.name || ''; $('#a-role').value = a.role || 'Practice manager'; } } catch {}
$('#admin-pane').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#a-name').value.trim(); if (!name) return;
  try { localStorage.setItem('fl_admin', JSON.stringify({ name, role: $('#a-role').value })); } catch {}
  location.href = '/admin';
});

// ---------- animated voice waveform over the hero video
const cv = $('#wave'), g = cv.getContext('2d');
const fit = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; };
fit(); addEventListener('resize', fit);
const lines = [
  { c: 'rgba(94,230,207,.55)', a: 0.32, f: 1.6, s: 0.9, p: 0 },
  { c: 'rgba(184,182,255,.45)', a: 0.24, f: 2.3, s: -0.7, p: 2 },
  { c: 'rgba(255,255,255,.16)', a: 0.18, f: 3.1, s: 1.3, p: 4 },
];
let heroVisible = true;
new IntersectionObserver((es) => (heroVisible = es[0].isIntersecting)).observe($('.hero'));
(function draw(t) {
  if (heroVisible) {
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const talk = 0.55 + 0.45 * Math.sin(t / 1400) * Math.sin(t / 530);
    for (const l of lines) {
      g.beginPath();
      for (let x = 0; x <= W; x += 6) {
        const u = x / W, env = Math.sin(Math.PI * u) ** 1.6;
        const y = H * 0.62 + Math.sin(u * Math.PI * 2 * l.f + (t / 1000) * l.s * 3 + l.p) * H * l.a * env * talk + Math.sin(u * 40 + t / 180) * H * 0.012 * env;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.strokeStyle = l.c; g.lineWidth = 2 * devicePixelRatio; g.stroke();
    }
  }
  requestAnimationFrame(draw);
})(0);
