"use client";
import { useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
export default function WebSessionGuard() {
  useEffect(() => {
    let alive = true;
    async function checkSession() {
      try {
        const res = await fetch("/api/auth/qr-status", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = await res.json();
        if (alive && data.active === false) {
          await supabase.auth.signOut({ scope: "local" });
          window.location.replace("/auth?reason=web_session_revoked");
        }
      } catch { /* do not log out for connectivity failures */ }
    }
    checkSession();
    const timer = window.setInterval(checkSession, 15000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);
  return null;
}
