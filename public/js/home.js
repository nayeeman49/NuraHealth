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
  ['Voice replies', cfg.eleven, cfg.eleven ? 'ElevenLabs' : 'demo'],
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
  $('#ava-sub').textContent = 'The live voice agent isn’t set up on this server yet, so the AI will ask each question out loud and you answer.';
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
  ['ava', "Hi Sarah, I'm Steve, the nurse assistant at your practice. What's been bothering you?"],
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
  ln.innerHTML = `<span class="spk">${who === 'ava' ? 'Steve' : 'Sarah'}</span><span class="say"></span>`;
  body.appendChild(ln); while (body.children.length > 7) body.firstElementChild.remove();
  const say = ln.querySelector('.say'), foot = $('.tx-foot');
  foot.classList.toggle('pt', who === 'pt'); $('#tx-who').textContent = who === 'ava' ? 'Steve is speaking…' : 'Sarah is speaking…';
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
  { img: 'gp-overview.jpg', url: 'nurahealth.app/gp', title: 'The GP command centre', text: 'Your whole session on one screen: who’s next, who’s waiting, live Nura Health check-ins, inbox and the patients who need attention.', pts: ['Live triage queue from Steve', 'Day schedule with arrival status', 'Results, prescriptions and letters inbox', 'Search any patient in a keystroke'], href: '/gp.html', cta: 'Open the GP view' },
  { img: 'gp-record.jpg', url: 'nurahealth.app/gp/patient', title: 'Rich patient records', text: 'Problems, medication, allergies, vitals trends and results in a single drawer, with consultation notes and dictation built in.', pts: ['NEWS2 vitals and lab trends', 'Prescribing with allergy and interaction checks', 'Referrals, recalls and care plans', 'Full timeline of every contact'], href: '/gp.html#patients', cta: 'Explore records' },
  { img: 'admin-board.jpg', url: 'nurahealth.app/admin', title: 'Practice operations', text: 'Every request in one queue. Nura Health suggests the right team and clinician; the practice team accepts it, transfers it or auto-routes the lot.', pts: ['Suggested routing with one-click accept', 'Drag-and-drop board by care team', 'Response-time targets for every team', 'Bulk actions and a full audit log'], href: '/admin', cta: 'Open operations' },
  { img: 'admin-rota.jpg', url: 'nurahealth.app/admin/appointments', title: 'Appointments & rota', text: 'See every clinician’s day side by side. Book from a request, check patients in, reschedule, cancel or mark a DNA.', pts: ['Clinician-by-clinician day grid', 'Click any free slot to book', 'Waiting room and live bookings', 'Utilisation for every clinician'], href: '/admin#appointments', cta: 'View the rota' },
];
function setTour(i, user) {
  const t = TOUR[i];
  tourIdx = i; if (user) tourAuto = false;
  $$('[data-tour]').forEach((b) => b.classList.toggle('on', +b.dataset.tour === i));
  $('#tour-copy').innerHTML = `<h3>${t.title}</h3><p>${t.text}</p><ul>${t.pts.map((p) => `<li>${p}</li>`).join('')}</ul><a class="btn" href="${t.href}">${t.cta} →</a>`;
  const img = $('#tour-img'); img.classList.add('swap'); stopScene();
  setTimeout(() => { img.src = `/img/site/${t.img}`; img.alt = t.title; $('#tour-url').textContent = t.url; const go = () => { img.classList.remove('swap'); startScene(i); }; img.onload = go; if (img.complete) go(); }, 220);
}
let tourIdx = 0, tourAuto = true;
$$('[data-tour]').forEach((b) => (b.onclick = () => setTour(+b.dataset.tour, true)));

// ---- the dashboards play like a screen recording: a camera that pans and zooms, a cursor that clicks, highlights and live notifications.
// Coordinates are % of the screenshot. Scenes are scripted, so it needs no video file.
const SCENES = [
  { D: 11000,
    cam: [{ t: 0, fx: .5, fy: .5, z: 1 }, { t: 1100, fx: .5, fy: .5, z: 1 }, { t: 2600, fx: .3, fy: .3, z: 1.9 }, { t: 4800, fx: .6, fy: .5, z: 1.75 }, { t: 6800, fx: .3, fy: .68, z: 1.9 }, { t: 8600, fx: .72, fy: .5, z: 1.7 }, { t: 10200, fx: .5, fy: .5, z: 1 }],
    cur: [{ t: 0, x: 72, y: 62 }, { t: 1700, x: 24, y: 27 }, { t: 3500, x: 24, y: 30 }, { t: 4300, x: 58, y: 45, click: 1 }, { t: 6200, x: 24.5, y: 71 }, { t: 7000, x: 24.5, y: 71, click: 1 }, { t: 8900, x: 85, y: 56 }, { t: 10200, x: 80, y: 40 }],
    hl: [{ t0: 1900, t1: 3500, x: 17.5, y: 19.5, w: 15.5, h: 15 }, { t0: 4200, t1: 6000, x: 49.5, y: 36.5, w: 24, h: 40 }, { t0: 6800, t1: 8200, x: 19, y: 68.4, w: 11.5, h: 4.6 }, { t0: 8600, t1: 10000, x: 75, y: 36, w: 23, h: 43 }],
    toast: [{ t: 700, i: '🔔', a: 'New check-in', b: 'Sarah A., 29 · routed urgent' }, { t: 4600, i: '🩺', a: 'Steve triaged 3 patients', b: 'Summaries are ready to read' }, { t: 7300, i: '▶', a: 'Consultation started', b: 'Notes pre-filled from the call' }] },
  { D: 11000,
    cam: [{ t: 0, fx: .5, fy: .5, z: 1 }, { t: 1100, fx: .5, fy: .5, z: 1 }, { t: 2500, fx: .4, fy: .22, z: 1.9 }, { t: 4300, fx: .55, fy: .33, z: 1.7 }, { t: 6300, fx: .8, fy: .5, z: 1.9 }, { t: 8300, fx: .8, fy: .8, z: 1.85 }, { t: 10200, fx: .5, fy: .5, z: 1 }],
    cur: [{ t: 0, x: 40, y: 60 }, { t: 1800, x: 63, y: 18.5 }, { t: 2700, x: 63, y: 18.5, click: 1 }, { t: 4100, x: 52.5, y: 30 }, { t: 4700, x: 52.5, y: 30, click: 1 }, { t: 6400, x: 82, y: 50 }, { t: 8400, x: 82, y: 80 }, { t: 10200, x: 70, y: 60 }],
    hl: [{ t0: 2200, t1: 3600, x: 59.5, y: 16.5, w: 7.5, h: 4 }, { t0: 4300, t1: 5600, x: 47, y: 27.5, w: 14, h: 5 }, { t0: 5900, t1: 7600, x: 71, y: 38, w: 27, h: 26 }, { t0: 7900, t1: 9800, x: 71, y: 70, w: 27, h: 20 }],
    toast: [{ t: 1000, i: '⚠️', a: 'Allergy flagged', b: 'Penicillin · prescribing checks on' }, { t: 5000, i: '🕒', a: 'Timeline loaded', b: '6 contacts across the record' }, { t: 8500, i: '📈', a: 'QRISK3 recalculated', b: '1.4% 10-year CVD risk' }] },
  { D: 11000,
    cam: [{ t: 0, fx: .5, fy: .5, z: 1 }, { t: 1100, fx: .5, fy: .5, z: 1 }, { t: 2300, fx: .3, fy: .4, z: 1.8 }, { t: 4300, fx: .5, fy: .38, z: 1.55 }, { t: 6000, fx: .85, fy: .15, z: 2 }, { t: 8000, fx: .6, fy: .45, z: 1.6 }, { t: 10200, fx: .5, fy: .5, z: 1 }],
    cur: [{ t: 0, x: 70, y: 70 }, { t: 1700, x: 26, y: 35 }, { t: 2600, x: 26, y: 35, click: 1 }, { t: 4000, x: 61, y: 42 }, { t: 5200, x: 61, y: 42 }, { t: 6500, x: 87.5, y: 13 }, { t: 7100, x: 87.5, y: 13, click: 1 }, { t: 8800, x: 75, y: 50 }, { t: 10200, x: 70, y: 70 }],
    ghost: [{ t: 2600, x: 19, y: 29, o: 0, s: 1 }, { t: 2800, x: 19, y: 29, o: 1, s: 1.04 }, { t: 4000, x: 55.5, y: 36, o: 1, s: 1.04 }, { t: 4400, x: 55.5, y: 36, o: 0, s: 1 }],
    hl: [{ t0: 4000, t1: 5600, x: 53, y: 22.5, w: 17, h: 70 }, { t0: 6400, t1: 8200, x: 83.5, y: 10.5, w: 9.5, h: 5 }],
    toast: [{ t: 900, i: '📥', a: '15 requests unassigned', b: 'Suggested team shown on each' }, { t: 4300, i: '✅', a: 'Routed to GP team', b: 'Dr Khan · 15h left' }, { t: 7500, i: '⚡', a: 'Auto-routed 12 requests', b: 'Every team within its target' }] },
  { D: 11000,
    cam: [{ t: 0, fx: .5, fy: .5, z: 1 }, { t: 1100, fx: .5, fy: .5, z: 1 }, { t: 2400, fx: .25, fy: .17, z: 1.9 }, { t: 4000, fx: .45, fy: .62, z: 1.75 }, { t: 6300, fx: .85, fy: .68, z: 1.9 }, { t: 8300, fx: .62, fy: .3, z: 1.8 }, { t: 10200, fx: .5, fy: .5, z: 1 }],
    cur: [{ t: 0, x: 60, y: 60 }, { t: 1900, x: 26.7, y: 15 }, { t: 2600, x: 26.7, y: 15, click: 1 }, { t: 4200, x: 47, y: 80 }, { t: 4900, x: 47, y: 80, click: 1 }, { t: 6600, x: 87.5, y: 72 }, { t: 8600, x: 66, y: 24 }, { t: 9200, x: 66, y: 24, click: 1 }, { t: 10200, x: 60, y: 50 }],
    ghost: [{ t: 4900, x: 42.2, y: 77.4, o: 0, s: .7 }, { t: 5200, x: 42.2, y: 77.4, o: 1, s: 1.06 }, { t: 5500, x: 42.2, y: 77.4, o: 1, s: 1 }, { t: 9900, x: 42.2, y: 77.4, o: 1, s: 1 }, { t: 10200, x: 42.2, y: 77.4, o: 0, s: 1 }],
    hl: [{ t0: 1900, t1: 3300, x: 17.7, y: 10.8, w: 38, h: 9 }, { t0: 6000, t1: 8000, x: 76.8, y: 57, w: 21.5, h: 38 }, { t0: 8400, t1: 10000, x: 63.4, y: 22, w: 5.4, h: 4.6 }],
    toast: [{ t: 900, i: '👥', a: '10 clinicians on the rota', b: '53 appointments today' }, { t: 5200, i: '📅', a: 'Booked · 13:00', b: 'Dr Sofia Rossi · confirmation sent' }, { t: 6800, i: '🛋️', a: '3 patients in the waiting room', b: 'Checked in from their phones' }] },
];
const stage = $('#tour-stage'), cam = $('#tour-cam'), cursor = $('#tour-cursor'), toasts = $('#tour-toasts'), prog = $('#tour-prog');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let run = null, raf = 0, visible = true, lastNow = 0;
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function sample(keys, t, props) {
  if (!keys?.length) return null;
  if (t <= keys[0].t) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b.t) { const p = ease((t - a.t) / (b.t - a.t)); const o = {}; props.forEach((k) => (o[k] = a[k] + (b[k] - a[k]) * p)); return o; }
  }
  return keys[keys.length - 1];
}
function stopScene() { cancelAnimationFrame(raf); raf = 0; run = null; cam.querySelectorAll('.hl,.ghost,.rip').forEach((n) => n.remove()); toasts.innerHTML = ''; cam.style.transform = ''; cursor.style.opacity = 0; prog.style.width = '0'; }
function startScene(i) {
  stopScene();
  if (REDUCED) return;
  const sc = SCENES[i]; if (!sc) return;
  const hls = (sc.hl || []).map((h) => { const n = document.createElement('span'); n.className = 'hl'; Object.assign(n.style, { left: h.x + '%', top: h.y + '%', width: h.w + '%', height: h.h + '%' }); cam.appendChild(n); return n; });
  const ghost = sc.ghost ? (() => { const n = document.createElement('span'); n.className = 'ghost'; n.innerHTML = '<b></b><i></i>'; cam.appendChild(n); return n; })() : null;
  run = { sc, el: 0, hls, ghost, clicks: new Set(), toasts: new Set() };
  cursor.style.opacity = 1; lastNow = performance.now(); raf = requestAnimationFrame(frame);
}
function ripple(x, y) { const r = document.createElement('span'); r.className = 'rip'; r.style.left = x + '%'; r.style.top = y + '%'; cam.appendChild(r); setTimeout(() => r.remove(), 800); cursor.classList.add('press'); setTimeout(() => cursor.classList.remove('press'), 180); }
function pop(t) { const n = document.createElement('div'); n.className = 'fx-toast'; n.innerHTML = `<span>${t.i}</span><div><b>${t.a}</b><small>${t.b}</small></div>`; toasts.appendChild(n); requestAnimationFrame(() => n.classList.add('on')); setTimeout(() => n.classList.remove('on'), 2600); setTimeout(() => n.remove(), 3000); while (toasts.children.length > 2) toasts.firstChild.remove(); }
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!run) return;
  const dt = Math.min(100, now - lastNow); lastNow = now;
  if (document.hidden || !visible) return;
  run.el += dt;
  const { sc } = run, t = run.el, W = stage.clientWidth, H = stage.clientHeight;
  const c = sample(sc.cam, t, ['fx', 'fy', 'z']);
  const tx = Math.min(0, Math.max(W - W * c.z, W / 2 - c.fx * W * c.z)), ty = Math.min(0, Math.max(H - H * c.z, H / 2 - c.fy * H * c.z));
  cam.style.transform = `translate(${tx}px,${ty}px) scale(${c.z})`;
  const p = sample(sc.cur, t, ['x', 'y']);
  cursor.style.transform = `translate(${tx + (p.x / 100) * W * c.z}px,${ty + (p.y / 100) * H * c.z}px)`;
  sc.cur.forEach((k, idx) => { if (k.click && t >= k.t && !run.clicks.has(idx)) { run.clicks.add(idx); ripple(k.x, k.y); } });
  run.hls.forEach((n, idx) => n.classList.toggle('on', t >= sc.hl[idx].t0 && t <= sc.hl[idx].t1));
  if (run.ghost) { const g = sample(sc.ghost, t, ['x', 'y', 'o', 's']); Object.assign(run.ghost.style, { left: g.x + '%', top: g.y + '%', opacity: g.o, transform: `scale(${g.s})` }); }
  sc.toast.forEach((k, idx) => { if (t >= k.t && !run.toasts.has(idx)) { run.toasts.add(idx); pop(k); } });
  prog.style.width = Math.min(100, (t / sc.D) * 100) + '%';
  if (t >= sc.D) { if (tourAuto) setTour((tourIdx + 1) % TOUR.length); else startScene(tourIdx); }
}
new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.25 }).observe(stage);
setTour(0);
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


// ---------- hero video: make sure it starts on its own
// Muted autoplay is allowed everywhere, but some browsers (Safari Low Power Mode, data saver) still block it.
// Set muted in script too, try to play, and retry on the first interaction if the browser refused.
{
  const v = document.getElementById('hero-video');
  if (v) {
    // Pick the sharpest file the screen can use without wasting data: 720p, 1080p (default), 1440p or 4K.
    {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), px = window.innerWidth * dpr, nc = navigator.connection;
      const slow = nc && (nc.saveData || /(^|-)2g$/.test(nc.effectiveType || ''));
      const tier = slow || px < 1000 ? '720' : px >= 3200 ? '2160' : px >= 2200 ? '1440' : '';
      if (tier) { v.src = '/img/hero-' + tier + '.mp4'; v.load(); }
    }
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    let swapped = false;
    const hint = document.createElement('button');
    hint.type = 'button'; hint.className = 'hero-play hidden'; hint.setAttribute('aria-label', 'Play background video'); hint.innerHTML = '&#9654; Play video';
    v.closest('.hero')?.appendChild(hint); hint.addEventListener('click', () => v.play());
    // As soon as the real video does start (e.g. after the first click or scroll), switch back to it: it is much sharper than the image fallback.
    v.addEventListener('playing', () => { hint.classList.add('hidden'); v.style.display = ''; document.querySelector('.hero-anim')?.remove(); swapped = false; });
    // If the browser refuses to autoplay video (Safari Low Power Mode, "Never Auto-Play", embedded previews),
    // fall back to an animated image, which every browser plays without permission.
    const useImage = () => {
      if (swapped || !v.isConnected) return; swapped = true;
      const im = new Image(); im.className = 'hero-anim'; im.alt = ''; im.decoding = 'async';
      im.onload = () => { v.style.display = 'none'; hint.classList.add('hidden'); };
      im.onerror = () => { hint.classList.remove('hidden'); };
      im.src = '/img/hero-loop.webp';
      v.parentNode.insertBefore(im, v.nextSibling);
    };
    const start = () => { const p = v.play(); if (p && p.catch) p.catch((e) => { console.warn('Hero video autoplay was blocked by the browser, using animated fallback:', e.name); useImage(); }); };
    setTimeout(() => { if (v.paused) useImage(); }, 1500);
    start();
    v.addEventListener('canplay', start, { once: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && v.paused) start(); });
    const kick = () => { if (v.paused) start(); ['pointerdown', 'touchstart', 'keydown', 'scroll', 'mousemove'].forEach((e) => window.removeEventListener(e, kick)); };
    ['pointerdown', 'touchstart', 'keydown', 'scroll', 'mousemove'].forEach((e) => window.addEventListener(e, kick, { passive: true }));
  }
}


// ---------- hero photo: if a photo is present it replaces the video (sharper, lighter, no autoplay issues)
{
  const ph = document.querySelector('.hero-photo');
  if (ph) {
    const use = () => {
      if (!ph.naturalWidth) return;
      ph.classList.add('ok');
      const v = document.getElementById('hero-video'); if (v) { v.pause(); v.remove(); }
      document.querySelector('.hero-anim')?.remove(); document.querySelector('.hero-play')?.remove();
    };
    ph.complete ? use() : ph.addEventListener('load', use, { once: true });
    ph.addEventListener('error', () => ph.remove(), { once: true });
  }
}


// ---------- hero motion: word-by-word headline, pointer and scroll parallax, scroll progress hairline
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h1 = document.getElementById('hx-title');
  if (h1 && !h1.dataset.split) {
    h1.dataset.split = '1';
    const text = h1.textContent.trim();
    h1.setAttribute('aria-label', text);
    // each word is a nowrap group of char spans, so layout is final from the first frame
    h1.innerHTML = text.split(/\s+/).map((w) => `<span class="tw" aria-hidden="true">${[...w].map((c) => `<span class="c">${c}</span>`).join('')}</span>`).join(' ');
    const chars = [...h1.querySelectorAll('.c')];
    const caret = document.createElement('span'); caret.className = 'caret'; caret.setAttribute('aria-hidden', 'true');
    if (reduce) { chars.forEach((c) => c.classList.add('on')); }
    else {
      let n = 0;
      const step = () => {
        if (n >= chars.length) { setTimeout(() => caret.classList.add('done'), 1800); return; }
        const c = chars[n++]; c.classList.add('on'); c.after(caret);
        const t = c.textContent;
        setTimeout(step, (t === ',' ? 380 : 48) + Math.random() * 42);
      };
      chars[0].before(caret);
      setTimeout(step, 450);
    }
  }
  document.documentElement.classList.add('hx-ready');
  if (!reduce) {
    const hero = document.querySelector('.hero.hx'), bg = hero?.querySelector('.hero-bg'), inn = hero?.querySelector('.hx-in'), prog = document.getElementById('nav-prog');
    let tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, raf = 0, visible = true;
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) tick(); }).observe(hero);
    const tick = () => {
      cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
      const sc = Math.min(sy, innerHeight);
      bg.style.transform = `translate3d(${cx.toFixed(2)}px, ${(cy + sc * 0.18).toFixed(2)}px, 0) scale(1.05)`;
      inn.style.transform = `translate3d(0, ${(-sc * 0.12).toFixed(2)}px, 0)`;
      inn.style.opacity = String(Math.max(0, 1 - sc / (innerHeight * 0.75)).toFixed(3));
      raf = visible ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('scroll', () => { sy = scrollY; if (prog) prog.style.transform = `scaleX(${(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)})`; }, { passive: true });
    if (matchMedia('(pointer: fine)').matches) hero.addEventListener('pointermove', (e) => { tx = -(e.clientX / innerWidth - 0.5) * 22; ty = -(e.clientY / innerHeight - 0.5) * 14; });
    tick();
    // cursor spotlight in the hero
    if (matchMedia('(pointer: fine)').matches) {
      hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); hero.style.setProperty('--mx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--my', (e.clientY - r.top) + 'px'); hero.classList.add('spot'); });
      hero.addEventListener('pointerleave', () => hero.classList.remove('spot'));
      // magnetic hero buttons
      hero.querySelectorAll('.hx-cta .btn').forEach((b) => {
        b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 10}px, ${((e.clientY - r.top) / r.height - 0.5) * 8}px)`; });
        b.addEventListener('pointerleave', () => { b.style.transform = ''; });
      });
      // soft 3D tilt on the start-section cards
      document.querySelectorAll('.start-sec .card, .start-card, .start-grid > *').forEach((el) => {
        el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; el.style.transform = `perspective(900px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-3px)`; });
        el.addEventListener('pointerleave', () => { el.style.transform = ''; });
      });
    }
  }
}
