import { cookies } from "next/headers";
import { serviceRoleClient } from "@/lib/admin";
import { bindingCookie, browserLabel, challenge, cookieOptions, digest, json, originOk, QR_TTL, randomSecret, validSecret } from "@/lib/qr-login";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!originOk(req)) return json({ error: "forbidden" }, 403);
  try {
    const admin = serviceRoleClient();
    const cookieStore = await cookies();
    const prev = cookieStore.get(bindingCookie)?.value;
    if (validSecret(prev)) await admin.from("web_qr_login_sessions").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("browser_binding_hash", digest(prev)).in("status", ["pending", "approved"]);
    const token = randomSecret(), binding = randomSecret(), code = challenge();
    const ua = (req.headers.get("user-agent") || "").slice(0, 512);
    const { browser, os } = browserLabel(ua);
    const ip = (req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim().slice(0, 128);
    // Atomic per-IP limit and insert, enforced at the database.
    const { data, error } = await admin.rpc("halapp_qr_start_v2", { p_token_hash: digest(token), p_binding_hash: digest(binding), p_code: code, p_ip_hash: digest(ip), p_browser: browser, p_os: os });
    if (error || data !== true) return json({ error: "try_later" }, 429);
    const response = json({ token, code, expiresIn: QR_TTL });
    response.cookies.set(bindingCookie, binding, cookieOptions);
    return response;
  } catch { return json({ error: "unavailable" }, 503); }
}
