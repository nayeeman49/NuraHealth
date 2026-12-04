# Nura Health database (Supabase)

Last updated: 30 Nov 2026

## Where it lives

| Item | Value |
|---|---|
| Supabase organisation | Salah-Finder Team (Free plan) |
| Project | `gp-screening-ai` |
| Project ref | `zivtbtehilihselthzfx` |
| Region | `eu-west-2` (London) |
| API URL | `https://zivtbtehilihselthzfx.supabase.co` |
| Dashboard | https://supabase.com/dashboard/project/zivtbtehilihselthzfx |
| Postgres | 17 |
| Schema file | [`docs/supabase-schema.sql`](supabase-schema.sql) (v1, applied 30 Nov 2026) |
| Photo/video bucket | `firstlook-media` (private, 50 MB per file) |

The hackathon v0 tables (`patients`, `submissions`, `submission_media`, `appointments`, `gp_responses`) and their open "demo" policies were dropped when v1 was applied. The empty, unused `submissions-media` bucket can be deleted from the dashboard.

## Tables

| Table | One row per | Key columns (copied out for querying) | Full app object |
|---|---|---|---|
| `patients` | person (id = app patient key, e.g. `sarah-ahmed-29`) | full_name, age, sex, dob, nhs_number, phone, email, language, location | `data` (admin record: appointments, research, notes) |
| `cases` | check-in with Steve (id = `FL-1234`) | patient_id → patients, status, demo, urgency, red_flag_probability, specialty, chief_complaint, assigned_to | `data` (intake, transcript, triage, evidence, events, replies…) |
| `appointments` | booked appointment | patient_id → patients, case_id, starts_at, mode, duration_min, reason, notes, status, booked_by | `data` |
| `media` | photo/video a patient sent | case_id → cases, kind, body_part, note, local_url, storage_path | file in `firstlook-media` |
| `messages` | doctor reply (text/audio/video) | case_id → cases, kind, status, language, body, audio_url, video_url | `data` |
| `staff` | practice team member | name, role, team, active | `data` |
| `settings` | key/value | `doctor` (profile), `staff_order` | `value` |

All tables have `created_at`/`updated_at` (auto-updated by trigger). Deleting a case deletes its media and message rows.

## Security model

- Row Level Security is **on** for every table with **no policies**, and `anon`/`authenticated` have no grants. The publishable key cannot read or write anything.
- Only the Nura Health server, using the **secret key** (`sb_secret_…`, bypasses RLS), can access patient data.
- The bucket is private. Files can only be fetched with the secret key or a signed URL.
- The Supabase security advisor reports "RLS enabled, no policy" (INFO) for all seven tables. That's intended.

## How the app uses it

- `lib/supabase.js`: zero-dependency client (PostgREST + Storage over `fetch`) and the mapping from app objects to rows.
- `lib/store.js`: the app keeps working on the in-memory `db` object. Each `save()`:
  1. writes `./data/*.json` (local backup, as before), then
  2. upserts only the rows that changed to Supabase, deletes removed cases, and uploads any new files in `public/media` to the bucket.
- On startup, data is loaded **from Supabase**. If the database is empty, the current `./data` is imported automatically on first run.
- If Supabase is unreachable at startup, the app runs on `./data` only for that session and does **not** sync, so a stale local copy never overwrites the cloud.
- With no keys set, the app behaves exactly as before (JSON files only).

## Configuration (`.env`)

```
SUPABASE_URL=https://zivtbtehilihselthzfx.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...   # Project Settings → API Keys → Secret keys
```

`SUPABASE_SERVICE_ROLE_KEY` (legacy JWT key) also works in place of `SUPABASE_SECRET_KEY`. Never commit the key or put it in browser code. `.env` is git-ignored.

## Free-plan limits to watch

- 500 MB database, 1 GB file storage, 5 GB egress per month.
- Projects pause after about a week with little activity. Restore from the dashboard, or upgrade to Pro ($25/month) for no pausing and daily backups.

## Before storing real patient data

This setup is for development and demos with test patients. Real patient data (special category health data under UK GDPR) also needs:

- ICO registration
- a DPIA
- Supabase's DPA
- the Pro plan with backups
- audit logging
- for NHS customers: DSPT, DTAC and a DCB0129 clinical safety case

## Next steps

- Serve patient photos from the private bucket via short-lived signed URLs instead of `public/media`.
- Use the NHS number as the patient key instead of name + age.
- Email appointment confirmations via Resend from the Book appointment action.
