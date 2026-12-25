-- Break the policy cycle between cycle_health_reports and cycle_report_shares:
-- the provider read check now runs in a definer helper.

create or replace function public.cycle_report_shared_with_me(p_report_id uuid)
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

revoke all on function public.cycle_report_shared_with_me(uuid) from public, anon;
grant execute on function public.cycle_report_shared_with_me(uuid) to authenticated;

drop policy if exists "Providers read shared cycle reports" on public.cycle_health_reports;
create policy "Providers read shared cycle reports"
  on public.cycle_health_reports for select
  to authenticated
  using (public.cycle_report_shared_with_me(id));
