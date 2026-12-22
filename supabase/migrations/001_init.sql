-- The Tribunal: initial schema (SPEC.md section 11)
-- Run once in the Supabase SQL Editor.

-- Runs: one row per tribunal run, owned by one user.
create table public.runs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  case_id       text not null,
  charge_sheet  jsonb not null,
  model         text not null,
  status        text not null default 'running'
                check (status in ('running', 'completed', 'partial', 'failed')),
  error         text,
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);

create index runs_user_created_idx on public.runs (user_id, created_at desc);

-- Outputs: one row per agent per run (7 per run).
create table public.outputs (
  id            uuid primary key default gen_random_uuid(),
  run_id        uuid not null references public.runs (id) on delete cascade,
  agent         text not null
                check (agent in ('jon_snow', 'tyrion', 'daenerys', 'grey_worm',
                                 'judge_a', 'judge_b', 'judge_c')),
  role          text not null check (role in ('advocate', 'judge')),
  status        text not null default 'pending'
                check (status in ('pending', 'running', 'ok', 'failed', 'skipped')),
  content       jsonb,
  raw           text,
  error         text,
  started_at    timestamptz,
  finished_at   timestamptz,
  unique (run_id, agent),
  -- Validated content exists only for a successful output.
  check ((status = 'ok') = (content is not null))
);

create index outputs_run_idx on public.outputs (run_id);

-- Row Level Security: users can read only their own runs and outputs.
alter table public.runs enable row level security;
alter table public.outputs enable row level security;

create policy "Users read own runs"
  on public.runs for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users read outputs of own runs"
  on public.outputs for select
  to authenticated
  using (
    exists (
      select 1 from public.runs r
      where r.id = outputs.run_id
        and r.user_id = (select auth.uid())
    )
  );

-- No insert, update or delete policies for users: only the server
-- (service role, which bypasses RLS) writes rows.

-- Table privileges. New tables are not exposed to the Data API
-- automatically in this project, so grant exactly what is needed.
grant select on public.runs, public.outputs to authenticated;
grant select, insert, update, delete on public.runs, public.outputs to service_role;
