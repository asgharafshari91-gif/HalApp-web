import { createClient } from "@supabase/supabase-js";
import { words } from "../research/report";
export const maxDuration = 60;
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
  if (!RESEND_API_KEY?.trim() && !REPORT_FROM?.trim())
    return new Response(null, { status: 204 });
  if (
    !NEXT_PUBLIC_SUPABASE_URL ||
    !RESEND_API_KEY?.trim() ||
    !REPORT_FROM?.trim() ||
    !SUPABASE_SERVICE_ROLE_KEY
  )
    return new Response(null, { status: 503 });
  const sb = createClient(
    NEXT_PUBLIC_SUPABASE_URL!,
    SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  );
  const { data, error } = await sb.rpc("halapp_digest_batch");
  if (error) return new Response(null, { status: 500 });
  if (!data?.prices?.length)
    return Response.json({ accepted: 0, reason: "no_prices" });
  let accepted = 0;
  const until = Date.now() + 40000;
  while (Date.now() < until) {
    const claim = await sb.rpc("halapp_mail_claim");
    if (claim.error || !claim.data?.batch)
      return Response.json(
        { accepted, reason: "claim_failed" },
        { status: 503 },
      );
    const { batch, recipients } = claim.data;
    if (!recipients.length) return Response.json({ accepted });
    const messages = recipients.map(
      (m: { period: number; lang: string; email: string }) => {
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

        const replyTo = process.env.REPORT_REPLY_TO?.trim();
        return {
          from: REPORT_FROM,
          to: [m.email],
          ...(replyTo && !/[\r\n]/.test(replyTo) ? { reply_to: replyTo } : {}),
          subject: title,
          text,
        };
      },
    );
    const body = JSON.stringify(messages);
    let outcome = "unknown";
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + RESEND_API_KEY,
            "Content-Type": "application/json",
            "Idempotency-Key": "halapp-" + batch,
          },
          body,
          signal: AbortSignal.timeout(3500),
        });
        if (res.ok) {
          const result = await res.json();
          if (
            Array.isArray(result?.data) &&
            result.data.length === messages.length &&
            result.data.every((x: { id?: string }) => x?.id)
          )
            outcome = "accepted";
          break;
        }
        if (res.status < 500 && res.status !== 429 && res.status !== 408) {
          outcome = "rejected";
          break;
        }
      } catch {}
      if (i < 2) await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
    const finish = await sb.rpc("halapp_mail_finish", {
      ticket: batch,
      outcome,
    });
    if (
      finish.error ||
      finish.data !== messages.length ||
      outcome !== "accepted"
    ) {
      console.warn(
        JSON.stringify({
          service: "digest",
          batch,
          outcome,
          recorded: finish.data === messages.length,
        }),
      );
      return Response.json(
        { accepted, reason: "check_batch" },
        { status: 502 },
      );
    }
    accepted += messages.length;
    if (messages.length < 100) return Response.json({ accepted });
    await new Promise((r) => setTimeout(r, 600));
  }
  return Response.json({ accepted, reason: "time_limit" }, { status: 503 });
}
