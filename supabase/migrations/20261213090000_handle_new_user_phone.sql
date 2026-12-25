-- Persist phone from auth user metadata on signup (phone + password flow).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'mother'),
    nullif(new.raw_user_meta_data->>'phone', '')
  );
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.emergency_profiles (user_id) values (new.id);
  return new;
end;
$$;
