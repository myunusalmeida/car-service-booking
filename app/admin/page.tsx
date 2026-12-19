"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "./use-admin";

type Status = "menunggu" | "dikonfirmasi" | "selesai" | "dibatalkan";
type Booking = {
  id: number;
  customer_name: string;
  car_type: string;
  phone: string;
  slot_start: string;
  status: Status;
};

const CANCEL = { to: "dibatalkan", label: "Batalkan", confirm: "Batalkan booking ini? Tidak bisa dikembalikan." } as const;
const ACTIONS: Record<Status, readonly { to: Status; label: string; confirm?: string }[]> = {
  menunggu: [{ to: "dikonfirmasi", label: "Konfirmasi" }, CANCEL],
  dikonfirmasi: [
    { to: "selesai", label: "Tandai selesai", confirm: "Tandai booking ini selesai? Tidak bisa dikembalikan." },
    CANCEL,
  ],
  selesai: [],
  dibatalkan: [],
};

const PAGE_SIZE = 50;
const timeZone = "Asia/Jakarta";
const dayFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone });
const hourFormat = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone });

export default function AdminPage() {
  const userId = useAdmin();
  const [past, setPast] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [result, setResult] = useState<{ past: boolean; rows: Booking[] | null } | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
    const startOfToday = `${today}T00:00:00+07:00`;
    const query = supabase.from("bookings").select("id, customer_name, car_type, phone, slot_start, status");
    // shortcut: API mengembalikan paling banyak 1000 baris, ganti ke range() kalau riwayat perlu dilihat lebih jauh.
    (past ? query.lt("slot_start", startOfToday) : query.gte("slot_start", startOfToday))
      .order("slot_start", { ascending: !past })
      .order("id")
      .limit(limit + 1)
      .then(({ data, error }) => {
        if (!stale) setResult({ past, rows: error ? null : data });
      });
    return () => {
      stale = true;
    };
  }, [userId, past, limit, reload]);

  if (!userId) return <p>Memeriksa login…</p>;

  function show(nextPast: boolean) {
    setPast(nextPast);
    setLimit(PAGE_SIZE);
    setActionError("");
  }

  async function changeStatus(booking: Booking, action: (typeof ACTIONS)[Status][number]) {
    const day = dayFormat.format(new Date(booking.slot_start));
    const hour = hourFormat.format(new Date(booking.slot_start));
    if (action.confirm && !window.confirm(`${booking.customer_name}, ${day} jam ${hour}\n\n${action.confirm}`)) return;

    setActionError("");
    setBusy(true);
    // Syarat status lama mencegah tab yang basi menghidupkan lagi booking yang sudah dibatalkan.
    const { data, error } = await supabase
      .from("bookings")
      .update({ status: action.to, updated_at: new Date().toISOString() })
      .eq("id", booking.id)
      .eq("status", booking.status)
      .select("id");
    setBusy(false);
    if (error) {
      setActionError(`Status booking ${booking.customer_name} belum berubah. Periksa koneksi, lalu coba lagi.`);
      return;
    }
    if (data.length === 0) {
      setActionError(`Booking ${booking.customer_name} sudah diubah di tempat lain. Daftar sudah dimuat ulang.`);
    }
    setReload((n) => n + 1);
  }

  const rows = result?.past === past ? result.rows : undefined;
  const days = new Map<string, Booking[]>();
  for (const booking of rows?.slice(0, limit) ?? []) {
    const day = dayFormat.format(new Date(booking.slot_start));
    days.set(day, [...(days.get(day) ?? []), booking]);
  }

  return (
    <>
      <div className="admin-bar">
        <h1>Daftar booking</h1>
        <nav>
          <Link className="plain" href="/admin/pengaturan">Pengaturan</Link>
          <button className="plain" onClick={() => supabase.auth.signOut({ scope: "local" })}>Keluar</button>
        </nav>
      </div>
      <div className="views">
        <button aria-pressed={!past} onClick={() => show(false)}>Hari ini dan mendatang</button>
        <button aria-pressed={past} onClick={() => show(true)}>Sebelumnya</button>
      </div>

      <p className="error notice" role="alert">{actionError}</p>

      {rows === undefined ? (
        <p>Memuat booking…</p>
      ) : rows === null ? (
        <p className="error" role="alert">Daftar booking gagal dimuat. Periksa koneksi, lalu muat ulang halaman.</p>
      ) : rows.length === 0 ? (
        <p>{past ? "Belum ada booking sebelum hari ini." : "Belum ada booking untuk hari ini dan seterusnya."}</p>
      ) : (
        [...days].map(([day, bookings]) => (
          <section key={day} className="day">
            <h2>{day}</h2>
            <ul>
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <span className="time">{hourFormat.format(new Date(booking.slot_start))}</span>
                  <span className="who">
                    <strong>{booking.customer_name}</strong>
                    <span>{booking.car_type}</span>
                  </span>
                  <a href={`tel:${booking.phone}`}>{booking.phone}</a>
                  <span className={`status ${booking.status}`}>{booking.status}</span>
                  {ACTIONS[booking.status].length > 0 && (
                    <span className="actions">
                      {ACTIONS[booking.status].map((action) => (
                        <button
                          key={action.to}
                          className="plain"
                          disabled={busy}
                          aria-label={`${action.label} booking ${booking.customer_name}`}
                          onClick={() => changeStatus(booking, action)}
                        >
                          {action.label}
                        </button>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {rows && rows.length > limit && (
        <button className="plain" onClick={() => setLimit(limit + PAGE_SIZE)}>Tampilkan lebih banyak</button>
      )}
    </>
  );
}
