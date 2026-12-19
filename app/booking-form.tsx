"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Slot = { hour: number; remaining: number };
type Booking = { name: string; car: string; phone: string; date: string; hour: number };

const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}.00`;
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" }).format(new Date(date));

const FAILED = "Booking belum terkirim. Periksa koneksi internet, lalu tekan tombol booking lagi.";
const ERRORS: Record<string, string> = {
  SLOT_FULL: "Jam itu baru saja penuh. Pilih jam lain.",
  SLOT_UNAVAILABLE: "Jam itu sudah tidak tersedia. Pilih jam lain.",
};

export default function BookingForm({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [hour, setHour] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] | null } | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [booked, setBooked] = useState<Booking | null>(null);

  const key = `${date}/${reload}`;
  const loading = loaded?.key !== key;

  useEffect(() => {
    if (!date) return;
    let stale = false;
    supabase.rpc("available_slots", { p_date: date }).then(({ data, error }) => {
      if (!stale) setLoaded({ key, slots: error ? null : data });
    });
    return () => {
      stale = true;
    };
  }, [date, key]);

  function refreshSlots() {
    setHour(null);
    setReload((n) => n + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hour === null) return;
    const form = new FormData(event.currentTarget);
    const booking: Booking = {
      name: String(form.get("name")).trim(),
      car: String(form.get("car")).trim(),
      phone: String(form.get("phone")).trim(),
      date,
      hour,
    };
    if (!booking.name || !booking.car) {
      setError("Nama dan jenis mobil wajib diisi.");
      return;
    }
    if (!/^\+?\d{8,15}$/.test(booking.phone.replace(/[\s().-]/g, ""))) {
      setError("Nomor telepon harus 8 sampai 15 angka, misalnya 0812 3456 7890.");
      return;
    }

    setError("");
    setSending(true);
    const { error } = await supabase.rpc("create_booking", {
      p_name: booking.name,
      p_car_type: booking.car,
      p_phone: booking.phone,
      p_date: date,
      p_hour: hour,
    });
    setSending(false);

    if (!error) {
      setBooked(booking);
      return;
    }
    setError(ERRORS[error.message] ?? FAILED);
    if (error.message in ERRORS) refreshSlots();
  }

  if (booked) {
    return (
      <section className="done">
        <h1 tabIndex={-1} ref={(heading) => heading?.focus()}>
          Booking diterima, menunggu konfirmasi
        </h1>
        <p>
          Kami akan menghubungi {booked.phone} untuk memastikan jadwal. Pembayaran dilakukan di bengkel.
        </p>
        <dl>
          <dt>Tanggal</dt>
          <dd>{formatDate(booked.date)}</dd>
          <dt>Jam</dt>
          <dd>{formatHour(booked.hour)} WIB</dd>
          <dt>Mobil</dt>
          <dd>{booked.car}</dd>
          <dt>Nama</dt>
          <dd>{booked.name}</dd>
        </dl>
      </section>
    );
  }

  const slots = loaded?.slots;

  return (
    <form className="booking" onSubmit={submit}>
      <header>
        <h1>Booking servis mobil</h1>
        <p>Pilih jam yang masih kosong. Kami akan menghubungi Anda untuk konfirmasi, dan pembayaran dilakukan di bengkel.</p>
      </header>

      <div className="schedule">
        <label className="field">
          Tanggal
          <input
            type="date"
            required
            min={today}
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setHour(null);
              setError("");
            }}
          />
        </label>

        <fieldset className="bays" aria-busy={Boolean(date) && loading}>
          <legend>Jam (WIB)</legend>
          {!date ? (
            <p className="note">Pilih tanggal untuk melihat jam yang kosong.</p>
          ) : loading ? (
            <p className="note">Memuat jam yang kosong…</p>
          ) : !slots ? (
            <p className="note">
              Jadwal gagal dimuat. <button type="button" onClick={refreshSlots}>Muat ulang jadwal</button>
            </p>
          ) : slots.length === 0 ? (
            <p className="note">Bengkel tutup di tanggal ini, atau semua jam servisnya sudah lewat. Pilih tanggal lain.</p>
          ) : (
            <div className="stalls">
              {slots.map((slot) => (
                <label key={slot.hour} className="stall">
                  <input
                    type="radio"
                    name="hour"
                    required
                    value={slot.hour}
                    checked={hour === slot.hour}
                    disabled={slot.remaining === 0}
                    onChange={() => setHour(slot.hour)}
                  />
                  <span className="time">{formatHour(slot.hour)}</span>
                  {slot.remaining === 0 ? <span className="full">Penuh</span> : <Car />}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </div>

      <div className="details">
        <label className="field">
          Nama
          <input name="name" required maxLength={100} autoComplete="name" />
        </label>
        <label className="field">
          Jenis mobil
          <input name="car" required maxLength={100} placeholder="Toyota Avanza 2019" />
        </label>
        <label className="field">
          Nomor telepon
          <input name="phone" type="tel" required maxLength={25} autoComplete="tel" placeholder="0812 3456 7890" />
        </label>
        <p className="error" role="alert">{error}</p>
        <button className="submit" disabled={sending}>
          {sending ? "Mengirim booking…" : hour === null ? "Booking" : `Booking jam ${formatHour(hour)}`}
        </button>
      </div>
    </form>
  );
}

function Car() {
  return (
    <svg className="car" viewBox="0 0 40 72" aria-hidden="true">
      <rect x="2" y="13" width="36" height="11" rx="3" fill="#16232b" />
      <rect x="2" y="50" width="36" height="11" rx="3" fill="#16232b" />
      <rect x="4" y="2" width="32" height="68" rx="10" fill="#1d4f91" />
      <path d="M8 25q12-7 24 0l-3 9H11z" fill="#cfe0ea" />
      <path d="M11 54h18l2 6q-11 4-22 0z" fill="#cfe0ea" />
    </svg>
  );
}
