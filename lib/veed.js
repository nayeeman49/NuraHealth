// VEED API: Fabric 1.0 (image + audio -> talking video) and Dubbing. Every endpoint is async: submit, then poll.
import fs from 'node:fs';
import { cfg } from './env.js';

const BASE = 'https://api.veed.io';

async function vfetch(method, pathname, body) {
  const res = await fetch(BASE + pathname, {
    method,
    headers: {
      Authorization: `Bearer ${cfg().veedKey}`,
      'Content-Type': 'application/json',
      'X-Veed-Media-Expiration-Seconds': '86400',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) {
    const det = (json?.error?.details || json?.detail || []);
    const msg = (json?.error?.message || text.slice(0, 300)) + (Array.isArray(det) && det.length ? ` (${det.map((d) => [d.field || d.loc?.join?.('.'), d.message || d.msg].filter(Boolean).join(': ')).join('; ')})` : '');
    const err = new Error(`VEED ${pathname} ${res.status}: ${msg}`);
    err.status = res.status;
    throw err;
  }
  return json?.data ?? json; // API wraps jobs in { data: {...} }
}

export const fabric = {
  submit: (input) => vfetch('POST', '/v1/fabric-1.0', input),
  get: (id) => vfetch('GET', `/v1/fabric-1.0/${encodeURIComponent(id)}`),
};

export const dubbing = {
  submit: (input) => vfetch('POST', '/v1/dubbing', input),
  get: (id) => vfetch('GET', `/v1/dubbing/${encodeURIComponent(id)}`),
};

export async function waitFor(model, jobId, { intervalMs = 4000, timeoutMs = 10 * 60 * 1000, onTick } = {}) {
  const start = Date.now();
  for (;;) {
    const job = await model.get(jobId);
    onTick?.(job, Date.now() - start);
    if (job.status === 'COMPLETED') return job;
    if (job.status === 'FAILED' || job.status === 'CANCELLED') {
      const details = (job.error?.details || []).map((d) => [d.field, d.message].filter(Boolean).join(': ')).join('; ');
      throw new Error(`VEED job ${job.status.toLowerCase()}: ${job.error?.code || ''} ${job.error?.message || ''}${details ? ` (${details})` : ''}`.trim());
    }
    if (Date.now() - start > timeoutMs) throw new Error('VEED job timed out');
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  return dest;
}

// Rough price guide from the hacker guide, used for the on-screen estimate.
export function estimateCost(seconds, resolution = '480p', dub = false) {
  const fabricRate = resolution === '720p' ? 0.15 : 0.08;
  return +(seconds * fabricRate + (dub ? seconds * 0.11 : 0)).toFixed(2);
}
