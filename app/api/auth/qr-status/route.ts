import { cookies } from "next/headers";
import { serviceRoleClient, supabaseServer } from "@/lib/admin";
import { json } from "@/lib/qr-login";
export const dynamic = "force-dynamic";
export async function GET() {
  const jar = await cookies();
  const id = jar.get("halapp_web_qr_session")?.value;
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) return json({ active: true });
  try {
    const sb = await supabaseServer();
    const { data: { user } } = await sb.auth.getUser();
    const clear = (active: boolean) => {
      const res = json({active});
      res.cookies.set("halapp_web_qr_session", "", { path: "/", maxAge: 0, secure:true, httpOnly:true, sameSite:"lax" });
      return res;
    };
    if (!user) return clear(false);
    const { data, error } = await serviceRoleClient().from("web_qr_login_sessions").select("status,auth_session_id").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (error) return json({ error: "unavailable" }, 503);
    if (!data) return clear(true);
    const { data: auth } = await sb.auth.getSession();
    const token = auth.session?.access_token;
    if (!token) return clear(true);
    const sid = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).session_id;
    if (data.auth_session_id !== sid) return clear(true);
    if (data.status !== "used") return clear(false);
    return json({ active: true });
  } catch { return json({ error: "unavailable" }, 503); }
}
