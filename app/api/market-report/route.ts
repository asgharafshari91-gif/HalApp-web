import { trade } from "../trader/analysis";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import { font, logo } from "./assets";
import { Brief, change, number, stamp, insight } from "../../signals/brief";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const token = req.headers.get("authorization");
  if (!token?.startsWith("Bearer ")) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  if (
    !body ||
    ![1, 7, 30].includes(body.days) ||
    [body.product, body.city, body.source, body.at].some(
      (v) => typeof v !== "string" || v.length > 200,
    )
  )
    return new Response(null, { status: 400 });
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await sb.rpc("halapp_pro", {
    days: body.days,
    product: body.product,
    city: body.city,
    source_filter: body.source,
    snapshot: body.at,
  });
  if (error || !data?.at) return new Response(null, { status: 403 });
  const bytes = new Uint8Array(report(data));
  await sb.rpc("halapp_usage", { feature_name: "pdf", item: data.product });
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="HalApp-Piyasa.pdf"',
    },
  });
}
function report(d: Brief) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("HalReport.ttf", font);
  doc.addFont("HalReport.ttf", "Hal", "normal");
  doc.setFont("Hal");
  const ink = "#123931",
    green = "#00775c";
  let y = 0;
  const write = (
    s: string,
    x: number,
    b: number,
    size = 11,
    c = ink,
    w = 520,
  ) => {
    let t = s.replace(/[\r\n\t]/g, " ").slice(0, 240);
    doc.setFontSize(size);
    doc.setTextColor(c);
    if (doc.getTextWidth(t) > w) {
      while (t.length && doc.getTextWidth(t + "…") > w) t = t.slice(0, -1);
      t += "…";
    }
    doc.text(t, x, b);
  };
  function page() {
    if (y) doc.addPage();
    doc.setFillColor(ink);
    doc.rect(0, 0, 596, 103, "F");
    doc.addImage("data:image/png;base64," + logo, "PNG", 32, 25, 50, 50);
    write("HalApp   /   Piyasa Zekası", 96, 44, 22, "#ffffff");
    write(
      stamp(d.at) +
        " TSİ    •    Son " +
        (d.days === 1 ? "24 saat" : d.days + " gün") +
        "    •    " +
        (d.product || "Tüm ürünler") +
        "    /    " +
        (d.city || "Tüm şehirler") +
        "    /    " +
        (d.source.toUpperCase() || "Tüm kaynaklar"),
      96,
      71,
      10,
      "#b9f5d9",
      465,
    );
    write(
      "HalApp   •   halapp.app     /     Görüntülemeler satış veya kesin alım talebi göstermez.",
      34,
      809,
      10,
      green,
    );
    write(String(doc.getNumberOfPages()), 542, 809);
    y = 132;
  }
  function section(
    name: string,
    headers: string[],
    rows: string[][],
    widths: number[],
  ) {
    const heading = () => {
      write(name, 34, y, 15, green);
      y += 13;
      doc.setFillColor("#e4f5ee");
      doc.rect(32, y, 531, 23, "F");
      y += 16;
      line(headers);
      y += 3;
    };
    const line = (r: string[]) => {
      let x = 39;
      r.forEach((s, i) => {
        write(s, x, y, 10, ink, widths[i] - 9);
        x += widths[i];
      });
      y += 21;
    };
    if (y > 703) page();
    heading();
    if (!rows.length) line(["Veri yok"]);
    for (const row of rows) {
      if (y > 775) {
        page();
        heading();
      }
      line(row);
      doc.setDrawColor("#deeae6");
      doc.line(34, y - 15, 560, y - 15);
    }
    y += 16;
  }
  page();
  write("Piyasa özeti", 34, y, 19);
  y += 27;
  for (const line of doc.setFontSize(12).splitTextToSize(insight(d), 515)) {
    write(line, 34, y, 12);
    y += 18;
  }
  y += 16;
  section(
    "İlan ilgisi",
    ["Görüntüleme", "Önceki dönem", "Değişim", "Farklı üye", "GPS"],
    [
      [
        String(d.total),
        String(d.previous),
        change(d.total, d.previous),
        String(d.accounts),
        String(d.gps),
      ],
    ],
    [107, 108, 145, 95, 75],
  );
  write(
    "Önceki dönem aynı uzunluktadır. Önceki sayı 5 altındaysa yüzde verilmez.",
    34,
    y,
    10,
  );
  y += 18;
  write(
    "Fiyatlar tüm şehirlerdeki aktif satılık ilanlardan alınır. Dönem ve ziyaretçi filtresi uygulanmaz.",
    34,
    y,
    10,
  );
  y += 30;
  if (y > 660) page();
  write(d.days === 1 ? "Saatlik ilgi" : "Günlük ilgi", 34, y, 14, green);
  const top = Math.max(1, ...d.series.map((s) => s.n)),
    width = 518 / d.series.length;
  d.series.forEach((s, i) => {
    const x = 35 + i * width,
      h = (54 * s.n) / top;
    doc.setFillColor(green);
    doc.rect(x, y + 79 - Math.max(1, h), width * 0.77, Math.max(1, h), "F");
    if (d.series.length < 10 || s.n === top)
      write(String(s.n), x, y + 73 - h, 9, ink, width);
  });
  write(stamp(d.series[0].a), 35, y + 94, 9);
  write(stamp(d.at) + " TSİ", 465, y + 94, 9);
  y += 125;
  section(
    "Güncel ilan fiyatları (TL)",
    ["Ürün", "Birim", "İlan", "En düşük", "Medyan", "En yüksek"],
    (d.prices || []).map((p) => [
      p.prod,
      p.unit,
      String(p.n),
      number(p.lo),
      number(p.med),
      number(p.hi),
    ]),
    [159, 55, 40, 93, 90, 93],
  );
  for (const [name, rows] of [
    ["Ürünler", d.products],
    ["Ziyaretçi şehirleri", d.cities],
  ] as const)
    section(
      name + " · ilk 20",
      ["Ad", "Şimdi", "Önceki", "Değişim"],
      (rows || []).map((r) => [
        r.label,
        String(r.n),
        String(r.prev),
        change(r.n, r.prev),
      ]),
      [195, 76, 80, 177],
    );
  section(
    "İlanın görüldüğü şehirler · ilk 12",
    ["Ürün", "İlan şehri", "Ziyaretçi şehri", "Görüntüleme"],
    (d.routes || []).map((r) => [r.prod, r.origin, r.place, String(r.n)]),
    [170, 137, 135, 88],
  );
  section(
    d.days === 1 ? "Saatlik hareket" : "24 saatlik dilimler",
    ["Başlangıç (TSİ)", "Görüntüleme"],
    d.series.map((r) => [stamp(r.a), String(r.n)]),
    [310, 220],
  );
  const titles = [
    [],
    ["Ürün", "Aktif ilanlar", "İhracat"],
    ["Ürün ve şehir", "Bildirilen", "Kapsam ve fiyat"],
    ["Ürün", "Şehir medyanları", "Brüt fark"],
    ["İlan", "Fiyat ve diğerleri", "Etkileşim"],
  ];
  trade(d).forEach((p, i) => {
    if (i && p.rows.length)
      section(
        p.title + (p.rows.length > 20 ? " · ilk 20" : ""),
        titles[i] || ["Dönem", "Fiyat", "Karşılaştırma"],
        p.rows.slice(0, 20),
        [142, 194, 194],
      );
  });
  return doc.output("arraybuffer");
}
