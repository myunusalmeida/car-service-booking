"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setSending(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    if (!error) {
      router.replace("/admin");
      return;
    }
    setSending(false);
    setError(
      error.code === "invalid_credentials"
        ? "Email atau password salah."
        : "Belum bisa masuk. Periksa koneksi internet, lalu coba lagi.",
    );
  }

  return (
    // method="post" menjaga password tidak masuk URL kalau form terkirim sebelum JavaScript siap.
    <form className="login" method="post" onSubmit={submit}>
      <h1>Masuk admin</h1>
      <label className="field">
        Email
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label className="field">
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <p className="error" role="alert">{error}</p>
      <button className="submit" disabled={sending}>{sending ? "Memeriksa…" : "Masuk"}</button>
    </form>
  );
}
