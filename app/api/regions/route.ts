import { createClient } from "@supabase/supabase-js";
import { parseTrade, tradeURL, bursa, codes } from "./metrics";
import { baseEU, baseBursa } from "./snapshot";
const date = (s: string) => s.split("-").reverse().join(".");
const fmt = (n: number | null, d = 0) =>
  n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: d });
const age = (s: string) => Math.floor((Date.now() - Date.parse(s)) / 86400000);
const json = (x: unknown) =>
  Response.json(x, { headers: { "Cache-Control": "private, no-store" } });
async function get(url: string) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(9500),
    next: { revalidate: 21600 },
  } as RequestInit);
  if (!r.ok) throw Error();
  return r.json();
}
export async function POST(req: Request) {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return new Response(null, { status: 401 });
  const code = (await req.json().catch(() => null))?.code;
  if (
    typeof code !== "string" ||
    (!Object.hasOwn(codes, code) && !["bursa", "antalya"].includes(code))
  )
    return new Response(null, { status: 400 });
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await sb.rpc("halapp_research", { item: "" });
  if (error || !data) return new Response(null, { status: 403 });
  if (code === "antalya") {
    const day = String(new URL(req.url).searchParams.get("day") || "");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(age(day)) ||
      age(day) < -1 ||
      age(day) > 370 ||
      new Date(day).toISOString().slice(0, 10) !== day
    )
      return new Response(null, { status: 400 });
    const host = "https://gezipanel.antalya.bel.tr";
    try {
      const r = await fetch(host + "/Methods.aspx/GetGunlukHalFiyatPdf", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ tarih: day }),
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error();
      const pdf = (await r.json()).d;
      if (!pdf?.PdfUrl)
        return json({
          title: "Antalya · " + date(day),
          note: "Bu tarihte bülten bulunamadı. Önceki iş gününü deneyin.",
          rows: [],
        });
      if (
        pdf.PdfDate !== date(day) ||
        !/^\/Hal\/Uploads\/GunlukFiyatlar\/[a-z0-9_.-]+\.pdf$/i.test(pdf.PdfUrl)
      )
        throw Error();
      return json({
        title: "Antalya · " + date(day),
        note: "Antalya Büyükşehir Belediyesi · Günlük hal fiyatları",
        source: host + pdf.PdfUrl,
        rows: [],
      });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  let saved = false;
  if (code === "bursa") {
    const source =
      "https://bapi.bursa.bel.tr/apigateway/acikveri/hal-fiyatlari";
    let x;
    try {
      x = bursa(await get(source));
    } catch {
      saved = true;
      x = bursa(baseBursa);
    }
    return json({
      title: "Bursa · " + date(x.date),
      note:
        (saved ? "Kaydedilmiş bülten. " : "") +
        (age(x.date) > 3
          ? "Arşiv verisi. Güncel fiyat olarak kullanmayın. "
          : "") +
        "Bursa Büyükşehir Belediyesi · Meyve ve sebze fiyat aralığı. Birim adları standartlaştırıldı.",
      source,
      license: "https://acikyesil.bursa.bel.tr/license",
      rows: x.rows.map((t) => [
        t.p + " · " + t.cat,
        fmt(t.lo, 2) + " – " + fmt(t.hi, 2) + " TL/" + t.unit,
      ]),
    });
  }
  let x;
  try {
    x = parseTrade(await get(tradeURL(code)), code);
  } catch {
    saved = true;
    x = parseTrade(baseEU, code);
  }
  const r = x.series[0];
  const line = (v: typeof r) =>
    [
      v.kg === null ? "Miktar yok" : fmt(v.kg / 1000, 3) + " ton",
      v.eur === null ? "Tutar yok" : fmt(v.eur) + " €",
      v.price === null ? "—" : fmt(v.price, 3) + " €/kg",
    ].join(" · ");
  return json({
    title: x.product + " · " + code,
    note:
      (saved ? "Kaydedilmiş veri. " : "") +
      "Eurostat Comext DS-045409 · " +
      date(x.updated) +
      " güncellemesi. Türkiye’den AB’ye ithalat. €/kg toplam değerin net ağırlığa oranıdır. Satış teklifi değildir. Ülke satırları AB toplamına dahildir. Boş değerler sıfır sayılmaz.",
    source: x.source,
    rows: r
      ? [
          [r.m + " · AB 27", line(r)],
          [
            "Geçen yılın aynı ayına göre miktar",
            x.changed == null ? "Karşılaştırılamıyor" : "%" + fmt(x.changed, 1),
          ],
          ...x.markets.map((m) => [m.name + " · " + m.m, line(m)]),
          ...x.series.slice(1).map((m) => ["AB 27 · " + m.m, line(m)]),
        ]
      : [],
  });
}
