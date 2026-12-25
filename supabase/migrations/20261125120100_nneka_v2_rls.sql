-- Row Level Security for Nneka v2

alter table public.profiles enable row level security;
alter table public.pregnancies enable row level security;
alter table public.pregnancy_week_content enable row level security;
alter table public.appointments enable row level security;
alter table public.check_ins enable row level security;
alter table public.hospitals enable row level security;
alter table public.providers enable row level security;
alter table public.care_connections enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.emergency_profiles enable row level security;
alter table public.sos_events enable row level security;
alter table public.notification_preferences enable row level security;

-- Profiles
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Pregnancies
create policy "Mothers manage own pregnancies"
  on public.pregnancies for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Connected providers read shared pregnancies"
  on public.pregnancies for select
  using (
    exists (
      select 1
      from public.care_connections cc
      join public.providers p on p.id = cc.provider_id
      where cc.mother_user_id = pregnancies.user_id
        and p.user_id = auth.uid()
        and cc.status = 'active'
        and cc.share_pregnancy = true
    )
  );

-- Week content is readable by authenticated users
create policy "Authenticated read week content"
  on public.pregnancy_week_content for select
  to authenticated
  using (true);

-- Appointments
create policy "Mothers manage own appointments"
  on public.appointments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Connected providers read shared appointments"
  on public.appointments for select
  using (
    exists (
      select 1
      from public.care_connections cc
      join public.providers p on p.id = cc.provider_id
      where cc.mother_user_id = appointments.user_id
        and p.user_id = auth.uid()
        and cc.status = 'active'
        and cc.share_appointments = true
    )
  );

-- Check-ins
create policy "Mothers manage own check-ins"
  on public.check_ins for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Connected providers read shared check-ins"
  on public.check_ins for select
  using (
    share_with_provider = true
    and exists (
      select 1
      from public.care_connections cc
      join public.providers p on p.id = cc.provider_id
      where cc.mother_user_id = check_ins.user_id
        and p.user_id = auth.uid()
        and cc.status = 'active'
        and cc.share_check_ins = true
    )
  );

-- Hospitals / providers directory
create policy "Authenticated read active hospitals"
  on public.hospitals for select
  to authenticated
  using (is_active = true);

create policy "Authenticated read providers"
  on public.providers for select
  to authenticated
  using (true);

create policy "Providers manage own provider row"
  on public.providers for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Care connections
create policy "Mothers manage own connections"
  on public.care_connections for all
  using (auth.uid() = mother_user_id)
  with check (auth.uid() = mother_user_id);

create policy "Providers read their connections"
  on public.care_connections for select
  using (
    exists (
      select 1 from public.providers p
      where p.id = care_connections.provider_id
        and p.user_id = auth.uid()
    )
  );

create policy "Providers update their connection status"
  on public.care_connections for update
  using (
    exists (
      select 1 from public.providers p
      where p.id = care_connections.provider_id
        and p.user_id = auth.uid()
    )
  );

-- Emergency
create policy "Users manage own emergency contacts"
  on public.emergency_contacts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own emergency profile"
  on public.emergency_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own sos events"
  on public.sos_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage notification preferences"
  on public.notification_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
