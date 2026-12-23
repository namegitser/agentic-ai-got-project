-- The Tribunal: two versions (SPEC.md sections 5.1 and 11)
-- Run once in the Supabase SQL Editor, after 001_init.sql.

-- Which version a run used: 'single' (version 1, one model plays all 7)
-- or 'multi' (version 2, seven different models). Older runs were all
-- version 1, so they take the default.
alter table public.runs
  add column version text not null default 'single'
  check (version in ('single', 'multi'));

-- The model that played this participant in this run.
alter table public.outputs
  add column model text;

-- Older runs used one model for all 7 calls: copy it to their outputs.
update public.outputs o
  set model = r.model
  from public.runs r
  where r.id = o.run_id and o.model is null;

-- RLS and grants are unchanged: users still only read their own rows,
-- and only the server writes.
