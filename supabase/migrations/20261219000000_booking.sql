create table public.settings (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id),
  bay_count integer not null check (bay_count >= 1)
);
-- Satu bengkel, jadi hanya boleh ada satu baris pengaturan.
create unique index settings_single_row on public.settings ((true));

create table public.opening_hours (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id),
  weekday smallint not null check (weekday between 0 and 6),
  is_open boolean not null,
  open_hour smallint not null check (open_hour between 0 and 23),
  close_hour smallint not null check (close_hour between 1 and 24),
  unique (owner_id, weekday),
  check (close_hour > open_hour)
);

create table public.bookings (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users (id),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  car_type text not null check (char_length(car_type) between 1 and 100),
  phone text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  slot_start timestamptz not null check (extract(epoch from slot_start) % 3600 = 0),
  status text not null default 'menunggu'
    check (status in ('menunggu', 'dikonfirmasi', 'selesai', 'dibatalkan')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_slot_start on public.bookings (slot_start);

alter table public.settings enable row level security;
alter table public.opening_hours enable row level security;
alter table public.bookings enable row level security;

revoke all on public.settings, public.opening_hours, public.bookings from anon, authenticated;
grant select, update on public.settings, public.opening_hours, public.bookings to authenticated;

create policy "pemilik membaca" on public.settings for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "pemilik mengubah" on public.settings for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "pemilik membaca" on public.opening_hours for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "pemilik mengubah" on public.opening_hours for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "pemilik membaca" on public.bookings for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "pemilik mengubah" on public.bookings for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Jam buka yang belum lewat pada satu tanggal beserta sisa bay, tanpa data pribadi.
create function public.available_slots(p_date date)
returns table (hour integer, remaining integer)
language sql stable security definer set search_path = ''
as $$
  select h.hour, greatest(s.bay_count - count(b.id), 0)::integer
  from public.settings s
  join public.opening_hours o
    on o.owner_id = s.owner_id and o.is_open and o.weekday = extract(dow from p_date)
  cross join lateral generate_series(o.open_hour, o.close_hour - 1) as h(hour)
  cross join lateral (
    select (p_date + make_interval(hours => h.hour)) at time zone 'Asia/Jakarta' as starts_at
  ) t
  left join public.bookings b
    on b.slot_start = t.starts_at and b.status in ('menunggu', 'dikonfirmasi')
  where t.starts_at > now()
  group by h.hour, s.bay_count
  order by h.hour;
$$;

create function public.create_booking(
  p_name text, p_car_type text, p_phone text, p_date date, p_hour integer
) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_owner uuid;
  v_remaining integer;
begin
  -- Kunci ini membuat booking antre satu per satu, sehingga kapasitas tidak terlampaui.
  select owner_id into v_owner from public.settings for update;

  select a.remaining into v_remaining
  from public.available_slots(p_date) a where a.hour = p_hour;

  if v_remaining is null then
    raise exception 'SLOT_UNAVAILABLE';
  elsif v_remaining = 0 then
    raise exception 'SLOT_FULL';
  end if;

  insert into public.bookings (owner_id, customer_name, car_type, phone, slot_start)
  values (
    v_owner, btrim(p_name), btrim(p_car_type), regexp_replace(p_phone, '[\s().-]', '', 'g'),
    (p_date + make_interval(hours => p_hour)) at time zone 'Asia/Jakarta'
  );
end;
$$;

revoke execute on function public.available_slots(date) from public;
revoke execute on function public.create_booking(text, text, text, date, integer) from public;
grant execute on function public.available_slots(date) to anon, authenticated;
grant execute on function public.create_booking(text, text, text, date, integer) to anon, authenticated;
