# backend: server-only logic

Every file here starts with `import "server-only"`, except the pure
prompt builder and orchestrator, which take their dependencies as
parameters so they can be unit tested.

| Path | What it does |
|---|---|
| `tribunal/orchestrator.ts` | The run protocol: 4 advocates in parallel, gate, 3 judges in parallel, final status. No network or database code of its own. |
| `tribunal/promptText.ts` | Builds the messages for each call. A judge's messages can only contain its profile, the charge sheet, the 4 arguments and the judge format. |
| `tribunal/promptFiles.ts` | Reads the profiles and formats from `/prompts`. |
| `llm/openrouter.ts` | One chat-completion call to OpenRouter: 90 s timeout, readable errors, never throws. Holds the only use of `OPENROUTER_API_KEY`. |
| `database/adminClient.ts` | Supabase client with the service role key. All writes use it. |
| `database/serverClient.ts` | Supabase client bound to the visitor's cookies, used to verify the session. |
| `database/runStore.ts` | Saves each agent's state and the run's final status. |
| `auth/session.ts` | `getSessionUser()` and the `401` answer. |
| `auth/rateLimit.ts` | `RUNS_PER_HOUR` and one running run at a time (`429` / `409`). |
