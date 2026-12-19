import { connection } from "next/server";
import BookingForm from "./booking-form";

// Halaman menunggu server menentukan tanggal hari ini, tanpa tampilan sementara.
export const instant = false;

export default async function Home() {
  // Tanpa ini halaman dibuat saat build dan "hari ini" membeku di tanggal deploy.
  await connection();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <main>
      <BookingForm today={today} />
    </main>
  );
}
