-- Doctor accounts: pricing, weekly availability, booking requests the doctor
-- accepts or rejects, Paystack payment state, and doctor <-> mother chat.

-- ---------------------------------------------------------------------------
-- Roles: provider/admin can only come from server-controlled app_metadata.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role := 'mother';
begin
  if new.raw_app_meta_data->>'role' in ('provider', 'admin') then
    v_role := (new.raw_app_meta_data->>'role')::public.user_role;
  end if;
  insert into public.profiles (id, full_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    v_role,
    nullif(new.raw_user_meta_data->>'phone', '')
  );
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.emergency_profiles (user_id) values (new.id);
  return new;
end;
$$;

create or replace function private.guard_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and new.role is distinct from old.role then
    raise exception 'Account role cannot be changed from the app' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function private.guard_profile_role();

-- ---------------------------------------------------------------------------
-- Provider profile fields
-- ---------------------------------------------------------------------------
alter table public.providers
  add column if not exists price_kobo int check (price_kobo is null or price_kobo >= 0),
  add column if not exists currency text not null default 'NGN',
  add column if not exists bio text,
  add column if not exists languages text[] not null default '{}',
  add column if not exists city text,
  add column if not exists clinic_name text,
  add column if not exists visit_modes text[] not null default '{in_person}',
  add column if not exists slot_minutes int not null default 30 check (slot_minutes in (15, 30, 45, 60)),
  add column if not exists timezone text not null default 'Africa/Lagos',
  add column if not exists is_bookable boolean not null default false;

alter table public.providers drop constraint if exists providers_visit_modes_check;
alter table public.providers
  add constraint providers_visit_modes_check
  check (visit_modes <@ array['in_person', 'video']::text[] and cardinality(visit_modes) > 0);

create or replace function private.guard_provider_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.profiles where id = new.user_id and role = 'provider'
    ) then
      raise exception 'Only doctor accounts can create a provider profile' using errcode = '42501';
    end if;
    new.is_verified := false;
  else
    new.is_verified := old.is_verified;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists providers_guard_row on public.providers;
create trigger providers_guard_row
  before insert or update on public.providers
  for each row execute function private.guard_provider_row();

-- ---------------------------------------------------------------------------
-- Weekly availability (times are in the provider's timezone)
-- ---------------------------------------------------------------------------
create table if not exists public.provider_availability (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists provider_availability_provider_idx
  on public.provider_availability (provider_id, weekday);

alter table public.provider_availability enable row level security;

drop policy if exists "Authenticated read provider availability" on public.provider_availability;
create policy "Authenticated read provider availability"
  on public.provider_availability for select
  to authenticated
  using (true);

drop policy if exists "Providers manage own availability" on public.provider_availability;
create policy "Providers manage own availability"
  on public.provider_availability for all
  to authenticated
  using (provider_id in (select private.current_provider_ids()))
  with check (provider_id in (select private.current_provider_ids()));

revoke all on public.provider_availability from anon;
grant select, insert, update, delete on public.provider_availability to authenticated;

-- ---------------------------------------------------------------------------
-- Booking fields on appointments
-- ---------------------------------------------------------------------------
alter table public.appointments alter column pregnancy_id drop not null;

alter table public.appointments
  add column if not exists duration_minutes int,
  add column if not exists visit_mode text check (visit_mode is null or visit_mode in ('in_person', 'video')),
  add column if not exists price_kobo int check (price_kobo is null or price_kobo >= 0),
  add column if not exists currency text,
  add column if not exists payment_status public.payment_status not null default 'unpaid',
  add column if not exists paystack_reference text unique,
  add column if not exists paid_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists responded_at timestamptz;

create index if not exists appointments_provider_scheduled_idx
  on public.appointments (provider_id, scheduled_at)
  where provider_id is not null;

create unique index if not exists appointments_provider_slot_active_uniq
  on public.appointments (provider_id, scheduled_at)
  where provider_id is not null and status in ('requested', 'awaiting_payment', 'scheduled');

-- Booking/payment fields change only through the RPCs below (security definer,
-- so current_user is the owner) or the service role (Paystack functions).
create or replace function private.guard_doctor_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.provider_id is not null
      or new.status in ('requested', 'awaiting_payment', 'rejected')
      or new.payment_status <> 'unpaid'
      or new.price_kobo is not null
      or new.paystack_reference is not null then
      raise exception 'Doctor bookings must be requested through the booking flow' using errcode = '42501';
    end if;
    return new;
  end if;

  if old.provider_id is not null or old.price_kobo is not null then
    if (new.status, new.payment_status, new.price_kobo, new.paystack_reference, new.provider_id,
        new.user_id, new.scheduled_at, new.duration_minutes, new.visit_mode, new.rejection_reason,
        new.responded_at, new.paid_at)
       is distinct from
       (old.status, old.payment_status, old.price_kobo, old.paystack_reference, old.provider_id,
        old.user_id, old.scheduled_at, old.duration_minutes, old.visit_mode, old.rejection_reason,
        old.responded_at, old.paid_at) then
      raise exception 'Doctor bookings can only be changed through the booking flow' using errcode = '42501';
    end if;
  elsif new.provider_id is not null
    or new.status in ('requested', 'awaiting_payment', 'rejected')
    or new.payment_status <> 'unpaid'
    or new.price_kobo is not null
    or new.paystack_reference is not null then
    raise exception 'Doctor bookings must be requested through the booking flow' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_guard_doctor_booking on public.appointments;
create trigger appointments_guard_doctor_booking
  before insert or update on public.appointments
  for each row execute function private.guard_doctor_booking();

drop policy if exists "Providers read own bookings" on public.appointments;
create policy "Providers read own bookings"
  on public.appointments for select
  to authenticated
  using (provider_id in (select private.current_provider_ids()));

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  mother_user_id uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (mother_user_id, provider_id)
);

create index if not exists conversations_provider_idx on public.conversations (provider_id);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists chat_messages_conversation_idx
  on public.chat_messages (conversation_id, created_at desc);

create or replace function private.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (
        c.mother_user_id = (select auth.uid())
        or c.provider_id in (select p.id from public.providers p where p.user_id = (select auth.uid()))
      )
  );
$$;

create or replace function private.conversation_chat_open(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversations c
    join public.appointments a
      on a.user_id = c.mother_user_id and a.provider_id = c.provider_id
    where c.id = p_conversation_id
      and a.status in ('awaiting_payment', 'scheduled', 'completed')
  );
$$;

create or replace function private.bump_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists chat_messages_bump_conversation on public.chat_messages;
create trigger chat_messages_bump_conversation
  after insert on public.chat_messages
  for each row execute function private.bump_conversation();

revoke all on function private.is_conversation_participant(uuid) from public, anon;
revoke all on function private.conversation_chat_open(uuid) from public, anon;
revoke all on function private.bump_conversation() from public, anon, authenticated;
grant execute on function private.is_conversation_participant(uuid) to authenticated;
grant execute on function private.conversation_chat_open(uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "Participants read conversations" on public.conversations;
create policy "Participants read conversations"
  on public.conversations for select
  to authenticated
  using (private.is_conversation_participant(id));

drop policy if exists "Participants read messages" on public.chat_messages;
create policy "Participants read messages"
  on public.chat_messages for select
  to authenticated
  using (private.is_conversation_participant(conversation_id));

drop policy if exists "Participants send messages when chat is open" on public.chat_messages;
create policy "Participants send messages when chat is open"
  on public.chat_messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and read_at is null
    and private.is_conversation_participant(conversation_id)
    and private.conversation_chat_open(conversation_id)
  );

revoke all on public.conversations from anon;
revoke all on public.chat_messages from anon;
grant select on public.conversations to authenticated;
grant select, insert on public.chat_messages to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
    ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Booking RPCs
-- ---------------------------------------------------------------------------
create or replace function public.get_provider_slots(p_provider_id uuid, p_from date, p_to date)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with pv as (
    select id, slot_minutes, timezone
    from public.providers
    where id = p_provider_id and is_verified and is_bookable
  ),
  candidates as (
    select distinct
      (gs at time zone pv.timezone) as starts_at,
      (gs at time zone pv.timezone) + make_interval(mins => pv.slot_minutes) as ends_at
    from pv
    join public.provider_availability a on a.provider_id = pv.id
    cross join lateral generate_series(p_from::timestamp, least(p_to, p_from + 31)::timestamp, interval '1 day') as d(day)
    cross join lateral generate_series(
      d.day + a.start_time,
      d.day + a.end_time - make_interval(mins => pv.slot_minutes),
      make_interval(mins => pv.slot_minutes)
    ) as gs
    where extract(dow from d.day) = a.weekday
  )
  select c.starts_at, c.ends_at
  from candidates c
  where c.starts_at > now() + interval '1 hour'
    and not exists (
      select 1 from public.appointments ap
      where ap.provider_id = p_provider_id
        and ap.status in ('requested', 'awaiting_payment', 'scheduled')
        and tstzrange(ap.scheduled_at, ap.scheduled_at + make_interval(mins => coalesce(ap.duration_minutes, 30)))
            && tstzrange(c.starts_at, c.ends_at)
    )
  order by c.starts_at;
$$;

create or replace function public.request_doctor_booking(
  p_provider_id uuid,
  p_starts_at timestamptz,
  p_visit_mode text,
  p_notes text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pv public.providers;
  v_day date;
  v_pregnancy uuid;
  v_row public.appointments;
begin
  if v_uid is null then
    raise exception 'Sign in to book a doctor' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'mother') then
    raise exception 'Only mother accounts can book doctors' using errcode = '42501';
  end if;

  select * into v_pv from public.providers
  where id = p_provider_id and is_verified and is_bookable
  for update;
  if not found then
    raise exception 'This doctor is not taking bookings right now';
  end if;
  if coalesce(v_pv.price_kobo, 0) <= 0 then
    raise exception 'This doctor has not set a price yet';
  end if;
  if p_visit_mode is null or not (p_visit_mode = any (v_pv.visit_modes)) then
    raise exception 'Choose a consultation type this doctor offers';
  end if;

  v_day := (p_starts_at at time zone v_pv.timezone)::date;
  if not exists (
    select 1 from public.get_provider_slots(p_provider_id, v_day, v_day) s
    where s.starts_at = p_starts_at
  ) then
    raise exception 'That time is no longer available. Pick another slot.';
  end if;

  select id into v_pregnancy from public.pregnancies
  where user_id = v_uid and is_active
  limit 1;

  insert into public.appointments (
    pregnancy_id, user_id, title, scheduled_at, location, hospital_id, provider_id, notes,
    status, duration_minutes, visit_mode, price_kobo, currency, payment_status
  ) values (
    v_pregnancy,
    v_uid,
    v_pv.full_name,
    p_starts_at,
    case
      when p_visit_mode = 'in_person' then nullif(concat_ws(', ', v_pv.clinic_name, v_pv.city), '')
      else concat_ws(' · ', 'Video / Phone', v_pv.clinic_name)
    end,
    v_pv.hospital_id,
    v_pv.id,
    nullif(btrim(coalesce(p_notes, '')), ''),
    'requested',
    v_pv.slot_minutes,
    p_visit_mode,
    v_pv.price_kobo,
    v_pv.currency,
    'unpaid'
  )
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    raise exception 'That time was just booked. Pick another slot.';
end;
$$;

create or replace function public.respond_to_booking(
  p_appointment_id uuid,
  p_accept boolean,
  p_reason text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.appointments;
begin
  select * into v_row from public.appointments
  where id = p_appointment_id
    and provider_id in (select private.current_provider_ids())
  for update;
  if not found then
    raise exception 'Booking not found' using errcode = '42501';
  end if;
  if v_row.status <> 'requested' then
    raise exception 'This booking has already been answered';
  end if;

  if p_accept then
    if v_row.scheduled_at <= now() then
      raise exception 'This appointment time has already passed';
    end if;
    update public.appointments
    set status = 'awaiting_payment', responded_at = now(), rejection_reason = null
    where id = v_row.id
    returning * into v_row;

    insert into public.conversations (mother_user_id, provider_id)
    values (v_row.user_id, v_row.provider_id)
    on conflict (mother_user_id, provider_id) do nothing;
  else
    update public.appointments
    set status = 'rejected', responded_at = now(), rejection_reason = nullif(btrim(coalesce(p_reason, '')), '')
    where id = v_row.id
    returning * into v_row;
  end if;

  return v_row;
end;
$$;

create or replace function public.cancel_booking(p_appointment_id uuid)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.appointments;
begin
  select * into v_row from public.appointments
  where id = p_appointment_id
    and provider_id is not null
    and (user_id = v_uid or provider_id in (select private.current_provider_ids()))
  for update;
  if not found then
    raise exception 'Booking not found' using errcode = '42501';
  end if;
  if v_row.status not in ('requested', 'awaiting_payment', 'scheduled') then
    raise exception 'This booking can no longer be cancelled';
  end if;

  update public.appointments set status = 'cancelled'
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.mark_booking_outcome(
  p_appointment_id uuid,
  p_status public.appointment_status
)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.appointments;
begin
  if p_status not in ('completed', 'missed') then
    raise exception 'Outcome must be completed or missed';
  end if;
  select * into v_row from public.appointments
  where id = p_appointment_id
    and provider_id in (select private.current_provider_ids())
  for update;
  if not found then
    raise exception 'Booking not found' using errcode = '42501';
  end if;
  if v_row.status <> 'scheduled' then
    raise exception 'Only confirmed appointments can be marked';
  end if;
  if v_row.scheduled_at > now() then
    raise exception 'This appointment has not started yet';
  end if;

  update public.appointments set status = p_status
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.list_provider_bookings()
returns table (
  id uuid,
  user_id uuid,
  patient_name text,
  scheduled_at timestamptz,
  duration_minutes int,
  visit_mode text,
  notes text,
  status public.appointment_status,
  payment_status public.payment_status,
  price_kobo int,
  currency text,
  rejection_reason text,
  created_at timestamptz,
  conversation_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.id, a.user_id, nullif(pr.full_name, ''), a.scheduled_at, a.duration_minutes, a.visit_mode,
    a.notes, a.status, a.payment_status, a.price_kobo, a.currency, a.rejection_reason,
    a.created_at, c.id
  from public.appointments a
  join public.profiles pr on pr.id = a.user_id
  left join public.conversations c
    on c.mother_user_id = a.user_id and c.provider_id = a.provider_id
  where a.provider_id in (select private.current_provider_ids())
  order by a.scheduled_at;
$$;

create or replace function public.list_my_conversations()
returns table (
  id uuid,
  mother_user_id uuid,
  provider_id uuid,
  other_name text,
  last_message text,
  last_message_at timestamptz,
  unread_count int,
  chat_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.mother_user_id,
    c.provider_id,
    case when c.mother_user_id = (select auth.uid()) then pv.full_name else nullif(pr.full_name, '') end,
    lm.body,
    coalesce(c.last_message_at, c.created_at),
    (
      select count(*)::int from public.chat_messages m
      where m.conversation_id = c.id and m.sender_id <> (select auth.uid()) and m.read_at is null
    ),
    private.conversation_chat_open(c.id)
  from public.conversations c
  join public.providers pv on pv.id = c.provider_id
  join public.profiles pr on pr.id = c.mother_user_id
  left join lateral (
    select m.body from public.chat_messages m
    where m.conversation_id = c.id
    order by m.created_at desc
    limit 1
  ) lm on true
  where private.is_conversation_participant(c.id)
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation not found' using errcode = '42501';
  end if;
  update public.chat_messages
  set read_at = now()
  where conversation_id = p_conversation_id
    and sender_id <> (select auth.uid())
    and read_at is null;
end;
$$;

revoke all on function public.get_provider_slots(uuid, date, date) from public, anon;
revoke all on function public.request_doctor_booking(uuid, timestamptz, text, text) from public, anon;
revoke all on function public.respond_to_booking(uuid, boolean, text) from public, anon;
revoke all on function public.cancel_booking(uuid) from public, anon;
revoke all on function public.mark_booking_outcome(uuid, public.appointment_status) from public, anon;
revoke all on function public.list_provider_bookings() from public, anon;
revoke all on function public.list_my_conversations() from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;

grant execute on function public.get_provider_slots(uuid, date, date) to authenticated;
grant execute on function public.request_doctor_booking(uuid, timestamptz, text, text) to authenticated;
grant execute on function public.respond_to_booking(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.mark_booking_outcome(uuid, public.appointment_status) to authenticated;
grant execute on function public.list_provider_bookings() to authenticated;
grant execute on function public.list_my_conversations() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
