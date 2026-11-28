// Shared helpers for patient + doctor views.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function api(path, opts = {}) {
  const init = { ...opts };
  if (opts.json !== undefined) {
    init.method = init.method || 'POST';
    init.headers = { 'Content-Type': 'application/json', ...(init.headers || {}) };
    init.body = JSON.stringify(opts.json);
    delete init.json;
  }
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status} ${res.statusText}`);
  return data;
}

// Replace innerHTML only when the markup actually changed (keeps videos playing, inputs focused).
export function patch(el, html) {
  if (!el) return false;
  if (el._html === html) return false;
  el.innerHTML = html;
  el._html = html;
  return true;
}

export function events(handlers) {
  let es;
  const connect = () => {
    es = new EventSource('/api/events');
    for (const [type, fn] of Object.entries(handlers)) es.addEventListener(type, (e) => fn(JSON.parse(e.data)));
    es.onerror = () => { /* EventSource auto-reconnects */ };
  };
  connect();
  return () => es?.close();
}

export const URGENCY = {
  emergency: { label: 'Emergency', short: 'A&E now', patient: 'Go to A&E or call 999 now' },
  urgent: { label: 'Urgent', short: 'Same day', patient: 'Be seen today' },
  routine: { label: 'Routine', short: 'This week', patient: 'See a GP this week' },
  self_care: { label: 'Self-care', short: 'Home care', patient: 'Manage at home' },
};
export const URGENCY_ORDER = ['emergency', 'urgent', 'routine', 'self_care'];

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}
export const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';
export const pct = (p) => `${Math.round((p || 0) * 100)}%`;
export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export function sevMeter(n) {
  if (n === undefined || n === null || n === '') return '<span class="dim">–</span>';
  const v = Math.round(Number(n));
  let html = '<span class="sev" style="--n:' + v + '">';
  for (let i = 1; i <= 10; i++) html += `<i class="${i <= v ? 'on' : ''}" style="--n:${i}"></i>`;
  return html + `<b>${v}/10</b></span>`;
}

// Toasts + a soft synthesized chime (no audio assets needed).
let toastWrap;
export function toast({ title, body = '', kind = '', icon = '●', onClick, ms = 6000 }) {
  if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toasts'; document.body.appendChild(toastWrap); }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `<div class="ico">${icon}</div><div><b>${esc(title)}</b><span>${esc(body)}</span></div>`;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  el.onclick = () => { onClick?.(); close(); };
  toastWrap.prepend(el);
  setTimeout(close, ms);
}

let actx;
export function chime(kind = 'soft') {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'alert' ? [880, 660, 880, 660] : kind === 'success' ? [523, 659, 784] : [740, 988];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = actx.currentTime + i * (kind === 'alert' ? 0.16 : 0.12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.55);
    });
  } catch {}
}

export function avatarSvg(name = '?', hue = 165) {
  const initials = String(name).replace(/^Dr\.?\s*/i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g${hue}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},62%,62%)"/><stop offset="1" stop-color="hsl(${hue + 60},62%,58%)"/></linearGradient></defs><rect width="100" height="100" rx="50" fill="url(#g${hue})"/><text x="50" y="58" text-anchor="middle" font-family="Manrope,system-ui" font-weight="800" font-size="34" fill="#fff">${esc(initials)}</text></svg>`;
}
