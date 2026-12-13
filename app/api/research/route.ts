import type { Research } from "./desk";
import { comment } from "./analyst";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { scenario, panels, calcLabels, forms } from "./desk";
import { table, pdf, excel } from "./report";
const schema = z.object({
  days: z.union([z.literal(1), z.literal(7), z.literal(30)]),
  product: z.string().max(150),
  city: z.string().max(160),
  source: z.enum(["", "gps", "ip"]),
  question: z.string().max(180).default(""),
  lang: z.enum(["tr", "ru", "ar", "en"]).default("tr"),
  company: z.string().max(42).default(""),
  brand: z.string().max(150000).default(""),
  format: z
    .enum(["json", "pdf", "xlsx", "calc", "mail", "cold", "quote"])
    .default("json"),
  values: z.record(z.string(), z.string().max(220)).default({}),
});
async function handle(req: Request) {
  const token = req.headers.get("authorization");
  const err = (status: number) => new Response(null, { status });
  if (!token?.startsWith("Bearer ")) return err(401);
  const v = schema.safeParse(await req.json().catch(() => null));
  if (!v.success) return err(400);
  const {
    product,
    city,
    source,
    days,
    lang,
    company,
    brand,
    format,
    values,
    question,
  } = v.data;
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const mail = !!(
    process.env.RESEND_API_KEY?.trim() &&
    process.env.REPORT_FROM?.trim() &&
    process.env.CRON_SECRET &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const headers = { "Cache-Control": "private,no-store" };
  if (format === "mail") {
    if (!mail && values.period !== "0") return err(503);
    const x = await sb.rpc("halapp_mail_pref", {
      freq: Number(values.period),
      locale: lang,
    });
    return x.error ? err(400) : Response.json({ ok: true }, { headers });
  }
  if (format === "cold" || format === "quote") {
    const x = await sb.rpc("halapp_record", { kind: format, p: values });
    return x.error ? err(400) : Response.json({ ok: true }, { headers });
  }
  const { data: a, error } = await sb.rpc("halapp_research", { item: product });
  if (error || !a) return err(403);
  if (format === "calc") {
    try {
      return Response.json({ result: scenario(values) }, { headers });
    } catch {
      return err(400);
    }
  }
  const { data: d } = await sb.rpc("halapp_pro", {
    product,
    city,
    days,
    source_filter: source,
  });
  if (!d?.at) return err(403);
  if (format === "json")
    return Response.json(
      {
        panels: [
          ...panels(d, a, question),
          ...(a.admin === true
            ? [
                {
                  title: "Yönetici · Servis bağlantıları",
                  note: "Yalnızca yapılandırma kontrol edilir. Gönderim ve API erişimi ayrıca doğrulanmalıdır.",
                  rows: [
                    [
                      "Analist anahtarı",
                      process.env.OPENAI_API_KEY?.trim() ? "Tanımlı" : "Eksik",
                    ],
                    [
                      "Analist modeli",
                      process.env.HALAPP_ANALYST_MODEL?.trim()
                        ? "Tanımlı"
                        : "Eksik",
                    ],
                    [
                      "Analist ayarı",
                      process.env.HALAPP_ANALYST_ENABLED === "1"
                        ? "Açık"
                        : "Kapalı",
                    ],
                    [
                      "E-posta anahtarı",
                      process.env.RESEND_API_KEY?.trim() ? "Tanımlı" : "Eksik",
                    ],
                    [
                      "Gönderici adresi",
                      process.env.REPORT_FROM?.trim() ? "Tanımlı" : "Eksik",
                    ],
                    [
                      "Zamanlanmış görev anahtarı",
                      process.env.CRON_SECRET?.trim() ? "Tanımlı" : "Eksik",
                    ],
                    [
                      "E-posta raporları",
                      mail ? "Yapılandırıldı" : "Kurulum bekliyor",
                    ],
                  ],
                },
              ]
            : []),
          ...(await comment(
            d,
            question,
            async () => {
              const slot = await sb.rpc("halapp_analyst_slot");
              return !slot.error && slot.data === true;
            },
            (a as Research).quality?.find(
              (x) => x.prod === d.product && x.unit === "kg",
            )?.sellers ?? 0,
          )),
        ],
        fields: calcLabels,
        forms: a.admin ? forms : undefined,
        mail,
        admin: a.admin,
        pref: a.pref,
      },
      { headers },
    );
  if (brand) {
    if (!brand.startsWith("data:image/png;base64,")) return err(400);
    const buf = Buffer.from(brand.slice(22), "base64");
    if (
      buf.length < 33 ||
      buf.readUInt32BE(0) !== 0x89504e47 ||
      buf.readUInt32BE(16) > 256 ||
      buf.readUInt32BE(20) > 256
    )
      return err(400);
  }
  const rows = table(d, a, lang, company);
  let bytes;
  try {
    bytes =
      format === "xlsx"
        ? excel(rows, lang === "ar")
        : pdf(rows, brand, lang === "ar");
  } catch {
    return err(400);
  }
  if (format === "pdf")
    await sb.rpc("halapp_usage", { feature_name: "pdf", item: product });
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...headers,
      "Content-Type":
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="HalApp-' + lang + "." + format + '"',
    },
  });
}

export async function POST(req: Request) {
  const start = Date.now();
  let status = 500;
  try {
    const response = await handle(req);
    status = response.status;
    response.headers.set("Server-Timing", "desk;dur=" + (Date.now() - start));
    return response;
  } finally {
    const ms = Date.now() - start;
    if (status >= 500 || ms > 3000)
      console.warn(JSON.stringify({ service: "market-research", status, ms }));
  }
}
