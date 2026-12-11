-- supabase/schema.sql
-- LabLens database. Evan runs this once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again: it will not delete data.

-- One row per uploaded and checked report
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  report_date date not null,
  lab_name    text,
  panel       text,
  created_at  timestamptz not null default now()
);

-- One row per test result inside a report
create table if not exists public.results (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position    int  not null default 0,
  name        text not null,   -- as printed on the report
  match_key   text,            -- e.g. 'haemoglobin' (see MATCH_KEYS in lib/types.ts)
  value       numeric,         -- null = no value on the report
  unit        text not null default '',
  normal_low  numeric,
  normal_high numeric
);

create index if not exists reports_user_date_idx on public.reports (user_id, report_date desc);
create index if not exists results_report_idx on public.results (report_id);
create index if not exists results_user_key_idx on public.results (user_id, match_key);

-- Row-level security: a signed-in user can only see and change their own rows.
alter table public.reports enable row level security;
alter table public.results enable row level security;

drop policy if exists "reports_select_own" on public.reports;
drop policy if exists "reports_insert_own" on public.reports;
drop policy if exists "reports_update_own" on public.reports;
drop policy if exists "reports_delete_own" on public.reports;

create policy "reports_select_own" on public.reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy "reports_insert_own" on public.reports
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reports_update_own" on public.reports
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "reports_delete_own" on public.reports
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "results_select_own" on public.results;
drop policy if exists "results_insert_own" on public.results;
drop policy if exists "results_update_own" on public.results;
drop policy if exists "results_delete_own" on public.results;

create policy "results_select_own" on public.results
  for select to authenticated using (user_id = (select auth.uid()));
-- A result can only be added to a report that belongs to the same user.
create policy "results_insert_own" on public.results
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.reports r
      where r.id = report_id and r.user_id = (select auth.uid())
    )
  );
create policy "results_update_own" on public.results
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "results_delete_own" on public.results
  for delete to authenticated using (user_id = (select auth.uid()));

-- Signed-out visitors get nothing.
revoke all on public.reports from anon;
revoke all on public.results from anon;
