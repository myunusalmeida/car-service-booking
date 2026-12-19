-- KHUSUS DATABASE LOKAL, jangan dijalankan di Supabase online: password di bawah terbaca siapa pun.
-- Login admin lokal: admin@bengkel.test / bengkel-lokal
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', '2889c66a-54f7-4e8f-9e06-26e54e27343b',
  'authenticated', 'authenticated', 'admin@bengkel.test',
  extensions.crypt('bengkel-lokal', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
)
on conflict (id) do update set
  instance_id = excluded.instance_id, aud = excluded.aud, role = excluded.role,
  email = excluded.email, encrypted_password = excluded.encrypted_password,
  email_confirmed_at = excluded.email_confirmed_at,
  raw_app_meta_data = excluded.raw_app_meta_data, raw_user_meta_data = excluded.raw_user_meta_data,
  created_at = excluded.created_at, updated_at = excluded.updated_at,
  confirmation_token = '', recovery_token = '', email_change_token_new = '', email_change = '';

insert into auth.identities (provider_id, user_id, provider, identity_data, created_at, updated_at)
values (
  '2889c66a-54f7-4e8f-9e06-26e54e27343b', '2889c66a-54f7-4e8f-9e06-26e54e27343b', 'email',
  '{"sub":"2889c66a-54f7-4e8f-9e06-26e54e27343b","email":"admin@bengkel.test","email_verified":true}', now(), now()
)
on conflict (provider_id, provider) do nothing;
