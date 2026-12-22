# frontend: what the user sees (runs in the browser)

| Path | What it is |
|---|---|
| `components/Header.tsx` | Top bar: links, signed-in email, log out |
| `components/Emblems.tsx` | Original SVG emblems: scales, sword, crown, wax seals |
| `forms/LoginForm.tsx` | Log in and create account |
| `forms/ChargeSheetForm.tsx` | The charge sheet (pre-filled) and the "Start the tribunal" button |
| `views/RunView.tsx` | One trial: live progress, 3 verdicts side by side, 4 arguments |
| `views/RunList.tsx` | "My trials": past runs, newest first |
| `supabaseBrowser.ts` | Supabase client for the browser (login and logout only, public key) |

Rules: no secret keys here, and no imports from `@/backend` (lint enforces this). Data comes only from the API.
