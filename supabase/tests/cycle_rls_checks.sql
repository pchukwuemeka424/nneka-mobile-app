-- Cycle Intelligence RLS / privacy checks.
-- Run via the Supabase SQL editor or MCP `execute_sql`. Everything happens in a
-- transaction that is rolled back. Replace the two UUIDs with real user ids:
--   :user_a = the user being impersonated, :user_b = any other user.
-- Every row should read "0", "denied: ..." or "ok ...". Anything "ALLOWED (BAD)" is a failure.

begin;
create temp table rls_results(check_name text, outcome text) on commit drop;
grant all on rls_results to authenticated;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"USER_A_UUID","role":"authenticated"}', true);

insert into rls_results select 'other profile hidden', count(*)::text from public.menstrual_profiles where user_id = 'USER_B_UUID';
insert into rls_results select 'other period_logs hidden', count(*)::text from public.period_logs where user_id = 'USER_B_UUID';
insert into rls_results select 'other cycles hidden', count(*)::text from public.menstrual_cycles where user_id = 'USER_B_UUID';
insert into rls_results select 'other predictions hidden', count(*)::text from public.cycle_predictions where user_id = 'USER_B_UUID';
insert into rls_results select 'other day logs hidden', count(*)::text from public.cycle_day_logs where user_id = 'USER_B_UUID';
insert into rls_results select 'other audit hidden', count(*)::text from public.cycle_audit_log where user_id = 'USER_B_UUID';

do $$
begin
  begin
    insert into public.period_logs(user_id, start_date) values ('USER_B_UUID', '2026-01-01');
    insert into rls_results values ('insert for other user', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('insert for other user', 'denied: ' || sqlstate);
  end;
  begin
    perform count(*) from public.sexual_activity_logs;
    insert into rls_results values ('direct select sexual_activity_logs', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('direct select sexual_activity_logs', 'denied: ' || sqlstate);
  end;
  begin
    perform count(*) from public.cycle_assessments;
    insert into rls_results values ('direct select cycle_assessments', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('direct select cycle_assessments', 'denied: ' || sqlstate);
  end;
  begin
    perform public.cycle_encrypt('{}'::jsonb);
    insert into rls_results values ('call cycle_encrypt', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('call cycle_encrypt', 'denied: ' || sqlstate);
  end;
  begin
    perform public.cycle_decrypt('\x00'::bytea);
    insert into rls_results values ('call cycle_decrypt', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('call cycle_decrypt', 'denied: ' || sqlstate);
  end;
  begin
    update public.cycle_predictions set next_period_start = '2030-01-01' where user_id = 'USER_A_UUID';
    insert into rls_results values ('rewrite prediction history', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('rewrite prediction history', 'denied: ' || sqlstate);
  end;
  begin
    perform public.log_sexual_activity('2026-03-01', '{"protection":"unprotected","notes":"rls test"}'::jsonb);
    insert into rls_results select 'sexual log RPC round trip',
      case when exists (select 1 from public.list_sexual_activity(10) l where l.details->>'notes' = 'rls test')
        then 'ok (decrypted for owner)' else 'MISSING' end;
  exception when others then insert into rls_results values ('sexual log RPC round trip', 'error: ' || sqlerrm);
  end;
  begin
    perform public.log_sexual_activity('2026-03-01', '{"password":"x"}'::jsonb);
    insert into rls_results values ('reject unknown sexual log keys', 'ALLOWED (BAD)');
  exception when others then insert into rls_results values ('reject unknown sexual log keys', 'denied: ' || sqlstate);
  end;
end $$;

reset role;
select * from rls_results;
rollback;
