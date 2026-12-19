-- Jalankan di SQL Editor Supabase SETELAH akun admin dibuat, cukup sekali.
-- Setelah itu ubah lewat /admin/pengaturan: menjalankan ulang file ini menimpa pengaturan di sana.
-- ASUMSI: 3 bay, Senin-Sabtu 08.00-17.00. Ganti keempat angka di bawah sesuai bengkelmu.
do $$
declare
  v_bay_count  integer    := 3;
  v_open_hour  smallint   := 8;
  v_close_hour smallint   := 17;
  v_open_days  smallint[] := '{1,2,3,4,5,6}'; -- 0 = Minggu, 6 = Sabtu
  v_owner uuid;
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Harus ada tepat satu akun di Authentication > Users, yaitu akun admin.';
  end if;
  select id into v_owner from auth.users;

  insert into public.settings (owner_id, bay_count) values (v_owner, v_bay_count)
  on conflict ((true)) do update set bay_count = excluded.bay_count;

  insert into public.opening_hours (owner_id, weekday, is_open, open_hour, close_hour)
  select v_owner, d, d = any (v_open_days), v_open_hour, v_close_hour
  from generate_series(0, 6) d
  on conflict (owner_id, weekday) do update
    set is_open = excluded.is_open, open_hour = excluded.open_hour, close_hour = excluded.close_hour;
end;
$$;
