-- Pregnancy trackers: kick-count sessions and contraction timings (self-reported, educational).

create table if not exists public.kick_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  kick_count int not null check (kick_count between 0 and 200),
  created_at timestamptz not null default now(),
  check (ended_at >= started_at)
);

create index if not exists kick_sessions_user_started_idx
  on public.kick_sessions (user_id, started_at desc);
create index if not exists kick_sessions_pregnancy_idx
  on public.kick_sessions (pregnancy_id);

create table if not exists public.contractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pregnancy_id uuid not null references public.pregnancies (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ended_at >= started_at and ended_at - started_at <= interval '10 minutes')
);

create index if not exists contractions_user_started_idx
  on public.contractions (user_id, started_at desc);
create index if not exists contractions_pregnancy_idx
  on public.contractions (pregnancy_id);

alter table public.kick_sessions enable row level security;
alter table public.contractions enable row level security;

create policy "Mothers manage own kick sessions"
  on public.kick_sessions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.owns_pregnancy(pregnancy_id));

create policy "Mothers manage own contractions"
  on public.contractions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and private.owns_pregnancy(pregnancy_id));

grant select, insert, update, delete on public.kick_sessions to authenticated;
grant select, insert, update, delete on public.contractions to authenticated;
