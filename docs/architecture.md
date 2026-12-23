# Architecture

How The Tribunal is put together. The rules behind it are in [SPEC.md](../SPEC.md); the folder-by-folder guide is in [src/README.md](../src/README.md).

## The parts

```
 Browser (React pages)
    │  HTTPS, Supabase session cookie
    ▼
 Next.js on Vercel ─────────────────────────────────────────────┐
    │  proxy.ts         logged out? → /login                    │
    │  /api/runs        start a run, list my runs               │
    │  /api/runs/[id]   one run and its 7 outputs               │
    │  /api/status      can a run start? (is the AI key set)    │
    │                                                           │
    ├──► Supabase Auth       who is this user?                  │
    ├──► Supabase Postgres   runs, outputs (Row Level Security) │
    └──► OpenRouter          7 chat-completion calls per run    │
 ───────────────────────────────────────────────────────────────┘
```

| Part | What it is | Code |
|---|---|---|
| Front end | Pages, forms and views shown in the browser | `src/frontend/`, `src/app/` (pages) |
| API | 4 routes; each checks the session first | `src/app/api/` |
| Back end | The tribunal run, the LLM call, database access, login checks, limits | `src/backend/` |
| Shared | Types and Zod validation used by both sides | `src/shared/` |
| Database | Supabase Postgres: `runs` and `outputs` tables | `supabase/migrations/001_init.sql` |
| Login | Supabase Auth, email and password | `src/proxy.ts`, `src/backend/auth/session.ts` |
| LLM provider | OpenRouter. Version 1: one model for all 7 calls. Version 2: 7 different models (`src/backend/llm/models.ts`) | `src/backend/llm/openrouter.ts` |
| Agent profiles | Text from the course asset pack | `prompts/` |
| Host | Vercel (Next.js, Node.js runtime) | `next.config.ts` |

## A run, step by step

```
POST /api/runs
  1. session?            no → 401
  2. AI key set?         no → 503 "The AI service is not set up yet."
  3. charge sheet valid? no → 400 with the first problem
  4. limits ok?          run in progress → 409 · over RUNS_PER_HOUR → 429
  5. insert run (running) + 7 outputs (pending)
  6. answer 201 { runId }  ← the browser moves to /runs/<id>
  7. after(): continue on the server
       Stage 1  jon_snow  tyrion  daenerys  grey_worm    (in parallel)
                   each: own profile + charge sheet + advocate format
       Gate     any advocate failed → judges skipped, run failed
       Stage 2  judge_a   judge_b   judge_c              (in parallel)
                   each: own profile + charge sheet + 4 advocate answers + judge format
       Status   completed (3 judges ok) · partial (1–2 ok) · failed (0 ok)

GET /api/runs/<id>  (polled every 2 s by the run page)
  session? → run of this user? (else 404) → stale after 10 min? mark failed → { run, outputs }
```

Each of the 7 calls is a single request with a 90-second timeout and no retries. Each answer is parsed as JSON and checked with the Zod schema. A broken answer is saved as `failed` with the reason and is never shown as a result.

## Isolation and the "never merge" rule

- Agents never see each other's messages, except the judges, who see the 4 advocate answers.
- A judge's prompt is built by a function that has no input for another judge's output. The judges run at the same time, so no judge output exists when another judge's prompt is made. This is tested in `tests/tribunal.test.ts`.
- No code computes, stores or shows a combined, majority or average verdict. The run page shows the 3 verdicts side by side with the line "These verdicts are separate. They are not combined. The judgment is yours."

## Security

| Concern | How it is handled |
|---|---|
| Secret keys | `OPENROUTER_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are read only in `src/backend/` (files marked `server-only`). Never sent to the browser or logged. |
| Logged-out visitors | `proxy.ts` sends them to `/login`; every API route answers `401` before doing anything. |
| Identity | `user_id` comes only from the verified Supabase session, never from the request. |
| Other users' runs | Queries filter by `user_id`, and another user's run is `404`. Row Level Security lets users read only their own rows; users have no write policies. |
| Cost and abuse | `RUNS_PER_HOUR` runs per user (default 5) and one running run at a time. |
| Front end / back end boundary | A lint rule stops `src/frontend/` from importing `src/backend/`. |

## Data model

```
runs     id · user_id · case_id · charge_sheet (json) · version · model · status · error · created_at · finished_at
outputs  id · run_id · agent · role · model · status · content (json, only when ok) · raw · error · started_at · finished_at
         one row per agent per run (7 rows)
```

Run status: `running` → `completed` / `partial` / `failed`. Output status: `pending` → `running` → `ok` / `failed` / `skipped`.

## Configuration

| Variable | Where it is used |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server (safe in the browser; RLS protects the data) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: writes runs and outputs |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Server only: the 7 calls of version 1; if either is empty, version 1 answers `503` |
| `OPENROUTER_MODEL_<AGENT>` (7) | Server only: version 2, one different model per participant; if any is missing or two are the same, version 2 answers `503` |
| `RUNS_PER_HOUR` | Server only: rate limit, default 5 |
