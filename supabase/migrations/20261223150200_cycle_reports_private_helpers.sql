-- Move RLS helper functions out of the exposed public schema.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.current_provider_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.providers p where p.user_id = (select auth.uid());
$$;

create or replace function private.cycle_report_shared_with_me(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cycle_report_shares s
    join public.providers pv on pv.id = s.provider_id and pv.user_id = (select auth.uid())
    join public.care_connections cc
      on cc.provider_id = s.provider_id
     and cc.mother_user_id = s.user_id
     and cc.status = 'active'
    where s.report_id = p_report_id
      and s.revoked_at is null
      and s.expires_at > now()
  );
$$;

revoke all on function private.current_provider_ids() from public, anon;
revoke all on function private.cycle_report_shared_with_me(uuid) from public, anon;
grant execute on function private.current_provider_ids() to authenticated;
grant execute on function private.cycle_report_shared_with_me(uuid) to authenticated;

drop policy if exists "Providers read shared cycle reports" on public.cycle_health_reports;
create policy "Providers read shared cycle reports"
  on public.cycle_health_reports for select
  to authenticated
  using (private.cycle_report_shared_with_me(id));

drop policy if exists "Providers read report shares addressed to them" on public.cycle_report_shares;
create policy "Providers read report shares addressed to them"
  on public.cycle_report_shares for select
  to authenticated
  using (provider_id in (select private.current_provider_ids()));

drop function if exists public.cycle_report_shared_with_me(uuid);
drop function if exists public.current_provider_ids();
