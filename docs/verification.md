# Verification

Results of the definition-of-done checks in [SPEC.md section 13](../SPEC.md#13-definition-of-done). Each row says how the check was run and what came out. Checks that need the OpenRouter key or the deployed app are marked **pending** until they can be run, and are filled in then.

Last run: **29 Dec 2026**

## Summary

| # | Check | Result |
|---|---|---|
| 1 | The user submits a charge sheet in the agreed format | ✅ Passed |
| 2 | 4 advocates and 3 judges run separately; no judge sees another judge's ruling | ✅ Passed |
| 3 | Each output follows the required format | ✅ Passed |
| 4 | The 3 verdicts are shown side by side, never combined | ✅ Passed (real run, 23 Dec 2026) |
| 5 | A failed run is shown as a failure, never as a verdict | ✅ Passed (unit tests, and a real failed run on 29 Dec 2026) |
| 6 | The app is deployed, the repository is public with its audit trail | ✅ Passed: public repo, live on Vercel |
| 7 | A visitor cannot start a run or see any run | ✅ Passed |
| 8 | User A cannot see user B's runs | ✅ Code and database rules passed · ⏳ two-account test pending |
| 9 | The rate limit works | ✅ Code reviewed · ⏳ live test pending (needs the key) |
| 10 | No secret is in the repository or the browser | ✅ Passed |
| 11 | Both versions work: one model for all 7, or 7 different models | ✅ Passed: unit tests, version 1 completed live, version 2 completed live |

## Details

### 1 · Charge sheet in the agreed format

- **How:** `npm test` (`tests/validate.test.ts`, `tests/tribunal.test.ts`).
- **Result:** passed. A complete sheet is accepted; each broken field is reported by name; a missing sheet is rejected; `prompts/charge-sheet.md` parses into all 8 fields. The same Zod schema (`src/shared/validate.ts`) runs in the form and again on the server (`POST /api/runs` answers `400`).

### 2 · Separate calls and judge isolation

- **How:** `npm test` (`tests/tribunal.test.ts`).
- **Result:** passed.
  - "calls each of the 7 agents exactly once and completes"
  - "starts judges only after all advocates finished"
  - "gives each advocate only its profile, the charge sheet and the advocate format"
  - "never shows a judge another judge's output": each judge prompt is checked for every other judge's profile and answer text
- `buildJudgeMessages` in `src/backend/tribunal/promptText.ts` has no parameter that could carry another judge's output.

### 3 · Output format

- **How:** `npm test` (`tests/validate.test.ts`).
- **Result:** passed. Valid advocate and judge answers are accepted. These all fail with a reason:
  - not exactly 3 points
  - a closing over 120 words (the message gives the word count)
  - an empty field
  - invalid JSON
  - text around the JSON
  - fewer than 2 reasons
  - verdicts `justified`, `Not justified`, `JUSTIFIED, mostly`, `PARTLY JUSTIFIED` and an empty verdict
- One surrounding code fence is removed before parsing.

### 4 · Verdicts side by side, never combined

- **How:** searched `src/` for `majority`, `average`, `combined`, `overall verdict` and `tally`, and read the run page code (`src/frontend/views/RunView.tsx`) and the run list (`GET /api/runs`).
- **Result:** no code computes, stores or shows a combined verdict. The only matches are the fixed line "These verdicts are separate. They are not combined. The judgment is yours." The run page shows judges A, B and C in 3 columns. `GET /api/runs` lists each judge's verdict on its own.
- **Real run (23 Dec 2026):** run `c46e46a9` on `nvidia/nemotron-3-ultra-550b-a55b:free` completed in 74 seconds. All 4 advocates returned 3 points and a closing under 120 words (37 to 83 words). The judges ruled separately: Judge A **NOT JUSTIFIED** (3 reasons), Judge B **JUSTIFIED** (3 reasons), Judge C **NOT JUSTIFIED** (4 reasons). The run page showed them in 3 columns with no combined result.

### 5 · Failures look like failures

- **How:** `npm test` (`tests/tribunal.test.ts`).
- **Result:** passed.
  - An advocate with a bad answer is `failed`, all 3 judges are `skipped` with "Not run: an advocate failed (name).", and the run is `failed`.
  - A badly formatted answer is `failed` with its reason.
  - All 3 judges failing makes the run `failed`.
  - A database error mid-run ends the run as `failed`.
- On the run page, failed cards are red and show the reason, never a verdict word; skipped cards are grey "Not run".
- **Real failed run (29 Dec 2026):** run `7c3087e7` (version 1) was started on the live app. The free endpoint of `nvidia/nemotron-3-ultra-550b-a55b:free` had been removed by its provider, so OpenRouter answered `404` to every call. Result in the database and on the run page: all 4 advocates `failed` with "the AI service returned an error (404)", the provider's raw error stored for debugging, all 3 judges `skipped` with "Not run: an advocate failed (Jon Snow, Tyrion Lannister, Daenerys Targaryen, Grey Worm).", and the run `failed` with "Advocate failed: … No verdicts were produced." No verdict or placeholder was shown. The model was then replaced (decision D22).

### 6 · Deployed, public repository with audit trail

- **Result:** passed (22 Dec 2026).
  - The repository is public: <https://github.com/namegitser/agentic-ai-got-project>.
  - The audit trail is the specification ([SPEC.md](../SPEC.md)), the context file ([CLAUDE.md](../CLAUDE.md)), the commit history, the decisions log ([decisions.md](decisions.md)) and this file.
  - The app is live on Vercel: <https://agentic-ai-got-project.vercel.app>. Checked with `curl`: `/login` answers `200`; `/` and `/runs` redirect a visitor to `/login`; `POST /api/runs`, `GET /api/runs`, `GET /api/runs/<uuid>` and `GET /api/status` all answer `401` without a session.
  - The live browser bundle (the login page and its 9 JavaScript files) contains neither the service role key value nor the names `SUPABASE_SERVICE_ROLE_KEY` and `OPENROUTER_API_KEY`.

### 7 · Visitors are blocked

- **How:** with the dev server running and no session, `curl` to each route.
- **Result:** passed.

| Request | Answer |
|---|---|
| `POST /api/runs` | `401` |
| `GET /api/runs` | `401` |
| `GET /api/runs/<uuid>` | `401` |
| `GET /api/status` | `401` |
| `GET /` | `307` redirect to `/login` |

### 8 · One user cannot see another user's runs

- **How:** read the code, and checked the database directly with the public key and the server key.
- **Result:**
  - Every run query filters by the session's `user_id`.
  - `GET /api/runs/:id` answers `404` when the run is not the user's.
  - Row Level Security is on for `runs` and `outputs`. With the public key, nothing can be read or written. The server key can read and write (a test row was added and removed).
- **Pending:** the two-account test (user B asks for user A's run and gets `404`).

### 9 · Rate limit

- **How:** read `src/backend/auth/rateLimit.ts` and `POST /api/runs`.
- **Result:**
  - Over `RUNS_PER_HOUR` runs (default 5) in 60 minutes answers `429` "You've reached N runs this hour. Try again later."
  - A second run while one is `running` answers `409` "A run is already in progress."
  - A run stuck in `running` for over 10 minutes no longer blocks.
- **Pending:** the live test. Without the key, `POST /api/runs` stops earlier with `503`, so this can only be run once the key is set.

### 10 · No secrets in the repository or the browser

- **How:** a script read the secret values from `.env` without printing them. It searched for them in every tracked file, the whole git history and the built browser files (`.next/static`). It also searched the browser files for the secret names.
- **Result:** passed.
  - The service role key value is in no tracked file, nowhere in the history, and not in the browser bundle.
  - Neither secret name appears in the browser bundle.
  - `.env` was never committed.
- The OpenRouter key was not set yet. Run the same check again after it is added.

### 11 · Two versions

- **How:** `npm test` (`tests/models.test.ts`, `tests/tribunal.test.ts`), and the database after migration `002_versions.sql`.
- **Result:** passed.
  - Version 1 sends all 7 calls to `OPENROUTER_MODEL`; version 2 sends each agent to its own model, with the same prompts, protocol and statuses.
  - Version 2 is not ready if any of its 7 models is missing or two are the same, and never falls back to the version 1 model.
  - Without the API key neither version is ready.
  - After the migration, the older run `c46e46a9` reads as version 1 with its model on all 7 outputs.
- **Real runs so far (29 Dec 2026, live app):**
  - `b92fb40c`, version 1 on `nvidia/nemotron-3.5-super-vl:free`: failed. Two advocates gave empty answers and one answered outside the JSON format; the judges were not run. Each card showed its reason.
  - `2156a200`, version 2 on seven paid models: the run stored the right model on each of the 7 outputs. Jon Snow (Claude) and Daenerys (Grok) answered validly; Tyrion (Gemini) and Grey Worm (Mistral Large) failed with an empty answer, because both spent the whole 2500-token limit thinking (`finish_reason: length`). The judges were not run. Fixed in decision D23 (8000 tokens, short thinking, a clear "ran out of room" reason, Grey Worm moved to DeepSeek) and covered by `tests/openrouter.test.ts`.
  - `c864903b`, version 1 on `anthropic/claude-sonnet-5.6`: **completed** in 41 seconds, all 7 valid. The 4 advocates gave 3 points each and closings of 90 to 100 words. The judges ruled separately: Judge A **NOT JUSTIFIED** (8 reasons), Judge B **JUSTIFIED** (6 reasons), Judge C **JUSTIFIED** (8 reasons).
  - `ff9f07c5`, version 2 after D23: Jon Snow (Claude), Tyrion (Gemini) and Grey Worm (DeepSeek) answered validly, so the token fix worked. Daenerys (Grok) failed with "not valid JSON": its answer left the `points` list unclosed. The judges were not run. Fixed in decision D24 (JSON mode for every call); with it, Grok answered the real Daenerys prompt with valid JSON 3 times out of 3.
  - `08be2f53`, version 2 after D24: **completed** in 67 seconds, all 7 valid, each played by its own model (Claude, Gemini, Grok, DeepSeek, GPT, Qwen, GLM). The 4 advocates gave 3 points each and closings of 103 to 110 words. The judges ruled separately: Judge A (GPT) **NOT JUSTIFIED** (9 reasons), Judge B (Qwen) **JUSTIFIED** (7 reasons), Judge C (GLM) **JUSTIFIED** (4 reasons). The verdicts match version 1, and no combined verdict was shown.

## Other checks run

- `npx tsc --noEmit`: no type errors
- `npm run lint`: no errors (includes the rule that the front end cannot import the back end)
- `npm run build`: passes; the API routes are dynamic and the pages are prerendered where possible
- Browser: the login page loads with no console errors
