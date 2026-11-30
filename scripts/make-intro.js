// Pre-renders Ava's greeting as a VEED Fabric talking video (public/media/nurse-intro.mp4).
// The patient app plays it when a consultation starts, then hands over to the live voice agent.
//   1. Put a front-facing portrait at public/img/nurse.jpg (or it uses VEED's sample face)
//   2. npm run make-intro
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, cfg } from '../lib/env.js';
loadEnv();
const C = cfg();
const eleven = await import('../lib/eleven.js');
const veed = await import('../lib/veed.js');
const { publicUrlFor } = await import('../lib/publish.js');

if (!C.elevenKey || !C.veedKey) { console.error('\n  Needs ELEVENLABS_API_KEY and VEED_API_KEY in .env\n'); process.exit(1); }
const text = process.argv.slice(2).join(' ') || "Hi, I'm Ava, the nurse at Nura Health. I'll ask you a few quick questions, and if anything is visible I'll ask for a photo. Then a real doctor will look at it today.";

fs.mkdirSync('public/media', { recursive: true });
console.log('\n  1/3 Generating Ava\'s voice with ElevenLabs…');
fs.writeFileSync('public/media/nurse-intro.mp3', await eleven.tts(text, C.nurseVoiceId));
const hasNurse = fs.existsSync('public/img/nurse.jpg');
const image_url = hasNurse ? await publicUrlFor('img/nurse.jpg') : C.defaultFaceUrl;
const audio_url = await publicUrlFor('media/nurse-intro.mp3');
console.log(`  2/3 Animating ${hasNurse ? 'public/img/nurse.jpg' : "VEED's sample face"} with Fabric 1.0 (${C.veedResolution})…`);
const job = await veed.fabric.submit({ image_url, audio_url, resolution: C.veedResolution });
const done = await veed.waitFor(veed.fabric, job.job_id, { onTick: (_, ms) => process.stdout.write(`\r      ${Math.round(ms / 1000)}s `) });
console.log('\n  3/3 Downloading…');
await veed.download(done.result.video.url, path.resolve('public/media/nurse-intro.mp4'));
console.log('\n  ✓ Saved public/media/nurse-intro.mp4. The patient app will play it automatically (English sessions).\n');
