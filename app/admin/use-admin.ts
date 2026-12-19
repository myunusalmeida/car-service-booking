import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/** Id admin yang login, atau null sambil mengalihkan ke halaman login. */
export function useAdmin() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  // Pengalihan ini hanya tampilan. Yang melindungi data adalah RLS di database.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      if (!session) router.replace("/admin/login");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  return userId;
}
