// Verifies each API key with a cheap live call.   npm run check
import { loadEnv, cfg } from '../lib/env.js';
loadEnv();
const C = cfg();
const eleven = await import('../lib/eleven.js');
const parallel = await import('../lib/parallel.js');
const veed = await import('../lib/veed.js');

const row = (ok, name, detail) => console.log(`  ${ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m'} ${name.padEnd(16)} ${detail}`);
console.log('');
try { if (!C.elevenKey) throw new Error('ELEVENLABS_API_KEY not set'); const s = await eleven.me(); row(true, 'ElevenLabs', `${s.tier} plan · ${s.character_count}/${s.character_limit} characters used`); } catch (e) { row(false, 'ElevenLabs', e.message); }
try { if (!C.agentId) throw new Error('ELEVENLABS_AGENT_ID not set: run npm run setup-agent'); await eleven.signedUrl(C.agentId); row(true, 'Voice agent', C.agentId); } catch (e) { row(false, 'Voice agent', e.message); }
try { if (!C.parallelKey) throw new Error('PARALLEL_API_KEY not set'); const r = await parallel.nearby({ patient: { location: C.defaultLocation } }, 'self_care'); row(true, 'Parallel', `Places OK: ${r.results.map((p) => p.name).join(', ') || 'no results'}`); } catch (e) { row(false, 'Parallel', e.message); }
try {
  if (!C.veedKey) throw new Error('VEED_API_KEY not set');
  try { await veed.fabric.get('00000000-0000-0000-0000-000000000000'); row(true, 'VEED', 'key accepted'); }
  catch (e) { if ([400, 404, 422].includes(e.status)) row(true, 'VEED', `key accepted (${e.status} for dummy job is expected)`); else throw e; }
} catch (e) { row(false, 'VEED', e.message); }
row(true, 'Media hosting', C.publicBaseUrl || 'litterbox.catbox.moe fallback (set PUBLIC_BASE_URL to use a tunnel)');
console.log('');
