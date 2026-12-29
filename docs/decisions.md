# Decisions log

Each entry records what was decided, why, and when. Newest last.

---

### D1 · 20 Dec 2026 · Build the project in one day

**Decision:** Build, test locally, and deploy the whole app on 20 December, ahead of the course checkpoint (22 Dec) and final deadline (24 Dec).
**Why:** Leaves buffer time for fixes before the deadlines.

### D2 · 20 Dec 2026 · Stack: Next.js + Supabase + Vercel + OpenRouter

**Decision:** Next.js (TypeScript) for both front end and back end (API routes on Node.js), Tailwind for styling, Zod for validation, Supabase for Postgres and Auth, Vercel for hosting, OpenRouter for LLM calls.
**Why:** One language and one project for front end and back end; Supabase gives database and login in one service; Vercel deploys Next.js from GitHub with no setup; OpenRouter was named in the course.
**Rejected:** Spring Boot or Express as a separate back end (two projects, more setup, harder free hosting). Cloudflare hosting (needs an adapter, and reading prompt files from disk is harder there).

### D3 · 20 Dec 2026 · Authentication and authorization are required

**Decision:** Users must log in (Supabase Auth, email and password). Each user sees only their own runs, enforced in API routes and by Row Level Security. Rate limit of 5 runs per user per hour, one running run at a time.
**Why:** Required for the project. The rate limit also protects the OpenRouter budget, since one run costs 7 LLM calls.
**Rejected for v1:** Google login (needs extra OAuth setup), admin role.

### D4 · 20 Dec 2026 · Course materials are not published

**Decision:** The professor's slide deck and asset pack are kept locally and listed in `.gitignore`. They are not part of the repository or its history. Agent profiles needed by the app are kept as text in `prompts/`.
**Why:** Course materials are not ours to publish in a public repository.

### D5 · 20 Dec 2026 · One-shot agents, no retries

**Decision:** Each of the 7 agents is called exactly once per run. No automatic retry. Each call times out after 90 seconds.
**Why:** Matches the course protocol (each agent alone, one output). Keeps the audit simple: every stored output is the one answer the agent gave. A user who wants another try starts a new run.

### D6 · 20 Dec 2026 · Agents answer in JSON, validated with Zod

**Decision:** Each agent is told to answer with one JSON object in the required format. The server parses and validates it; anything invalid is a failure with a stated reason.
**Why:** The required formats (position, 3 points, closing ≤ 120 words; verdict, principle, ≥ 2 reasons) become checkable in code, which makes "a failure looks like a failure" enforceable.

### D7 · 20 Dec 2026 · If an advocate fails, judges do not run

**Decision:** Judges run only when all 4 advocates succeeded. Otherwise the run is `failed` and judges are marked `skipped`.
**Why:** The protocol gives every judge all four arguments. A judge ruling on three arguments would be a different, unfair trial.

### D8 · 20 Dec 2026 · Background run with polling

**Decision:** `POST /api/runs` answers at once with a run id and continues the run with Next.js `after()`. The run page polls `GET /api/runs/:id` every 2 seconds.
**Why:** A run takes about 30–90 seconds. Polling lets the page show live progress for each agent instead of a blank wait.

### D9 · 20 Dec 2026 · No mock mode; missing key is a clear error

**Decision:** The app has no mock or fake answers. While `OPENROUTER_API_KEY` is empty, everything else works (login, charge sheet, history), and starting a run returns `503` "The AI service is not set up yet." without creating a run. The key will be added when it arrives.
**Why:** The app must only ever show real model answers. A missing key is a failure and must look like one.
**Testing:** Validation and failure handling are checked by unit tests with sample answers kept in `tests/`. The full flow is tested end to end once the key is set.
**Replaces:** An earlier draft with a `MOCK_AI` switch, dropped the same day.

### D10 · 20 Dec 2026 · Email confirmation turned off

**Decision:** In Supabase (Authentication → Sign In / Providers), "Confirm email" is off. A new user is signed in right after sign-up.
**Why:** The free plan's built-in email sender allows only a few emails per hour, which would block testing sign-up with several accounts.
**Revisit:** Turn it back on, with a custom email sender, if the app is used beyond the course.

### D11 · 20 Dec 2026 · Tolerate one code fence and extra keys in model answers

**Decision:** Before parsing, one surrounding ```json code fence is removed. Extra keys in an answer are ignored and dropped. Any other text around the JSON, a missing key, or a broken rule is still a failure.
**Why:** Many models wrap JSON in a code fence or add a harmless field even when told not to. Failing on that would hide good answers without making the result more honest. The verdict words, point count, word limit and required keys stay strict.

### D12 · 20 Dec 2026 · Courtroom look, original emblems

**Decision:** A dark "court record" design: iron black, parchment text, steel blue for the defence, blood red for the prosecution, dull gold for the bench. Cinzel for headings and EB Garamond for text, loaded with `next/font` (no new npm dependency). Emblems (scales, sword, broken crown, wax seals) are simple SVGs drawn for this project.
**Why:** The user asked for a look that feels made by a person and fits the story. No show artwork, logos or house sigils are used, to stay clear of copyright.

### D13 · 20 Dec 2026 · `GET /api/status` and stale runs

**Decision:** Added `GET /api/status` (signed-in only) so the home page can say "The AI service is not set up yet" before the user presses start. A run still `running` 10 minutes after it began is ended as `failed` when it is next read, and does not block new runs.
**Why:** `after()` work can be cut off if the server stops. Without this, a run could look like it is working forever and block the user.

### D14 · 20 Dec 2026 · Charge sheet is entered as text, no file upload

**Decision:** The user submits the charge sheet through the text boxes on the home page, pre-filled with the official sheet from the asset pack. Editing is optional. There is no file upload.
**Why:** The definition of done asks that "the user submits a charge sheet in the agreed format" and does not say how. Fixed text boxes keep the format agreed (the same 8 sections, checked field by field) and avoid file-type and layout errors.

### D15 · 20 Dec 2026 · Folders split into front end, back end and shared

**Decision:** Code is grouped by part of the app, matching the course deck's "web application in one picture" (slide 9): `src/frontend/` (browser), `src/backend/` (server only: tribunal, llm, database, auth), `src/shared/` (types and validation used by both). `src/app/` keeps only Next.js routing and stays thin. Each folder has a README. A lint rule stops the front end from importing the back end.
**Why:** Asked for by the user so that anyone opening the repository can see at once which code runs where. Next.js keeps front and back end in one project, so the split is made by folders rather than by two separate apps.
**Replaces:** The default `src/lib`, `src/components`, `src/types` layout from the first build.

### D16 · 21 Dec 2026 · Coding agent: Claude Code

**Decision:** The project is built with Claude Code as the coding agent, with the course instructor's permission. The context file is `CLAUDE.md`.
**Why:** The course rules name OpenCode as the coding agent. A rebuild with OpenCode was tried and stopped because its free models reached their usage limit, and the instructor allowed Claude Code instead.

### D17 · 21 Dec 2026 · One context file: CLAUDE.md

**Decision:** `AGENTS.md` is removed. `CLAUDE.md` is the only context file. `next.config.ts` sets `agentRules: false` and `experimental.agentUpgrade: false`, so `next dev` no longer writes its own `AGENTS.md`. The one useful note from that file (this Next.js version has breaking changes; read `node_modules/next/dist/docs/`) is already in `CLAUDE.md`.
**Why:** Claude Code reads `CLAUDE.md`. A second file that only pointed to the first one made it less clear which file is the context file.

### D18 · 22 Dec 2026 · An unexpected error fails every unfinished agent

**Decision:** Each stage of the run waits for all of its agents to settle before it reacts to an error. If an unexpected error (for example a database write) ends the run, every agent that had not finished is saved as `failed` with "the run stopped unexpectedly before it finished", and only then is the run marked `failed`. `POST /api/runs` answers a clear `500` "Could not start the run. Try again." if the database or the prompt files fail before the run is created. `.env.example` lists every variable from SPEC.md section 10.2.
**Why:** Before, one failed write made the run `failed` while the other agents kept running and could still save answers afterwards, and agents that never finished kept showing "Working…". A failure must look like a failure (CLAUDE.md rule 6). Covered by the test "leaves no agent unfinished and writes nothing after an unexpected error ends the run".

### D19 · 22 Dec 2026 · Throne of blades, embers and gilded headings

**Decision:** The login and home pages show a throne made of a fan of swords, drawn as an original SVG in `src/frontend/components/Emblems.tsx`, lit by firelight with rising embers (CSS only, still under reduced motion). Headings are gilded, the start button looks like red wax, and the page has a firelit vignette. No new dependency and no image files.
**Why:** Asked for by the user, for a stronger Game of Thrones feel. In line with D12, the throne is an original drawing, not a photo or copy of the show's prop, to stay clear of copyright.

### D20 · 23 Dec 2026 · Free OpenRouter model: NVIDIA Nemotron 3 Ultra

**Decision:** `OPENROUTER_MODEL` is `nvidia/nemotron-3-ultra-550b-a55b:free`, used for all 7 calls.
**Why:** The project runs without paid credit. Of the free models tried with one small request each, `z-ai/glm-5.3:free` and `google/gemma-4-31b-it:free` were rate-limited upstream (429), and the NVIDIA model answered at once with valid JSON. A full run then completed with all 7 agents valid in 74 seconds.
**Trade-off:** Free models allow about 50 requests a day without credit, so about 7 runs a day, and can be busy at times. A busy or slow model shows as a failed agent, never as an answer.

### D21 · 24 Dec 2026 · Two versions: one model for all seven, or seven different models

**Decision:** The Tribunal has two versions, chosen per run on the home page (SPEC.md section 5.1). **Version 1** (`single`): one model plays all 4 advocates and 3 judges, from `OPENROUTER_MODEL`, as before. **Version 2** (`multi`): each of the 7 participants is played by a different model, from `OPENROUTER_MODEL_JON_SNOW` … `OPENROUTER_MODEL_JUDGE_C`. Version 2 is ready only when all 7 are set and all different, and it never falls back to the version 1 model. Everything else is shared by both versions: prompts, formats, validation, run protocol, failure handling, judge isolation, auth and interface. The model plan is one pure function, `planModels` in `src/backend/llm/models.ts`, and the orchestrator passes each agent's model to its call. Each run stores its `version`, and each output stores the `model` that played it (migration `002_versions.sql`; older runs become version 1). The run page shows the version, and in version 2 each card names its model.
**Why:** Asked for by the user, to compare one model arguing every side with seven different models. Keeping a single code path, where only the model per call differs, makes it a fair comparison and keeps every existing rule in force for both versions.
**Replaces:** CLAUDE.md rule 11 "Same model for all 7 calls" and SPEC.md section 5's single-model sentence.
**Version 2 models (free):** Jon Snow `particle-ai/particle-1:free`, Tyrion `nvidia/nemotron-3.5-lightning:free`, Daenerys `liquid/lfm-3-1.7b:free`, Grey Worm `recursive/flint-v1.1:free`, Judge A `nvidia/nemotron-3-ultra-550b-a55b:free`, Judge B `nvidia/nemotron-3.5-super-vl:free`, Judge C `z-ai/glm-5.3:free`. Chosen from the 14 free models OpenRouter listed on 24 Dec 2026, after one small JSON test request each; the models that answered best were given to the judges.
**Trade-off:** Free models vary a lot in size and reliability, and some are often rate-limited upstream (GLM returned 429 in the test). In version 2 a weak or busy model shows as that participant's failure, never as an answer, so version 2 fails more often than version 1. Any model id can be changed in the environment without code changes.

### D22 · 29 Dec 2026 · Replace the free NVIDIA Nemotron 3 Ultra model

**Decision:** Version 1 now uses `nvidia/nemotron-3.5-super-vl:free` for all 7 calls. In version 2, Judge A now uses `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`. The other six version 2 models are unchanged.
**Why:** On 29 Dec 2026 a version 1 run failed: the provider had removed the free endpoint of `nvidia/nemotron-3-ultra-550b-a55b:free` (OpenRouter answered `404` "Function … Not found", although the model is still listed). One small JSON test request to each listed free model showed that super-vl and nano-omni answer with valid JSON. Judge B already uses super-vl, and version 2 needs 7 different models, so Judge A takes nano-omni.
**Replaces:** D20 (the version 1 model) and Judge A's model in D21.
**Note:** The failed run was shown as a failure on every card, with the reason, and recorded as the real failed run for definition-of-done item 5.

### D23 · 29 Dec 2026 · Paid models from seven makers, and room for thinking

**Decision:** The project now uses an OpenRouter key from the course instructor (paid, with a $5 spending limit). Version 1 uses `anthropic/claude-sonnet-5.6` for all 7 calls. Version 2 uses seven models from seven makers: Jon Snow `anthropic/claude-sonnet-5.6`, Tyrion `google/gemini-helium`, Daenerys `x-ai/grok-4.7`, Grey Worm `deepseek/deepseek-v4.1-flash-1214`, Judge A `openai/gpt-6.3-astra`, Judge B `qwen/qwen4-max`, Judge C `z-ai/glm-5.4`. Every call, in both versions, now allows 8000 tokens instead of 2500 and asks for short thinking (`reasoning.effort: low`). A call that stops at the token limit fails with "the model ran out of room before finishing its answer (token limit reached)". The padding OpenRouter adds to slow replies is trimmed before the reply is read or stored.
**Why:** The first paid version 2 run (`2156a200`) failed at the advocate stage: Gemini (Tyrion) and Mistral Large (Grey Worm) both stopped with `finish_reason: length` and no answer, because they spent all 2500 tokens thinking. With the new settings, a test with the real Tyrion prompt made Gemini answer in 8 seconds with valid JSON. Mistral Large ignored the short-thinking setting, used 7400 thinking tokens in 65 seconds and still ran out of room, so it was replaced. DeepSeek, Llama 4 Maverick and Kimi were tested with the real Grey Worm prompt, and all answered validly; DeepSeek was chosen (9 seconds, the lowest cost, and a maker not used elsewhere in the line-up). The token settings are the same for every call, so the two versions still differ only in their models.
**Replaces:** The model choices in D20, D21 and D22, and the 2500-token limit.
**Trade-off:** Each trial now costs money (about $0.05–0.30 by estimate), so the $5 limit covers a few dozen trials. The free models still work if they are set in the environment again.

### D24 · 29 Dec 2026 · JSON mode for every call

**Decision:** Every call, in both versions, asks OpenRouter for JSON mode (`response_format: { type: "json_object" }`). The answer is still parsed and validated in full, and a broken answer still fails.
**Why:** Version 2 run `ff9f07c5` failed because Grok (Daenerys) sent JSON with an unclosed list. With JSON mode, the real Daenerys prompt gave valid JSON from Grok 3 times out of 3, and Claude, Gemini and DeepSeek still answered validly. The prompts already ask for one JSON object only, so this changes no instruction, and the setting is the same for every call, so the versions still differ only in their models.
