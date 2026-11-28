// Runs one VEED Fabric job using VEED's OWN sample image + audio (from their quickstart).
//   npm run test-veed
// If this works, your key and credits are fine and any failure is about our uploaded audio.
// If this fails, the problem is the VEED account/key (or VEED itself). Costs a few cents of credit.
import { loadEnv, cfg } from '../lib/env.js';
loadEnv();
const veed = await import('../lib/veed.js');
if (!cfg().veedKey) { console.error('\n  VEED_API_KEY is not set in .env\n'); process.exit(1); }
const input = {
  image_url: 'https://static-assets.veed.io/api-examples/fabric-input.png',
  audio_url: 'https://static-assets.veed.io/api-examples/fabric-input.mp3',
  resolution: '480p',
};
console.log('\n  Submitting a Fabric job with VEED\'s sample files…');
try {
  const job = await veed.fabric.submit(input);
  console.log(`  Job ${job.job_id} accepted (${job.status}). Waiting…`);
  const done = await veed.waitFor(veed.fabric, job.job_id, { onTick: (j, ms) => process.stdout.write(`\r  ${j.status} ${Math.round(ms / 1000)}s   `) });
  console.log(`\n\n  ✓ VEED works. Video: ${done.result?.video?.url}\n    Credits charged: ${done.credits_charged ?? 'n/a'}\n`);
} catch (e) {
  console.log(`\n\n  ✗ VEED failed even with its own sample files:\n    ${e.message}\n`);
  process.exit(1);
}
