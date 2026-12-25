-- Report sharing RLS check. Self-contained: creates throwaway users and always
-- rolls back by raising at the end. Run via the Supabase SQL editor or the
-- execute_sql API. Expected final message:
--   RESULT: ok no-sexual-activity; ok unconnected-blocked; d1 report=1; d1 rpc=1;
--   d1 name=1; d1 daylogs=0; d1 delete=0; d2 report=0; d2 rpc=0; ok unrevoke-blocked;
--   d1 after revoke=0; after delete reports=0;
do $$
declare
  m uuid := gen_random_uuid(); d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid();
  p1 uuid; p2 uuid; rep uuid; sh uuid; n int;
  out text := '';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (m, 'rls-m-' || m || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Test Mother"}'),
    (d1, 'rls-d1-' || d1 || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Dr One"}'),
    (d2, 'rls-d2-' || d2 || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Dr Two"}');
  insert into public.profiles (id, full_name)
    values (m, 'Test Mother'), (d1, 'Dr One'), (d2, 'Dr Two') on conflict (id) do nothing;
  insert into public.providers (user_id, full_name, connection_code)
    values (d1, 'Dr One', 'T1' || substr(d1::text, 1, 8)) returning id into p1;
  insert into public.providers (user_id, full_name, connection_code)
    values (d2, 'Dr Two', 'T2' || substr(d2::text, 1, 8)) returning id into p2;
  insert into public.care_connections (mother_user_id, provider_id, status) values (m, p1, 'active');

  -- Mother
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.cycle_health_reports (user_id, period_months, range_start, range_end, summary)
    values (m, 3, '2026-09-23', '2026-12-23', '{"version":1}') returning id into rep;
  begin
    insert into public.cycle_health_reports (user_id, period_months, range_start, range_end, summary)
      values (m, 3, '2026-09-23', '2026-12-23', '{"sexual_activity":[]}');
    out := out || 'FAIL sexual_activity allowed; ';
  exception when check_violation then out := out || 'ok no-sexual-activity; '; end;
  insert into public.cycle_report_shares (report_id, user_id, provider_id) values (rep, m, p1) returning id into sh;
  begin
    insert into public.cycle_report_shares (report_id, user_id, provider_id) values (rep, m, p2);
    out := out || 'FAIL share to unconnected; ';
  exception when insufficient_privilege then out := out || 'ok unconnected-blocked; '; end;

  -- Connected clinician
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.cycle_health_reports where id = rep; out := out || 'd1 report=' || n || '; ';
  select count(*) into n from public.list_shared_cycle_reports(); out := out || 'd1 rpc=' || n || '; ';
  select count(*) into n from public.list_shared_cycle_reports() where patient_name = 'Test Mother'; out := out || 'd1 name=' || n || '; ';
  select count(*) into n from public.cycle_day_logs where user_id = m; out := out || 'd1 daylogs=' || n || '; ';
  delete from public.cycle_health_reports where id = rep; get diagnostics n = row_count; out := out || 'd1 delete=' || n || '; ';

  -- Unconnected clinician
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.cycle_health_reports where id = rep; out := out || 'd2 report=' || n || '; ';
  select count(*) into n from public.list_shared_cycle_reports(); out := out || 'd2 rpc=' || n || '; ';

  -- Mother revokes; revocation is final
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.cycle_report_shares set revoked_at = now() where id = sh;
  begin
    update public.cycle_report_shares set revoked_at = null where id = sh;
    out := out || 'FAIL unrevoke; ';
  exception when others then out := out || 'ok unrevoke-blocked; '; end;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.cycle_health_reports where id = rep; out := out || 'd1 after revoke=' || n || '; ';

  -- Delete-all removes reports
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.delete_cycle_data();
  execute 'reset role';
  select count(*) into n from public.cycle_health_reports where user_id = m; out := out || 'after delete reports=' || n || '; ';

  raise exception 'RESULT: %', out;
end $$;
