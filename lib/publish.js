// VEED needs public http(s) URLs for its inputs. In order of preference:
//  1. PUBLIC_BASE_URL (a tunnel you started yourself) -> serve from this server
//  2. a temporary file host (tries several, in case one is down)
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from './env.js';

const cache = new Map();
const MIME = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm' };

const HOSTS = [
  {
    name: 'catbox.moe',
    async upload(blob, name) {
      const fd = new FormData(); fd.append('reqtype', 'fileupload'); fd.append('fileToUpload', blob, name);
      const r = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: fd, signal: AbortSignal.timeout(25000) });
      const t = (await r.text()).trim();
      if (!r.ok || !/^https?:\/\//.test(t)) throw new Error(`catbox ${r.status}`);
      return t;
    },
  },
  {
    name: 'uguu.se',
    async upload(blob, name) {
      const fd = new FormData(); fd.append('files[]', blob, name);
      const r = await fetch('https://uguu.se/upload', { method: 'POST', body: fd, signal: AbortSignal.timeout(25000) });
      const j = await r.json();
      const u = j?.files?.[0]?.url;
      if (!u) throw new Error(`uguu ${r.status}`);
      return u;
    },
  },
  {
    name: 'litterbox',
    async upload(blob, name) {
      const fd = new FormData(); fd.append('reqtype', 'fileupload'); fd.append('time', '1h'); fd.append('fileToUpload', blob, name);
      const r = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: fd, signal: AbortSignal.timeout(25000) });
      const t = (await r.text()).trim();
      if (!r.ok || !/^https?:\/\//.test(t)) throw new Error(`litterbox ${r.status}`);
      return t;
    },
  },
  {
    name: 'tmpfiles.org',
    async upload(blob, name) {
      const fd = new FormData(); fd.append('file', blob, name);
      const r = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: fd, signal: AbortSignal.timeout(25000) });
      const j = await r.json();
      const u = j?.data?.url;
      if (!u) throw new Error(`tmpfiles ${r.status}`);
      return u.replace(/^http:/, 'https:').replace('tmpfiles.org/', 'tmpfiles.org/dl/'); // direct-download link
    },
  },
];

// Some hosts serve a web page (download screen / bot check) instead of the file, which VEED rejects as
// "input_validation". Download the first bytes back and check they really are audio or an image.
function looksLike(buf, ext) {
  const b = new Uint8Array(buf);
  const hex = (n) => [...b.slice(0, n)].map((x) => x.toString(16).padStart(2, '0')).join('');
  if (ext === '.mp3') return String.fromCharCode(b[0], b[1], b[2]) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
  if (ext === '.jpg' || ext === '.jpeg') return hex(2) === 'ffd8';
  if (ext === '.png') return hex(4) === '89504e47';
  if (ext === '.webp') return String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP';
  return b[0] !== 0x3c; // anything but "<" (HTML)
}
async function verify(url, ext) {
  const r = await fetch(url, { headers: { Range: 'bytes=0-63' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`fetch-back ${r.status}`);
  const buf = await r.arrayBuffer();
  if (!looksLike(buf, ext)) throw new Error(`serves ${r.headers.get('content-type') || 'a web page'}, not the file`);
}

// relPath is relative to ./public, e.g. "media/reply_x.mp3"
export async function publicUrlFor(relPath) {
  const rel = relPath.replace(/^\/+/, '');
  const base = cfg().publicBaseUrl;
  if (base) return `${base}/${rel}`;
  if (cache.has(rel)) return cache.get(rel);

  const abs = path.resolve(process.cwd(), 'public', rel);
  const blob = new Blob([fs.readFileSync(abs)], { type: MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' });
  const errors = [];
  for (const h of HOSTS) {
    try {
      const u = await h.upload(blob, path.basename(abs));
      await verify(u, path.extname(abs).toLowerCase());
      console.log(`  media for VEED: ${h.name} ${u}`);
      cache.set(rel, u);
      return u;
    } catch (e) { errors.push(`${h.name}: ${e.message}`); }
  }
  throw new Error(`Couldn't make the audio reachable for VEED (${errors.join('; ')}). Try again in a moment, or set PUBLIC_BASE_URL to a tunnel you run yourself.`);
}

// Yields a public URL from each route in turn (your tunnel first, then each host), so a caller
// can move on to the next one if VEED rejects a URL.
export async function* candidateUrls(relPath) {
  const rel = relPath.replace(/^\/+/, '');
  if (cfg().publicBaseUrl) yield { url: `${cfg().publicBaseUrl}/${rel}`, host: 'PUBLIC_BASE_URL' };
  const abs = path.resolve(process.cwd(), 'public', rel);
  const blob = new Blob([fs.readFileSync(abs)], { type: MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' });
  for (const h of HOSTS) {
    let url;
    try { url = await h.upload(blob, path.basename(abs)); await verify(url, path.extname(abs).toLowerCase()); }
    catch (e) { console.log(`  ${h.name} unavailable: ${e.message}`); continue; }
    yield { url, host: h.name };
  }
}
