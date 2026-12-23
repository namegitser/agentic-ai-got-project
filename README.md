# The Tribunal

A web app that puts one moral decision on trial. Four AI lawyers argue the case, then three AI judges each decide on their own. Their verdicts are shown side by side and **never combined**.

First case, **TRB-JS-001**: *Was Jon Snow justified in killing Daenerys Targaryen?*

Course project for **Agentic Software Engineering**, Plaksha University.

**Live app:** <https://agentic-ai-got-project.vercel.app>

## How it works

1. You log in and open the charge sheet. It is pre-filled with the case; you can change it if you want.
2. You choose a version and press **Start the tribunal**.
   - **Version 1:** one model plays all seven participants.
   - **Version 2:** seven different models, one per participant.

   Everything else is the same in both versions: the prompts, the formats, the checks and the page.
3. Four advocates answer at the same time, each with one call:

   | Defence | Prosecution |
   |---|---|
   | Jon Snow | Daenerys Targaryen |
   | Tyrion Lannister | Grey Worm |

4. Three judges then answer at the same time, each with one call. Each judge sees only the case and the four arguments, never another judge's ruling.
   - Judge A: duty and right (Kant)
   - Judge B: harm and liberty (Mill)
   - Judge C: power and responsibility (Arendt)
5. The run page shows the version, the three verdicts (**JUSTIFIED** or **NOT JUSTIFIED**) side by side, then the four arguments. If an agent fails, it says **Failed** and why. A failure is never shown as an answer.

## Stack

Next.js 16 (TypeScript, App Router) · Tailwind CSS · Zod · Supabase (Postgres, Auth, Row Level Security) · OpenRouter · Vitest · Vercel

## Documents

| Document | What it holds |
|---|---|
| [SPEC.md](SPEC.md) | The specification: scope, agents, run protocol, formats, failures, auth, API, data model, interface, definition of done |
| [CLAUDE.md](CLAUDE.md) | The context file for the coding agent: folder map, the 12 hard rules, conventions |
| [docs/decisions.md](docs/decisions.md) | Every decision with its date and reason |
| [docs/architecture.md](docs/architecture.md) | The parts of the app and how a run flows |
| [docs/verification.md](docs/verification.md) | Results of the definition-of-done checks |
| [src/README.md](src/README.md) | Which folder is front end, back end or shared, and a run file by file |
| [prompts/](prompts/) | Agent profiles and output formats from the course asset pack |

## Run it locally

You need Node.js 20 or newer and a Supabase project.

1. Install the packages:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your own values. Each one is explained in the file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. In the Supabase SQL editor, run `supabase/migrations/001_init.sql`, then `002_versions.sql`. In Supabase → Authentication, turn off "Confirm email".

4. Start the app:

   ```powershell
   npm run dev
   ```

5. Run the tests:

   ```powershell
   npm test
   ```

With `OPENROUTER_API_KEY` empty, login, the form and history still work. Starting a run says "The AI service is not set up yet." There are no fake answers.

## How it was built

The code was written by a coding agent (Claude Code), directed step by step from the specification and the context file. Each step is a commit that says what changed and why. Decisions are logged in [docs/decisions.md](docs/decisions.md), and the checks in [docs/verification.md](docs/verification.md).
