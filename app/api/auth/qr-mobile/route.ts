import { serviceRoleClient } from "@/lib/admin";
import { digest, eligibleUser, json, validSecret } from "@/lib/qr-login";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const bearer = req.headers.get("authorization");
    if (!bearer?.startsWith("Bearer ")) return json({ error: "login_required" }, 401);
    const admin = serviceRoleClient();
    const jwt = bearer.slice(7);
    const { data: { user }, error } = await admin.auth.getUser(jwt);
    if (error || !user) return json({ error: "login_required" }, 401);
    // Use claims only after Auth has verified the JWT signature.
    const sid = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")).session_id;
    if (typeof sid !== "string" || !/^[a-f0-9-]{36}$/i.test(sid)) return json({error:"login_required"},401);
    const {data: active, error: sessionError} = await admin.rpc("halapp_qr_mobile_session_active", {p_user:user.id,p_session:sid});
    if (sessionError || active !== true) return json({error:"login_required"},401);
    const body = await req.json().catch(() => null);
    if (!body || !validSecret(body.token) || !["inspect", "approve"].includes(body.action)) return json({ error: "invalid_qr" }, 400);
    const eligible = await eligibleUser(user.id);
    if (!eligible) return json({ error: "verified_email_required" }, 403);
    if (body.action === "inspect") {
      const { data: row, error: readError } = await admin.from("web_qr_login_sessions").select("browser,os").eq("token", digest(body.token)).eq("status", "pending").not("browser_binding_hash", "is", null).lt("approval_attempts", 5).gt("expires_at", new Date().toISOString()).maybeSingle();
      if (readError || !row) return json({ error: "expired" }, 410);
      return json({ browser: row.browser, os: row.os, requiresSms: eligible.method === "sms" });
    }
    if (typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) return json({error:"wrong_code"},400);
    const {data: result,error: approvalError} = await admin.rpc("halapp_qr_approve_v3",{p_token_hash:digest(body.token),p_code:body.code,p_user:user.id,p_session:sid,p_method:eligible.method});
    if (approvalError) return json({error:"unavailable"},503);
    if (result !== "approved") return json({error:result==="wrong_code"?"wrong_code":"expired"},result==="wrong_code"?400:410);
    return json({ ok: true, requiresSms: eligible.method === "sms" });
  } catch { return json({ error: "unavailable" }, 503); }
}
