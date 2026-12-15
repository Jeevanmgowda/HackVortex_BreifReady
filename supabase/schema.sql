-- BriefReady briefs table migration
create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  redacted_input text not null,
  clarity_score integer not null,
  mode_used text not null check (mode_used in ('hybrid', 'rules')),
  brief_json jsonb not null
);

-- Enable Row Level Security (RLS)
alter table public.briefs enable row level security;

-- Allow server-side service role full access
create policy "Service role full access on briefs"
  on public.briefs
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- No public read policy: with RLS on, the anon key can read nothing.
-- Shared links are served by GET /api/briefs/[id], which reads one row by its UUID with the service role.
-- Remove the old policy from databases created with an earlier version of this file.
drop policy if exists "Allow public read by id for shareable briefs" on public.briefs;
