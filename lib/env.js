// Tiny .env loader + config (no dependencies).
import fs from 'node:fs';
import path from 'node:path';

export function loadEnv(file = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (process.env[key] === undefined || process.env[key] === '') process.env[key] = val;
  }
}

export function cfg() {
  const e = process.env;
  return {
    port: Number(e.PORT || 3000),
    appName: e.APP_NAME || 'Nura Health',
    elevenKey: e.ELEVENLABS_API_KEY || '',
    agentId: e.ELEVENLABS_AGENT_ID || '',
    nurseVoiceId: e.NURSE_VOICE_ID || 'cgSgspJ2msm6clMCkdW9', // "Jessica" premade voice (warm, conversational)
    nurseTtsModel: e.NURSE_TTS_MODEL || 'eleven_turbo_v2',
    nurseSpeed: Math.min(1.2, Math.max(0.7, Number(e.NURSE_SPEED || 1.1))),
    doctorVoiceId: e.DOCTOR_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb', // "George" (British) premade voice
    ttsModel: e.TTS_MODEL || 'eleven_multilingual_v2',
    parallelKey: e.PARALLEL_API_KEY || '',
    veedKey: e.VEED_API_KEY || '',
    veedResolution: e.VEED_RESOLUTION === '720p' ? '720p' : '480p',
    publicBaseUrl: (e.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
    defaultFaceUrl: e.DEFAULT_FACE_URL || 'https://static-assets.veed.io/api-examples/fabric-input.png',
    doctorName: e.DOCTOR_NAME || 'Dr. Amara Khan',
    doctorTitle: e.DOCTOR_TITLE || 'GP · Nura Health Clinic',
    defaultLocation: e.DEFAULT_LOCATION || 'Shoreditch, London',
    seed: e.SEED_CASES !== '0',
  };
}
