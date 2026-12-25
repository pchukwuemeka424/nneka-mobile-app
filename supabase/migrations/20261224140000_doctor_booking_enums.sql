-- Doctor booking lifecycle values. Kept separate: new enum values cannot be
-- used in the same transaction that adds them.

alter type public.appointment_status add value if not exists 'requested';
alter type public.appointment_status add value if not exists 'awaiting_payment';
alter type public.appointment_status add value if not exists 'rejected';

do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_status' and typnamespace = 'public'::regnamespace) then
    create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'refunded');
  end if;
end;
$$;
