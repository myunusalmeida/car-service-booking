"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "../use-admin";

type Day = { id: number; weekday: number; is_open: boolean; open_hour: number; close_hour: number };

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const HOURS = Array.from({ length: 25 }, (_, hour) => hour);
const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}.00`;

export default function SettingsPage() {
  const userId = useAdmin();
  const [settingsId, setSettingsId] = useState<number | null>(null);
  const [bayCount, setBayCount] = useState("");
  const [days, setDays] = useState<Day[]>([]);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let stale = false;
    Promise.all([
      supabase.from("settings").select("id, bay_count").maybeSingle(),
      supabase.from("opening_hours").select("id, weekday, is_open, open_hour, close_hour").order("weekday"),
    ]).then(([settings, hours]) => {
      if (stale) return;
      if (settings.error || hours.error) {
        setLoadError("Pengaturan gagal dimuat. Periksa koneksi, lalu muat ulang halaman.");
      } else if (!settings.data || hours.data.length !== 7) {
        setLoadError("Data bengkel belum disiapkan. Jalankan supabase/setup-bengkel.sql, lalu muat ulang halaman.");
      } else {
        setSettingsId(settings.data.id);
        setBayCount(String(settings.data.bay_count));
        setDays([...hours.data.slice(1), hours.data[0]]);
      }
    });
    return () => {
      stale = true;
    };
  }, [userId]);

  if (!userId) return <p>Memeriksa login…</p>;

  function changeDay(id: number, change: Partial<Day>) {
    setDays(days.map((day) => (day.id === id ? { ...day, ...change } : day)));
    setSaved(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const invalid = days.find((day) => day.close_hour <= day.open_hour);
    if (invalid) {
      setError(`Jam tutup hari ${DAY_NAMES[invalid.weekday]} harus setelah jam buka.`);
      return;
    }

    setError("");
    setSaving(true);
    const results = await Promise.all([
      supabase.from("settings").update({ bay_count: Number(bayCount) }).eq("id", settingsId).select("id"),
      ...days.map(({ id, is_open, open_hour, close_hour }) =>
        supabase.from("opening_hours").update({ is_open, open_hour, close_hour }).eq("id", id).select("id"),
      ),
    ]);
    setSaving(false);
    if (results.some((result) => result.error || result.data.length === 0)) {
      setError("Pengaturan belum tersimpan semuanya. Periksa koneksi, lalu simpan lagi.");
      return;
    }
    setSaved(true);
  }

  return (
    <>
      <div className="admin-bar">
        <h1>Pengaturan bengkel</h1>
        <Link className="plain" href="/admin">Daftar booking</Link>
      </div>

      {loadError ? (
        <p className="error" role="alert">{loadError}</p>
      ) : settingsId === null ? (
        <p>Memuat pengaturan…</p>
      ) : (
        <form className="settings" onSubmit={save}>
          <label className="field">
            Jumlah bay
            <input
              type="number"
              min={1}
              step={1}
              required
              value={bayCount}
              onChange={(event) => {
                setBayCount(event.target.value);
                setSaved(false);
              }}
            />
          </label>

          <fieldset className="week">
            <legend>Jam operasional (WIB)</legend>
            {days.map((day) => {
              const name = DAY_NAMES[day.weekday];
              return (
                <div key={day.id} className="weekday">
                  <label>
                    <input
                      type="checkbox"
                      checked={day.is_open}
                      onChange={(event) => changeDay(day.id, { is_open: event.target.checked })}
                    />
                    {name}
                  </label>
                  {day.is_open ? (
                    <span>
                      <select
                        aria-label={`Jam buka ${name}`}
                        value={day.open_hour}
                        onChange={(event) => changeDay(day.id, { open_hour: Number(event.target.value) })}
                      >
                        {HOURS.slice(0, 24).map((hour) => <option key={hour} value={hour}>{formatHour(hour)}</option>)}
                      </select>{" "}
                      sampai{" "}
                      <select
                        aria-label={`Jam tutup ${name}`}
                        value={day.close_hour}
                        onChange={(event) => changeDay(day.id, { close_hour: Number(event.target.value) })}
                      >
                        {HOURS.slice(1).map((hour) => <option key={hour} value={hour}>{formatHour(hour)}</option>)}
                      </select>
                    </span>
                  ) : (
                    <span>Tutup</span>
                  )}
                </div>
              );
            })}
          </fieldset>

          <p>
            Servis terakhir dimulai 1 jam sebelum tutup. Booking yang sudah masuk tidak ikut berubah, jadi periksa
            daftar booking kalau Anda mengurangi bay atau menutup hari.
          </p>
          <p className="error" role="alert">{error}</p>
          <button className="submit" disabled={saving}>{saving ? "Menyimpan…" : "Simpan pengaturan"}</button>
          <p role="status">{saved && "Pengaturan tersimpan."}</p>
        </form>
      )}
    </>
  );
}
