-- Hanya untuk database lokal yang sudah disiapkan dengan setup-bengkel.sql:
-- psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f supabase/tests/booking.sql
begin;

create function pg_temp.fails(p_sql text, p_message text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    assert sqlerrm like '%' || p_message || '%', format('%s: pesan salah: %s', p_sql, sqlerrm);
    return;
  end;
  raise exception 'Seharusnya gagal: %', p_sql;
end;
$$;

delete from public.bookings;
update public.settings set bay_count = 2;
update public.opening_hours set is_open = weekday <> 0, open_hour = 8, close_hour = 17;

-- 2099-01-05 adalah Senin, 2099-01-04 adalah Minggu.
set local role anon;
do $$
begin
  assert (select array_agg(hour) from public.available_slots('2099-01-05')) = '{8,9,10,11,12,13,14,15,16}', 'jam buka';
  assert not exists (select from public.available_slots('2099-01-04')), 'hari tutup';
  assert not exists (select from public.available_slots('2020-01-06')), 'tanggal lewat';

  perform public.create_booking(' Budi ', 'Avanza', '0812-3456-7890', '2099-01-05', 10);
  assert (select remaining from public.available_slots('2099-01-05') where hour = 10) = 1, 'sisa 1';
  perform public.create_booking('Sari', 'Brio', '+6281234567891', '2099-01-05', 10);
  assert (select remaining from public.available_slots('2099-01-05') where hour = 10) = 0, 'penuh';
  assert (select remaining from public.available_slots('2099-01-05') where hour = 11) = 2, 'jam lain tetap kosong';

  perform pg_temp.fails($q$select public.create_booking('A','B','081234567890','2099-01-05',10)$q$, 'SLOT_FULL');
  perform pg_temp.fails($q$select public.create_booking('A','B','081234567890','2099-01-05',17)$q$, 'SLOT_UNAVAILABLE');
  perform pg_temp.fails($q$select public.create_booking('A','B','081234567890','2099-01-04',10)$q$, 'SLOT_UNAVAILABLE');
  perform pg_temp.fails($q$select public.create_booking('A','B','081234567890','2020-01-06',10)$q$, 'SLOT_UNAVAILABLE');
  perform pg_temp.fails($q$select public.create_booking('A','B','081234567890','infinity',10)$q$, 'SLOT_UNAVAILABLE');
  perform pg_temp.fails($q$select public.create_booking('  ','B','081234567890','2099-01-05',11)$q$, 'customer_name');
  perform pg_temp.fails($q$select public.create_booking('A','','081234567890','2099-01-05',11)$q$, 'car_type');
  perform pg_temp.fails($q$select public.create_booking('A','B','abc','2099-01-05',11)$q$, 'phone');

  perform pg_temp.fails('select * from public.bookings', 'permission denied');
  perform pg_temp.fails('select * from public.settings', 'permission denied');
  perform pg_temp.fails('delete from public.bookings', 'permission denied');
end;
$$;
reset role;

do $$
begin
  assert (select count(*) from public.bookings
          where status = 'menunggu' and owner_id = (select owner_id from public.settings)) = 2, 'status dan pemilik';
  assert exists (select from public.bookings where customer_name = 'Budi' and phone = '081234567890'
                 and slot_start = '2099-01-05 10:00+07'), 'data dirapikan dan zona waktu benar';
  update public.bookings set status = 'dibatalkan' where customer_name = 'Budi';
  assert (select remaining from public.available_slots('2099-01-05') where hour = 10) = 1, 'batal mengosongkan slot';
end;
$$;

-- Pengguna login yang bukan pemilik tidak melihat apa pun, pemilik melihat semua.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000000"}';
do $$ begin assert (select count(*) from public.bookings) = 0, 'RLS bukan pemilik'; end; $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', owner_id)::text, true) from public.settings;
set local role authenticated;
do $$ begin assert (select count(*) from public.bookings) = 2, 'RLS pemilik'; end; $$;

rollback;
\echo SEMUA UJI LULUS
