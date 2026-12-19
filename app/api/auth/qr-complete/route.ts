import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { serviceRoleClient } from "@/lib/admin";
import { bindingCookie, digest, eligibleUser, json, originOk, validSecret } from "@/lib/qr-login";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!originOk(req)) return json({ error: "forbidden" }, 403);
  try {
    const cookieStore = await cookies();
    const binding = cookieStore.get(bindingCookie)?.value;
    const body = await req.json().catch(() => null);
    if (!validSecret(binding) || !validSecret(body?.token)) return json({ error: "invalid_qr" }, 400);
    const admin = serviceRoleClient();
    // Compare-and-swap: both independent secrets, one unexpired approval, one winner.
    const { data: row, error } = await admin.from("web_qr_login_sessions").update({ status: "used", used_at: new Date().toISOString(), last_seen_at: new Date().toISOString() }).eq("token", digest(body.token)).eq("browser_binding_hash", digest(binding)).eq("status", "approved").gt("expires_at", new Date().toISOString()).select("id,user_id,browser,os").maybeSingle();
    if (error) return json({ error: "unavailable" }, 503);
    if (!row) return json({ pending: true }, 202);
    const fail = async () => {
      await admin.from("web_qr_login_sessions").update({ status: "revoked" }).eq("id", row.id);
      return json({ error: "login_failed" }, 403);
    };
    const user = row.user_id && await eligibleUser(row.user_id);
    if (!user?.email) return fail();
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: user.email });
    if (linkError || link.user?.id !== user.id || !link.properties.hashed_token) return fail();
    const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: { getAll: () => cookieStore.getAll(), setAll: items => items.forEach(item => cookieStore.set(item.name, item.value, item.options)) }
    });
    const { data: auth, error: authError } = await sb.auth.verifyOtp({ type: "email", token_hash: link.properties.hashed_token });
    if (authError || auth.user?.id !== user.id || !auth.session) { if (auth.session) await sb.auth.signOut({scope:"local"}); return fail(); }
    // Never persist bearer credentials. The UUID identifies only this new auth session.
    const jwt = JSON.parse(Buffer.from(auth.session.access_token.split(".")[1], "base64url").toString("utf8"));
    const sid = jwt.session_id;
    if (typeof sid !== "string" || !/^[a-f0-9-]{36}$/i.test(sid)) { await sb.auth.signOut({ scope: "local" }); return fail(); }
    const { error: saved } = await admin.from("web_qr_login_sessions").update({ auth_session_id: sid, browser_binding_hash: null, challenge_code: null }).eq("id", row.id).eq("status", "used").select("id").single();
    if (saved) { await sb.auth.signOut({ scope: "local" }); return fail(); }
    await admin.from("notifications").insert({ user_id: user.id, type: "security", title: "Yeni web oturumu", body: `HalApp Web · ${row.browser} / ${row.os}`, is_read: false, data: { kind: "web_login", session_id: row.id }, metadata: { source: "qr_login" } });
    const response = json({ ok: true });
    response.cookies.set(bindingCookie, "", { path: "/api/auth", maxAge: 0, secure: true, httpOnly: true, sameSite: "strict" });
    response.cookies.set("halapp_web_qr_session", row.id, { path: "/", maxAge: 60 * 60 * 24 * 30, secure: true, httpOnly: true, sameSite: "lax" });
    return response;
  } catch { return json({ error: "unavailable" }, 503); }
}
