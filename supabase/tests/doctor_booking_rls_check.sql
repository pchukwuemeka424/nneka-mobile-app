-- Doctor booking + chat RLS check. Self-contained: creates throwaway users and
-- always rolls back by raising at the end. Run via the Supabase SQL editor or the
-- execute_sql API. Expected final message:
--   RESULT: ok direct-insert-blocked; slots>0; ok booked; ok self-pay-blocked;
--   ok double-booking-blocked; ok role-change-blocked; d2 sees=0; ok other-doctor-blocked;
--   d1 sees=1; ok accepted; ok chat-sent; m2 msgs=0; ok outsider-chat-blocked;
--   d1 msgs=1; ok doctor-reply; d2 verified=false; d1 bookings rpc=1; m convs=1;
do $$
declare
  m uuid := gen_random_uuid(); m2 uuid := gen_random_uuid();
  d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid();
  p1 uuid; p2 uuid; slot timestamptz; appt public.appointments; conv uuid; n int; b boolean;
  out text := '';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (m, 'rls-m-' || m || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Test Mother"}'),
    (m2, 'rls-m2-' || m2 || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Other Mother"}'),
    (d1, 'rls-d1-' || d1 || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Dr One"}'),
    (d2, 'rls-d2-' || d2 || '@example.test', 'authenticated', 'authenticated', '{"full_name":"Dr Two"}');
  insert into public.profiles (id, full_name)
    values (m, 'Test Mother'), (m2, 'Other Mother'), (d1, 'Dr One'), (d2, 'Dr Two') on conflict (id) do nothing;
  update public.profiles set role = 'provider' where id in (d1, d2);

  insert into public.providers (user_id, full_name, connection_code, is_verified, is_bookable, price_kobo, visit_modes)
    values (d1, 'Dr One', 'B1' || substr(d1::text, 1, 8), true, true, 1000000, '{in_person,video}')
    returning id into p1;
  insert into public.providers (user_id, full_name, connection_code)
    values (d2, 'Dr Two', 'B2' || substr(d2::text, 1, 8)) returning id into p2;
  insert into public.provider_availability (provider_id, weekday, start_time, end_time)
    select p1, wd, '09:00', '17:00' from generate_series(0, 6) wd;

  -- Mother
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    insert into public.appointments (user_id, title, scheduled_at, provider_id, status)
      values (m, 'Sneaky', now() + interval '2 days', p1, 'scheduled');
    out := out || 'FAIL direct insert; ';
  exception when insufficient_privilege then out := out || 'ok direct-insert-blocked; '; end;

  select count(*) into n from public.get_provider_slots(p1, current_date + 2, current_date + 2);
  out := out || case when n > 0 then 'slots>0; ' else 'FAIL no slots; ' end;
  select s.starts_at into slot from public.get_provider_slots(p1, current_date + 2, current_date + 2) s limit 1;

  appt := public.request_doctor_booking(p1, slot, 'in_person', 'First visit');
  out := out || case when appt.status = 'requested' and appt.price_kobo = 1000000 then 'ok booked; ' else 'FAIL booked; ' end;

  begin
    update public.appointments set payment_status = 'paid', status = 'scheduled' where id = appt.id;
    out := out || 'FAIL self-pay; ';
  exception when insufficient_privilege then out := out || 'ok self-pay-blocked; '; end;

  -- Second mother cannot take the same slot
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    perform public.request_doctor_booking(p1, slot, 'in_person', null);
    out := out || 'FAIL double booking; ';
  exception when others then out := out || 'ok double-booking-blocked; '; end;

  begin
    update public.profiles set role = 'provider' where id = m2;
    out := out || 'FAIL role change; ';
  exception when insufficient_privilege then out := out || 'ok role-change-blocked; '; end;

  -- Other doctor
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.appointments where id = appt.id; out := out || 'd2 sees=' || n || '; ';
  begin
    perform public.respond_to_booking(appt.id, true, null);
    out := out || 'FAIL other doctor responded; ';
  exception when insufficient_privilege then out := out || 'ok other-doctor-blocked; '; end;
  update public.providers set is_verified = true where id = p2;
  select is_verified into b from public.providers where id = p2;

  -- Booked doctor accepts
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.appointments where id = appt.id; out := out || 'd1 sees=' || n || '; ';
  appt := public.respond_to_booking(appt.id, true, null);
  out := out || case when appt.status = 'awaiting_payment' then 'ok accepted; ' else 'FAIL accept; ' end;

  -- Mother chats
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select id into conv from public.conversations where provider_id = p1;
  insert into public.chat_messages (conversation_id, sender_id, body) values (conv, m, 'Hello doctor');
  out := out || 'ok chat-sent; ';

  -- Outsider mother
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.chat_messages where conversation_id = conv; out := out || 'm2 msgs=' || n || '; ';
  begin
    insert into public.chat_messages (conversation_id, sender_id, body) values (conv, m2, 'Hi');
    out := out || 'FAIL outsider chat; ';
  exception when insufficient_privilege then out := out || 'ok outsider-chat-blocked; '; end;

  -- Doctor replies
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.chat_messages where conversation_id = conv; out := out || 'd1 msgs=' || n || '; ';
  insert into public.chat_messages (conversation_id, sender_id, body) values (conv, d1, 'Hello, see you soon');
  out := out || 'ok doctor-reply; ';
  out := out || 'd2 verified=' || b || '; ';
  select count(*) into n from public.list_provider_bookings(); out := out || 'd1 bookings rpc=' || n || '; ';

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.list_my_conversations(); out := out || 'm convs=' || n || '; ';
  execute 'reset role';

  raise exception 'RESULT: %', out;
end $$;
