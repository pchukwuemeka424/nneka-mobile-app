-- Flutterwave visit payments, policy-based refunds, doctor earnings wallet,
-- verified payout bank accounts and withdrawals.
-- Money-moving functions are callable by service_role only (used by the
-- `flutterwave` Edge Function). The app only reads its own rows.

-- ---------------------------------------------------------------------------
-- Appointment payment fields
-- ---------------------------------------------------------------------------
alter table public.appointments
  add column if not exists payment_reference text unique,
  add column if not exists flw_transaction_id bigint,
  add column if not exists cancelled_by text
    check (cancelled_by is null or cancelled_by in ('patient', 'provider'));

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
      or new.paystack_reference is not null
      or new.payment_reference is not null
      or new.flw_transaction_id is not null
      or new.cancelled_by is not null then
      raise exception 'Doctor bookings must be requested through the booking flow' using errcode = '42501';
    end if;
    return new;
  end if;

  if old.provider_id is not null or old.price_kobo is not null then
    if (new.status, new.payment_status, new.price_kobo, new.paystack_reference, new.provider_id,
        new.user_id, new.scheduled_at, new.duration_minutes, new.visit_mode, new.rejection_reason,
        new.responded_at, new.paid_at, new.payment_reference, new.flw_transaction_id, new.cancelled_by)
       is distinct from
       (old.status, old.payment_status, old.price_kobo, old.paystack_reference, old.provider_id,
        old.user_id, old.scheduled_at, old.duration_minutes, old.visit_mode, old.rejection_reason,
        old.responded_at, old.paid_at, old.payment_reference, old.flw_transaction_id, old.cancelled_by) then
      raise exception 'Doctor bookings can only be changed through the booking flow' using errcode = '42501';
    end if;
  elsif new.provider_id is not null
    or new.status in ('requested', 'awaiting_payment', 'rejected')
    or new.payment_status <> 'unpaid'
    or new.price_kobo is not null
    or new.paystack_reference is not null
    or new.payment_reference is not null
    or new.flw_transaction_id is not null
    or new.cancelled_by is not null then
    raise exception 'Doctor bookings must be requested through the booking flow' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Refunds
-- ---------------------------------------------------------------------------
create table if not exists public.booking_refunds (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider_id uuid not null references public.providers (id) on delete cascade,
  amount_kobo int not null check (amount_kobo > 0),
  reason text,
  policy text not null check (policy in ('auto', 'review')),
  status text not null default 'requested'
    check (status in ('requested', 'approved', 'rejected', 'processing', 'refunded', 'failed')),
  flw_refund_id bigint,
  failure_reason text,
  decided_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists booking_refunds_provider_idx on public.booking_refunds (provider_id, created_at desc);
create index if not exists booking_refunds_user_idx on public.booking_refunds (user_id, created_at desc);

drop trigger if exists booking_refunds_updated on public.booking_refunds;
create trigger booking_refunds_updated before update on public.booking_refunds
  for each row execute function public.set_updated_at();

alter table public.booking_refunds enable row level security;

drop policy if exists "Patients read own refunds" on public.booking_refunds;
create policy "Patients read own refunds"
  on public.booking_refunds for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Providers read own refunds" on public.booking_refunds;
create policy "Providers read own refunds"
  on public.booking_refunds for select to authenticated
  using (provider_id in (select private.current_provider_ids()));

revoke all on public.booking_refunds from anon;
grant select on public.booking_refunds to authenticated;

-- ---------------------------------------------------------------------------
-- Doctor wallet + earnings ledger
-- ---------------------------------------------------------------------------
create table if not exists public.provider_wallets (
  provider_id uuid primary key references public.providers (id) on delete cascade,
  balance_kobo bigint not null default 0 check (balance_kobo >= 0),
  lifetime_earnings_kobo bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists provider_wallets_updated on public.provider_wallets;
create trigger provider_wallets_updated before update on public.provider_wallets
  for each row execute function public.set_updated_at();

create table if not exists public.provider_earnings (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers (id) on delete cascade,
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  gross_kobo int not null check (gross_kobo >= 0),
  commission_kobo int not null check (commission_kobo >= 0),
  net_kobo int not null check (net_kobo >= 0),
  created_at timestamptz not null default now()
);

create index if not exists provider_earnings_provider_idx on public.provider_earnings (provider_id, created_at desc);

create table if not exists public.provider_bank_accounts (
  provider_id uuid primary key references public.providers (id) on delete cascade,
  bank_code text not null,
  bank_name text not null,
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  account_name text not null,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists provider_bank_accounts_updated on public.provider_bank_accounts;
create trigger provider_bank_accounts_updated before update on public.provider_bank_accounts
  for each row execute function public.set_updated_at();

create table if not exists public.provider_withdrawals (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  provider_id uuid not null references public.providers (id) on delete cascade,
  amount_kobo int not null check (amount_kobo > 0),
  bank_code text not null,
  bank_name text not null,
  account_number text not null,
  account_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'successful', 'failed')),
  flw_transfer_id bigint,
  failure_reason text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists provider_withdrawals_provider_idx on public.provider_withdrawals (provider_id, created_at desc);

drop trigger if exists provider_withdrawals_updated on public.provider_withdrawals;
create trigger provider_withdrawals_updated before update on public.provider_withdrawals
  for each row execute function public.set_updated_at();

alter table public.provider_wallets enable row level security;
alter table public.provider_earnings enable row level security;
alter table public.provider_bank_accounts enable row level security;
alter table public.provider_withdrawals enable row level security;

drop policy if exists "Providers read own wallet" on public.provider_wallets;
create policy "Providers read own wallet"
  on public.provider_wallets for select to authenticated
  using (provider_id in (select private.current_provider_ids()));

drop policy if exists "Providers read own earnings" on public.provider_earnings;
create policy "Providers read own earnings"
  on public.provider_earnings for select to authenticated
  using (provider_id in (select private.current_provider_ids()));

drop policy if exists "Providers read own bank account" on public.provider_bank_accounts;
create policy "Providers read own bank account"
  on public.provider_bank_accounts for select to authenticated
  using (provider_id in (select private.current_provider_ids()));

drop policy if exists "Providers delete own bank account" on public.provider_bank_accounts;
create policy "Providers delete own bank account"
  on public.provider_bank_accounts for delete to authenticated
  using (provider_id in (select private.current_provider_ids()));

drop policy if exists "Providers read own withdrawals" on public.provider_withdrawals;
create policy "Providers read own withdrawals"
  on public.provider_withdrawals for select to authenticated
  using (provider_id in (select private.current_provider_ids()));

revoke all on public.provider_wallets, public.provider_earnings,
  public.provider_bank_accounts, public.provider_withdrawals from anon;
grant select on public.provider_wallets, public.provider_earnings, public.provider_withdrawals to authenticated;
grant select, delete on public.provider_bank_accounts to authenticated;

-- ---------------------------------------------------------------------------
-- Policy constants
-- ---------------------------------------------------------------------------
create or replace function private.provider_commission_bps()
returns int language sql immutable set search_path = '' as $$ select 1000 $$;

create or replace function private.refund_auto_notice()
returns interval language sql immutable set search_path = '' as $$ select interval '24 hours' $$;

-- ---------------------------------------------------------------------------
-- cancel_booking: records who cancelled and opens a refund for paid visits.
-- ---------------------------------------------------------------------------
drop function if exists public.cancel_booking(uuid);

create or replace function public.cancel_booking(p_appointment_id uuid, p_reason text default null)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.appointments;
  v_by text;
  v_policy text;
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

  v_by := case when v_row.user_id = v_uid then 'patient' else 'provider' end;

  update public.appointments set status = 'cancelled', cancelled_by = v_by
  where id = v_row.id
  returning * into v_row;

  if v_row.payment_status = 'paid' and coalesce(v_row.price_kobo, 0) > 0 then
    v_policy := case
      when v_by = 'provider' or v_row.scheduled_at - now() >= private.refund_auto_notice() then 'auto'
      else 'review'
    end;
    insert into public.booking_refunds (
      appointment_id, user_id, provider_id, amount_kobo, reason, policy, status, decided_at
    ) values (
      v_row.id, v_row.user_id, v_row.provider_id, v_row.price_kobo,
      nullif(btrim(coalesce(p_reason, '')), ''), v_policy,
      case when v_policy = 'auto' then 'approved' else 'requested' end,
      case when v_policy = 'auto' then now() end
    )
    on conflict (appointment_id) do nothing;
  end if;

  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- decide_refund: doctor approves or rejects a late-cancellation refund.
-- ---------------------------------------------------------------------------
create or replace function public.decide_refund(p_refund_id uuid, p_approve boolean)
returns public.booking_refunds
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.booking_refunds;
begin
  select * into v_row from public.booking_refunds
  where id = p_refund_id
    and provider_id in (select private.current_provider_ids())
  for update;
  if not found then
    raise exception 'Refund request not found' using errcode = '42501';
  end if;
  if v_row.status <> 'requested' then
    raise exception 'This refund request has already been answered';
  end if;

  update public.booking_refunds
  set status = case when p_approve then 'approved' else 'rejected' end, decided_at = now()
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- mark_booking_outcome: credit the doctor's wallet for completed paid visits.
-- ---------------------------------------------------------------------------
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
  v_commission int;
  v_net int;
  v_inserted int;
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

  if p_status = 'completed' and v_row.payment_status = 'paid' and coalesce(v_row.price_kobo, 0) > 0 then
    v_commission := round(v_row.price_kobo * private.provider_commission_bps() / 10000.0)::int;
    v_net := v_row.price_kobo - v_commission;

    insert into public.provider_earnings (provider_id, appointment_id, gross_kobo, commission_kobo, net_kobo)
    values (v_row.provider_id, v_row.id, v_row.price_kobo, v_commission, v_net)
    on conflict (appointment_id) do nothing;
    get diagnostics v_inserted = row_count;

    if v_inserted > 0 then
      insert into public.provider_wallets (provider_id, balance_kobo, lifetime_earnings_kobo)
      values (v_row.provider_id, v_net, v_net)
      on conflict (provider_id) do update
        set balance_kobo = public.provider_wallets.balance_kobo + excluded.balance_kobo,
            lifetime_earnings_kobo = public.provider_wallets.lifetime_earnings_kobo + excluded.lifetime_earnings_kobo;
    end if;
  end if;

  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- fw_settle_booking_payment: idempotently records a verified payment.
-- A payment that lands after the booking was cancelled is refunded automatically.
-- ---------------------------------------------------------------------------
create or replace function public.fw_settle_booking_payment(
  p_reference text,
  p_flw_transaction_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.appointments;
begin
  select * into v_row from public.appointments where payment_reference = p_reference for update;
  if v_row.id is null then raise exception 'Unknown payment reference'; end if;

  if v_row.payment_status <> 'paid' then
    update public.appointments
    set payment_status = 'paid',
        paid_at = now(),
        flw_transaction_id = p_flw_transaction_id,
        status = case when status = 'awaiting_payment' then 'scheduled'::public.appointment_status else status end
    where id = v_row.id
    returning * into v_row;

    if v_row.status in ('cancelled', 'rejected') then
      insert into public.booking_refunds (
        appointment_id, user_id, provider_id, amount_kobo, reason, policy, status, decided_at
      ) values (
        v_row.id, v_row.user_id, v_row.provider_id, v_row.price_kobo,
        'Paid after the booking was cancelled', 'auto', 'approved', now()
      )
      on conflict (appointment_id) do nothing;
    end if;
  end if;

  return jsonb_build_object('status', v_row.status, 'payment_status', v_row.payment_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- fw_settle_refund: idempotent refund status update.
-- ---------------------------------------------------------------------------
create or replace function public.fw_settle_refund(
  p_refund_id uuid,
  p_status text,
  p_flw_refund_id bigint default null,
  p_reason text default null
)
returns public.booking_refunds
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.booking_refunds;
begin
  select * into v_row from public.booking_refunds where id = p_refund_id for update;
  if v_row.id is null then raise exception 'Unknown refund'; end if;
  if v_row.status in ('refunded', 'rejected') then return v_row; end if;

  if p_status = 'refunded' then
    update public.booking_refunds
    set status = 'refunded', flw_refund_id = coalesce(p_flw_refund_id, flw_refund_id),
        failure_reason = null, completed_at = now()
    where id = v_row.id
    returning * into v_row;
    update public.appointments set payment_status = 'refunded' where id = v_row.appointment_id;
  elsif p_status = 'processing' then
    update public.booking_refunds
    set status = 'processing', flw_refund_id = coalesce(p_flw_refund_id, flw_refund_id)
    where id = v_row.id
    returning * into v_row;
  elsif p_status = 'failed' then
    update public.booking_refunds
    set status = 'failed', flw_refund_id = coalesce(p_flw_refund_id, flw_refund_id),
        failure_reason = p_reason, completed_at = now()
    where id = v_row.id
    returning * into v_row;
  else
    raise exception 'Invalid refund status %', p_status;
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- fw_begin_withdrawal: debit the doctor's wallet and create a pending payout.
-- ---------------------------------------------------------------------------
create or replace function public.fw_begin_withdrawal(
  p_user_id uuid,
  p_amount_kobo int,
  p_reference text
)
returns public.provider_withdrawals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider_id uuid;
  v_wallet public.provider_wallets;
  v_bank public.provider_bank_accounts;
  v_min int := 100000;
  v_row public.provider_withdrawals;
begin
  if p_amount_kobo is null or p_amount_kobo <= 0 then
    raise exception 'Enter a valid amount';
  end if;

  select id into v_provider_id from public.providers where user_id = p_user_id limit 1;
  if v_provider_id is null then raise exception 'Only doctors can withdraw'; end if;

  select * into v_bank from public.provider_bank_accounts where provider_id = v_provider_id;
  if v_bank.provider_id is null then raise exception 'Add a bank account before withdrawing'; end if;

  if p_amount_kobo < v_min then
    raise exception 'Minimum withdrawal is ₦%', to_char(v_min / 100.0, 'FM999,999,990');
  end if;

  select * into v_wallet from public.provider_wallets where provider_id = v_provider_id for update;
  if v_wallet.provider_id is null or p_amount_kobo > v_wallet.balance_kobo then
    raise exception 'Insufficient balance';
  end if;

  if exists (
    select 1 from public.provider_withdrawals
    where provider_id = v_provider_id and status in ('pending', 'processing')
      and created_at > now() - interval '2 minutes'
  ) then
    raise exception 'A withdrawal is already in progress. Please wait a moment.';
  end if;

  update public.provider_wallets
  set balance_kobo = balance_kobo - p_amount_kobo
  where provider_id = v_provider_id;

  insert into public.provider_withdrawals (
    reference, provider_id, amount_kobo, bank_code, bank_name, account_number, account_name
  ) values (
    p_reference, v_provider_id, p_amount_kobo,
    v_bank.bank_code, v_bank.bank_name, v_bank.account_number, v_bank.account_name
  )
  returning * into v_row;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- fw_settle_withdrawal: idempotent status update; restores balance on failure.
-- ---------------------------------------------------------------------------
create or replace function public.fw_settle_withdrawal(
  p_reference text,
  p_status text,
  p_flw_transfer_id bigint default null,
  p_reason text default null
)
returns public.provider_withdrawals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.provider_withdrawals;
begin
  select * into v_row from public.provider_withdrawals where reference = p_reference for update;
  if v_row.id is null then raise exception 'Unknown withdrawal reference'; end if;
  if v_row.status in ('successful', 'failed') then return v_row; end if;

  if p_status = 'successful' then
    update public.provider_withdrawals
    set status = 'successful', flw_transfer_id = coalesce(p_flw_transfer_id, flw_transfer_id),
        completed_at = now()
    where id = v_row.id
    returning * into v_row;
  elsif p_status = 'failed' then
    update public.provider_wallets
    set balance_kobo = balance_kobo + v_row.amount_kobo
    where provider_id = v_row.provider_id;
    update public.provider_withdrawals
    set status = 'failed', flw_transfer_id = coalesce(p_flw_transfer_id, flw_transfer_id),
        failure_reason = p_reason, completed_at = now()
    where id = v_row.id
    returning * into v_row;
  elsif p_status = 'processing' then
    update public.provider_withdrawals
    set status = 'processing', flw_transfer_id = coalesce(p_flw_transfer_id, flw_transfer_id)
    where id = v_row.id
    returning * into v_row;
  else
    raise exception 'Invalid payout status %', p_status;
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.cancel_booking(uuid, text) from public, anon;
revoke all on function public.decide_refund(uuid, boolean) from public, anon;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.decide_refund(uuid, boolean) to authenticated;

revoke all on function public.fw_settle_booking_payment(text, bigint) from public, anon, authenticated;
revoke all on function public.fw_settle_refund(uuid, text, bigint, text) from public, anon, authenticated;
revoke all on function public.fw_begin_withdrawal(uuid, int, text) from public, anon, authenticated;
revoke all on function public.fw_settle_withdrawal(text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.fw_settle_booking_payment(text, bigint) to service_role;
grant execute on function public.fw_settle_refund(uuid, text, bigint, text) to service_role;
grant execute on function public.fw_begin_withdrawal(uuid, int, text) to service_role;
grant execute on function public.fw_settle_withdrawal(text, text, bigint, text) to service_role;
