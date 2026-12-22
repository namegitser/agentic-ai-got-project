# src: the application code

The folders follow the parts of a web application (course deck, slide 9):

```
Browser ──► Front end ──► API ──► Back end ──► Database (Supabase)
                                      └──────► LLM provider (OpenRouter)
```

| Folder | Part | Runs where | What it holds |
|---|---|---|---|
| [`app/`](app/) | Pages and API addresses | Both | Next.js routing only. Each page shows a front end view; each API route checks the session and calls the back end. Kept thin. |
| [`frontend/`](frontend/) | Front end | Browser | Forms, views and components the user sees. |
| [`backend/`](backend/) | Back end | Server only | The tribunal run, the LLM call, the database, login checks and limits. |
| [`shared/`](shared/) | Both | Both | Types and validation rules used by both sides, so they never disagree. |
| `proxy.ts` | Back end | Server | Sends logged-out visitors to `/login` (Next.js 16 name for middleware). |

## Boundaries

- The front end never imports the back end. It only calls the API (`/api/...`). This is checked by `npm run lint`.
- Back end files start with `import "server-only"`, so the build fails if one is pulled into the browser.
- Secret keys (`OPENROUTER_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are read only in `backend/`.

## A run, file by file

1. `frontend/forms/ChargeSheetForm.tsx` sends the charge sheet to `POST /api/runs`.
2. `app/api/runs/route.ts` checks the session (`backend/auth/session.ts`), the input (`shared/validate.ts`) and the limits (`backend/auth/rateLimit.ts`), then saves the run (`backend/database/`).
3. `backend/tribunal/orchestrator.ts` runs the 4 advocates, then the 3 judges, each a single call through `backend/llm/openrouter.ts`, with prompts from `backend/tribunal/promptFiles.ts` and `promptText.ts`.
4. Each answer is checked by `shared/validate.ts` and saved by `backend/database/runStore.ts`.
5. `frontend/views/RunView.tsx` polls `GET /api/runs/:id` every 2 seconds and shows the result.
