import { createClient } from "@supabase/supabase-js";
import { words } from "../research/report";
export async function GET(req: Request) {
  const {
    CRON_SECRET,
    RESEND_API_KEY,
    REPORT_FROM,
    SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SUPABASE_URL,
  } = process.env;
  if (!CRON_SECRET) return new Response(null, { status: 204 });
  if (req.headers.get("authorization") !== "Bearer " + CRON_SECRET)
    return new Response(null, { status: 401 });
  if (!RESEND_API_KEY || !REPORT_FROM || !SUPABASE_SERVICE_ROLE_KEY)
    return new Response(null, { status: 503 });
  const sb = createClient(
    NEXT_PUBLIC_SUPABASE_URL!,
    SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  );
  const { data, error } = await sb.rpc("halapp_digest_batch");
  if (error) return new Response(null, { status: 500 });
  let sent = 0,
    failed = 0;
  if (data.prices?.length)
    for (const m of data.recipients ?? []) {
      const t = words(m.lang),
        title = "HalApp · " + t[m.period === 1 ? 1 : m.period === 7 ? 2 : 3];
      const text = [
        title,
        data.prices[0].day,
        t[22],
        ...data.prices.map(
          (p: Record<string, string>) =>
            p.prod +
            " · " +
            p.med +
            " TRY/" +
            p.unit +
            " · " +
            t[19] +
            " " +
            (p["past" + m.period] ?? "—"),
        ),
        "https://halapp.app/signals",
        "HalApp · " +
          {
            en: "Manage email preferences",
            tr: "E-posta tercihlerini yönet",
            ar: "إدارة البريد الإلكتروني",
            ru: "Управление рассылкой",
          }[m.lang as "tr"] +
          " → https://halapp.app/signals#reports",
      ].join("\n");
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + RESEND_API_KEY,
            "Content-Type": "application/json",
            "Idempotency-Key": "halapp-" + m.uid + "-" + data.prices[0].day,
          },
          body: JSON.stringify({
            from: REPORT_FROM,
            to: [m.email],
            subject: title,
            text,
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) {
          failed++;
          if (res.status === 429) break;
          continue;
        }
        if ((await sb.rpc("halapp_digest_batch", { done: m.uid })).error)
          failed++;
        else sent++;
      } catch {
        failed++;
      }
      await new Promise((resolve) => setTimeout(resolve, 540));
    }
  return Response.json({ sent, failed }, { status: failed ? 502 : 200 });
}
