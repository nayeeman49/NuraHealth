// Creates the "Steve" voice agent in your ElevenLabs account and writes ELEVENLABS_AGENT_ID into .env.
//   npm run setup-agent            create a new agent
//   npm run setup-agent -- --update  push prompt/tool changes to the agent already in .env
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, cfg } from '../lib/env.js';
import { agentBody, TOOLS } from '../lib/agent-config.js';

loadEnv();
const C = cfg();
if (!C.elevenKey) { console.error('\n  Set ELEVENLABS_API_KEY in .env first (copy .env.example to .env).\n'); process.exit(1); }

const H = { 'xi-api-key': C.elevenKey, 'Content-Type': 'application/json' };
const update = process.argv.includes('--update') && C.agentId;

async function call(method, url, body) {
  const r = await fetch('https://api.elevenlabs.io' + url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) { const e = new Error(`${r.status} ${t.slice(0, 600)}`); e.status = r.status; throw e; }
  return t ? JSON.parse(t) : {};
}

const body = agentBody({ voiceId: C.nurseVoiceId, ttsModel: C.nurseTtsModel, speed: C.nurseSpeed });
console.log(`\n  Voice ${C.nurseVoiceId} · model ${C.nurseTtsModel} · speed ${C.nurseSpeed}`);
let agentId;
try {
  if (update) { await call('PATCH', `/v1/convai/agents/${C.agentId}`, body); agentId = C.agentId; }
  else agentId = (await call('POST', '/v1/convai/agents/create', body)).agent_id;
} catch (e) {
  // Some accounts require tools to be created separately and referenced by id. Anything else is a real error.
  if (/turn|speculative|speed|model_id|turbo|flash/i.test(e.message) && !/tool/i.test(e.message)) {
    console.warn('  Some voice/turn settings were rejected, retrying with safe defaults…\n  ', e.message.slice(0, 200));
    delete body.conversation_config.turn;
    body.conversation_config.tts = { voice_id: C.nurseVoiceId, model_id: 'eleven_flash_v2' };
    if (update) { await call('PATCH', `/v1/convai/agents/${C.agentId}`, body); agentId = C.agentId; }
    else agentId = (await call('POST', '/v1/convai/agents/create', body)).agent_id;
  } else if (!/tool/i.test(e.message)) { console.error('\n  ElevenLabs rejected the agent:\n  ' + e.message + '\n'); process.exit(1); }
  else {
  console.warn('  Inline tools rejected, creating tools separately…\n  ', e.message.slice(0, 200));
  const ids = [];
  for (const t of TOOLS) ids.push((await call('POST', '/v1/convai/tools', { tool_config: t })).id);
  const b2 = structuredClone(body);
  delete b2.conversation_config.agent.prompt.tools;
  b2.conversation_config.agent.prompt.tool_ids = ids;
  if (update) { await call('PATCH', `/v1/convai/agents/${C.agentId}`, b2); agentId = C.agentId; }
  else agentId = (await call('POST', '/v1/convai/agents/create', b2)).agent_id;
  }
}

const envPath = path.resolve(process.cwd(), '.env');
let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
env = /^ELEVENLABS_AGENT_ID=.*$/m.test(env) ? env.replace(/^ELEVENLABS_AGENT_ID=.*$/m, `ELEVENLABS_AGENT_ID=${agentId}`) : env + `\nELEVENLABS_AGENT_ID=${agentId}\n`;
fs.writeFileSync(envPath, env);

console.log(`\n  ✓ Agent ${update ? 'updated' : 'created'}: ${agentId}`);
console.log(`    Dashboard: https://elevenlabs.io/app/agents/agents/${agentId}`);
console.log('    Saved to .env. Restart `npm start` and open /patient.\n');
console.log('  Tip: in the agent dashboard you can change the voice, LLM, or add more languages.\n');
