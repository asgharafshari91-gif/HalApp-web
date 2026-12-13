import type { Plus, Panel } from "../trader/analysis";
// Only aggregate numbers and a fixed topic leave the server. No free text or member fields.
export async function comment(
  d: Plus,
  question: string,
  reserve: () => Promise<boolean>,
  sellers: number,
): Promise<Panel[]> {
  const key = process.env.OPENAI_API_KEY,
    model = process.env.HALAPP_ANALYST_MODEL;
  if (
    !key ||
    !model ||
    process.env.HALAPP_ANALYST_ENABLED !== "1" ||
    !question.trim() ||
    !d.product ||
    !Number.isFinite(d.accounts) ||
    d.accounts < 5
  )
    return [];
  const topic = /talep|ilgi|alım/i.test(question)
    ? "talep"
    : /fiyat|satış/i.test(question)
      ? "fiyat"
      : /ihrac|ülke/i.test(question)
        ? "ihracat"
        : "genel";
  const p = d.prices?.find(
    (x) => x.prod === d.product && sellers >= 5 && x.n >= 5 && x.unit === "kg",
  );
  const supply = d.supply?.find((x) => x.prod === d.product);
  if (!(await reserve().catch(() => false))) return [];
  const facts = {
    topic,
    days: d.days,
    views: d.total,
    previous: d.previous >= 5 ? d.previous : null,
    accounts: d.accounts,
    pricePerKgTRY: p ? { low: p.lo, median: p.med, high: p.hi } : null,
    offers: supply && supply.offers >= 5 ? supply.offers : null,
    requests: supply && supply.requests >= 5 ? supply.requests : null,
  };
  try {
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 400,
        instructions:
          "Seçili ürünün HalApp ilan verilerini Türkçe iki kısa cümleyle yorumla. Yalnızca verilen sayılara dayan. Görüntüleme satış değildir. Yatırım, fiyat tahmini, dış bilgi, yönlendirme veya bağlantı ekleme. Veri sınırlıysa belirt.",
        input: JSON.stringify(facts),
      }),
    });
    if (!r.ok) return [];
    const body = await r.json();
    const text = body.output
      ?.find((x: { type: string }) => x.type === "message")
      ?.content?.find((x: { type: string }) => x.type === "output_text")?.text;
    if (body.status === "completed" && typeof text === "string" && text.trim())
      return [
        {
          title: "Yapay zekâ yorumu",
          note: "Seçili ürünün toplu istatistiklerinden üretildi. Hatalı olabilir, kaynak rakamları kontrol et.",
          rows: [["Yorum", text.slice(0, 850)]],
        },
      ];
  } catch {}
  return [];
}
