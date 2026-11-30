# Nura Health: your appointment starts before you arrive

**Pitch:** Before a GP appointment, the patient talks to **Ava**, an AI nurse, by voice and in their own language. Ava takes a proper clinical history, and her notes fill in live. If the problem is visible, she opens the camera. The doctor's console gets a clean brief, **web-grounded triage** (priority probabilities plus NHS/NICE sources) and the photos, before the patient walks in. If needed, the doctor types two sentences and the patient gets a **video message from their doctor**, in the doctor's own voice.

| Sponsor | What it does in Nura Health |
|---|---|
| **ElevenLabs** | Conversational agent (Ava) with 4 client tools that drive the UI live; TTS of the doctor's reply; instant voice clone for the doctor's "AI twin" |
| **Parallel** | **Decisions API** for triage (urgency choice with probabilities, red-flag probability, specialty, citations); **Search API** for NHS/NICE guidance; **Extract API** pulls the key passages from those pages; **Responses API** writes a structured GP research brief (likely causes, red flags, questions, plan, safety-netting) and a whole-history patient review; **Task API** runs deeper cited research with per-field sources and confidence; **Places API** for the right kind of care near the patient (pharmacy → A&E) |
| **VEED** | **Fabric 1.0** turns doctor photo + ElevenLabs audio into a talking video; **Dubbing** translates it into the patient's language with lip-sync |

---

## 1. Run it (works with zero keys)

Needs Node 18+ and nothing else (no `npm install`).

```bash
cp .env.example .env
npm start
```

Open **http://localhost:3000/doctor** and **http://localhost:3000/patient** side by side. With no keys the patient side runs a scripted demo (rash case, real camera), triage uses demo data, and replies fall back to a spoken message. Everything is clearly labelled "demo".

## 2. Plug in the real APIs (~10 minutes)

1. **VEED:** sign up at api.veed.io → Billing → *Redeem a code* → `DEENVOICE26` ($40, video + voice track) or `DEENBUILD26` ($10). Then API keys → create (starts `vp_`). Set `VEED_API_KEY`.
2. **ElevenLabs:** claim the free Creator month in their Discord (#coupon-codes). Copy your API key into `ELEVENLABS_API_KEY`, then run:
   ```bash
   npm run setup-agent     # creates Ava with her prompt + tools, writes ELEVENLABS_AGENT_ID to .env
   ```
3. **Parallel:** create a key at platform.parallel.ai (same email as Luma for the free credits). Set `PARALLEL_API_KEY`.
4. **Public URL (needed by VEED, and for phone + camera):**
   ```bash
   npx cloudflared tunnel --url http://localhost:3000
   ```
   Paste the `https://….trycloudflare.com` URL into `PUBLIC_BASE_URL`. If you skip this, the server uploads the audio and photo to litterbox.catbox.moe (temporary, 1h) so VEED can fetch them.
5. Restart and verify:
   ```bash
   npm start
   npm run check          # or click the status pills in the doctor console
   ```
6. In the doctor console, click your name (top right) → **Set up AI twin**: take a selfie and read the 30-second script. Replies then use *your* face and voice.
7. *(Optional)* Put a front-facing portrait at `public/img/nurse.jpg` and run `npm run make-intro`. Ava then greets English-speaking patients with a VEED-rendered video before the live voice starts.

## 3. The 2-minute demo

1. **Set the scene (10s).** Doctor console on the projector, patient app on a phone (open the tunnel URL plus `/patient`). "Getting seen means an 8am phone queue, and online forms never capture what's actually wrong. Patients want to *talk*."
2. **Patient talks (60s).** Check in and tap *Start*. Describe a rash in your own words. Point at the screen: **the case file fills in as you speak** (that's ElevenLabs client tools). Ava asks to see it and **the camera opens**. Snap the photo. The doctor console shows it **live**, with a toast and chime.
3. **Triage (15s).** When Ava submits, the case jumps the queue with **Parallel's urgency probabilities, red-flag score and NHS/NICE citations**, plus nearby care from the Places API.
4. **The moment (30s).** Click *Skin reaction* (or type) → **Send video reply**. Within about a minute the phone chimes and the patient watches **their doctor speaking to them**. For a non-English patient, tick *Deliver in …* and VEED dubs it.
5. **Close.** "Voice in, video out. The doctor spent 20 seconds."

Safety net: if the wifi dies, add `?demo=1` to the patient URL for the scripted run. `npm run reset` clears cases between rehearsals.

## Updating (Windows)

- `npm run update`: applies the newest `firstlook*.zip` in your Downloads folder over this project. It never touches `.env` (your keys), `data\` (patients) or `public\media`.
- `npm run push`: commits and pushes to GitHub. `.env`, `data/` and media are excluded by `.gitignore`.
- If the code comes from GitHub instead: `git pull`, then restart.

## How it works

```
patient.html ──voice──▶ ElevenLabs agent "Ava"
   │  client tools: update_case_file · request_visual_evidence · flag_emergency · submit_case
   │  PATCH /api/cases/:id (live)          POST /api/cases/:id/media (photo/video)
   ▼
server.js (Node, zero deps, SSE) ──▶ Parallel  Decisions /v1/decisions · Search /v1/search · Places /v1/places/search
   ▲            │
   │            └──reply──▶ ElevenLabs TTS ─▶ public URL ─▶ VEED Fabric 1.0 ─▶ (VEED Dubbing) ─▶ /media/*.mp4
doctor.html ◀──SSE (live queue, toasts, progress)
```

- `lib/agent-config.js` has Ava's prompt and tool schemas. Edit them, then run `npm run setup-agent -- --update`.
- Cases persist to `data/cases.json`. Media goes in `public/media/`.
- Three sample cases are seeded so the queue isn't empty. Turn this off with `SEED_CASES=0`.

## Troubleshooting

- **Mic or camera blocked:** browsers only allow them on `localhost` or `https` (use the tunnel URL on a phone).
- **VEED error `transload_failed`:** VEED couldn't download your audio or photo. Set `PUBLIC_BASE_URL` to a working tunnel.
- **Ava talks but the case file doesn't fill:** tool names must match exactly. Re-run `npm run setup-agent -- --update`, or check the agent's Tools tab in ElevenLabs.
- **Agent won't start with a language:** overrides must be enabled (the setup script does this). The app retries without them automatically.
- **Video cost:** about $0.08/s at 480p (≈ $1 for a 12-second reply). Dubbing adds about $0.11/s. Keep replies to 2–4 sentences.

*Hackathon prototype, not a medical device. Triage is decision support for a clinician, not a diagnosis.*
