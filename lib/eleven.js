// ElevenLabs: signed URL for the voice agent, text-to-speech for the doctor, instant voice cloning.
import { cfg } from './env.js';

const BASE = 'https://api.elevenlabs.io';

async function efetch(pathname, init = {}) {
  const res = await fetch(BASE + pathname, { ...init, headers: { 'xi-api-key': cfg().elevenKey, ...(init.headers || {}) } });
  if (!res.ok) {
    const t = await res.text();
    const err = new Error(`ElevenLabs ${pathname.split('?')[0]} ${res.status}: ${t.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res;
}

export async function signedUrl(agentId) {
  const r = await efetch(`/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`);
  return (await r.json()).signed_url;
}

export async function conversationToken(agentId) {
  const r = await efetch(`/v1/convai/conversation/token?agent_id=${encodeURIComponent(agentId)}`);
  return (await r.json()).token;
}

export async function tts(text, voiceId, modelId = cfg().ttsModel) {
  const r = await efetch(`/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: modelId, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
  });
  return Buffer.from(await r.arrayBuffer());
}

export async function cloneVoice(name, buffer, mime, filename) {
  const fd = new FormData();
  fd.append('name', name);
  fd.append('description', 'Nura Health doctor AI twin (recorded with consent)');
  fd.append('remove_background_noise', 'true');
  fd.append('files', new Blob([buffer], { type: mime || 'audio/webm' }), filename || 'sample.webm');
  const r = await efetch('/v1/voices/add', { method: 'POST', body: fd });
  const j = await r.json();
  return j.voice_id;
}

export async function me() {
  const r = await efetch('/v1/user/subscription');
  return r.json();
}

export async function stt(buffer, mime = 'audio/webm', lang) {
  const fd = new FormData();
  fd.append('model_id', 'scribe_v1');
  if (lang) fd.append('language_code', lang);
  fd.append('file', new Blob([buffer], { type: mime }), 'dictation.' + (mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'));
  const r = await efetch('/v1/speech-to-text', { method: 'POST', body: fd });
  return ((await r.json()).text || '').trim();
}
