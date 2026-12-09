-- Create customer profiles for auth users who existed before the profile trigger was installed.
insert into public.profiles (id, full_name)
select auth_user.id, coalesce(auth_user.raw_user_meta_data ->> 'full_name', '')
from auth.users as auth_user
left join public.profiles as profile on profile.id = auth_user.id
where profile.id is null
on conflict (id) do nothing;
