# CLAUDE.md: context for coding agents

Read this before changing anything. The full rules are in [SPEC.md](SPEC.md). If this file and the spec disagree, the spec wins; then fix this file.

## What this project is

The Tribunal: a web app that takes a charge sheet (a moral decision to judge), runs 4 LLM advocates (2 defence, 2 prosecution) and then 3 LLM judges (Kant, Mill, Arendt lenses), and shows the 3 verdicts side by side. First case: TRB-JS-001, Jon Snow and Daenerys. Course project for Agentic Software Engineering at Plaksha University.

## Stack

- Next.js 16 (App Router) with TypeScript, strict mode. **This Next.js version has breaking changes from older versions.** Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` and heed its deprecation notices; APIs, conventions and file names may differ from what you expect. `cacheComponents` is on in `next.config.ts`.
- Tailwind CSS for styling
- API routes in `src/app/api/` run on the Node.js runtime by default. Do not add a `runtime`, `dynamic` or `revalidate` export: Cache Components does not support them
- Zod for validating input and LLM output
- Supabase: Postgres + Auth (email and password) + Row Level Security, via `@supabase/ssr`
- OpenRouter chat completions API, called with `fetch` from the server only
- Vitest for tests
- Hosted on Vercel; code on GitHub

## Folder map

```
SPEC.md, CLAUDE.md, README.md
docs/                  decisions.md (audit trail), architecture.md, verification.md
prompts/               charge-sheet.md, advocates/*.md, judges/*.md, formats/*.md
supabase/migrations/   SQL for tables and RLS (001_init, 002_versions)
src/README.md          how the folders map to front end / back end (deck slide 9)
src/app/               Next.js routing only, kept thin: pages / , /login , /runs , /runs/[id]
src/app/api/           POST+GET /api/runs, GET /api/runs/[id], GET /api/status
src/frontend/          BROWSER: components/ (Header, Emblems), forms/ (LoginForm,
                       ChargeSheetForm), views/ (RunView, RunList), supabaseBrowser.ts
src/backend/           SERVER ONLY: tribunal/ (orchestrator, promptText, promptFiles),
                       llm/ (openrouter, models), database/ (adminClient, serverClient, runStore),
                       auth/ (session, rateLimit)
src/shared/            used by both: types.ts, validate.ts (Zod), env.ts (public values)
src/proxy.ts           refreshes the Supabase session, redirects logged-out visitors to /login (Next.js 16 renamed middleware to proxy)
tests/                 Vitest tests
```

## Hard rules (never break these)

1. **Secrets stay on the server.** `OPENROUTER_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are read only in server code. Never prefix them with `NEXT_PUBLIC_`. Never log them. Never commit `.env`.
2. **The browser never calls OpenRouter.** All LLM calls go through `src/backend/llm/openrouter.ts` on the server.
3. **Agents never talk to each other.** Each of the 7 calls is a single, separate request. No multi-turn debate.
4. **Judge isolation.** A judge prompt contains only: its profile, the charge sheet, the 4 advocate outputs, the judge format. Never another judge's output.
5. **Never merge verdicts.** No code may compute, display, or store a combined, majority, or average verdict.
6. **A failure looks like a failure.** Invalid JSON, a broken format rule, a timeout, or an API error makes that agent `failed` with a reason. Never show a default, placeholder, or partly invented answer as a result. If an advocate fails, judges are `skipped`.
7. **Auth on every API route.** First line of work in each `/api/*` handler: verify the Supabase session. No session → `401` before any DB write or LLM call.
8. **Never trust the client for identity.** Take `user_id` from the verified session only.
9. **Another user's run is `404`.** Filter every run query by `user_id`. Keep RLS enabled; never add policies that let users write.
10. **Prompts come from files.** Agent profiles live in `prompts/` and come from the course asset pack. Do not invent profile content or case facts in code.
11. **Two versions, and only the models differ** (SPEC.md 5.1). Version 1 (`single`): one model for all 7 calls, from `OPENROUTER_MODEL`. Version 2 (`multi`): 7 different models, one per agent, from `OPENROUTER_MODEL_<AGENT>`; never fall back to the version 1 model. The model plan comes from `src/backend/llm/models.ts` only. Prompts, formats, validation and the run protocol stay shared; never fork them per version.
12. **No mock or fake answers in the app.** Missing AI configuration is a clear `503`, never a made-up result.

## Conventions

- Validate request bodies and LLM output with the Zod schemas in `src/shared/validate.ts`. One schema per shape; reuse them.
- Database writes go through the admin client (`src/backend/database/adminClient.ts`, service role). Reads for the signed-in user may use the server client.
- Use the agent keys from the spec everywhere: `jon_snow`, `tyrion`, `daenerys`, `grey_worm`, `judge_a`, `judge_b`, `judge_c`.
- UI text: sentence case, short, no exclamation marks. Error text says what happened and what to do.
- `src/frontend/` never imports `src/backend/` (lint enforces it); it talks to the server only through `/api`. Back end files start with `import "server-only"` unless they are pure and take their dependencies as parameters.
- Keep components small. No new dependencies without a line in `docs/decisions.md`.

## Running locally

```powershell
npm install
# fill in the values in .env yourself (names are listed in SPEC.md section 10.2)
npm run dev                    # http://localhost:3000
npm test
```

There is no mock mode. Never add fake or canned answers to app code. With `OPENROUTER_API_KEY` empty, the app runs (login, forms, history) but starting a run returns `503` "The AI service is not set up yet." Unit tests may use fixed sample answers as test data to check validation and failure handling; that data lives only in `tests/`.

Apply the database schema by running `supabase/migrations/*.sql` in the Supabase SQL editor, in order.

## Audit trail

- Small commits, one purpose each, with a message that says what and why.
- Every decision that changes scope, stack, or a rule gets a dated entry in `docs/decisions.md`.
- After checking a definition-of-done item, record the result in `docs/verification.md`.
