-- Gate doctor <-> mother chat until payment is confirmed, and include old row
-- values on Realtime UPDATEs for appointments so clients can detect real status changes.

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
      and a.status in ('scheduled', 'completed')
      and a.payment_status = 'paid'
  );
$$;

alter table public.appointments replica identity full;
