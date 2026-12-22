# shared: used by both front end and back end

| Path | What it is |
|---|---|
| `types.ts` | Agent keys and names, the charge sheet, the two output formats, run and output states |
| `validate.ts` | Zod schemas: the form checks the charge sheet with the same rules the server uses, and the server checks every model answer |
| `env.ts` | Public Supabase settings (URL and publishable key). No secrets. |

Rule: nothing here may import from `frontend/`, `backend/` or `app/` (lint enforces this).
