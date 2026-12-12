import type { Brief } from "../../signals/brief";
import { number } from "../../signals/brief";
type Stock = {
  prod: string;
  town: string;
  med: number | null;
  qty: number | null;
  unit: string;
  known: number;
  n: number;
};
type Shot = { prod: string; unit: string; day: string; med: number; n: number };
export type Plus = Brief & {
  stock?: Stock[];
  history?: Shot[];
  countries?: { label: string; n: number; export_views: number }[];
  spreads?: {
    src: string;
    dest: string;
    prod: string;
    unit: string;
    lo: number;
    hi: number;
    gap: number;
  }[];
  mine?: {
    prod: string;
    unit: string;
    town: string;
    price: number;
    benchmark: number | null;
    views: number;
    calls: number;
    msgs: number;
  }[];
  supply?: {
    prod: string;
    requests: number;
    offers: number;
    exports: number;
  }[];
  watching?: {
    prod: string;
    unit: string;
    ceiling: number | null;
    interest: number | null;
    last_alert: string | null;
  }[];
};
export type Panel = {
  title: string;
  note: string;
  rows: string[][];
  url?: string;
};
const day = 86400000;
function model(series: Shot[], now: number) {
  const points = series.filter(
    (p) => now - Date.parse(p.day) < day * 28 && p.n >= 3,
  );
  if (points.length < 21 || now - Date.parse(points.at(-1)!.day) > day * 2)
    return "Model için son 28 günde en az 21 gün, her gün en az 3 ilan ve güncel fiyat gerekir.";
  const x = (p: Shot) => (Date.parse(p.day) - now) / day;
  function fit(a: Shot[]) {
    const mx = a.reduce((s, p) => s + x(p), 0) / a.length,
      my = a.reduce((s, p) => s + p.med, 0) / a.length;
    const m =
      a.reduce((s, p) => s + (x(p) - mx) * (p.med - my), 0) /
      a.reduce((s, p) => s + (x(p) - mx) ** 2, 0);
    return (n: number) => my + m * (n - mx);
  }
  const check = fit(points.slice(0, -7)),
    test = points.slice(-7);
  const error =
    test.reduce((s, p) => s + Math.abs(check(x(p)) - p.med) / p.med, 0) / 7;
  const baseline =
    test.reduce((s, p) => s + Math.abs(points.at(-8)!.med - p.med) / p.med, 0) /
    7;
  const value = fit(points)(7);
  if (!Number.isFinite(value) || value <= 0 || error > 0.2 || error >= baseline)
    return "Geçmiş testinde güvenilir bir avantaj görülmedi. Tahmin gösterilmiyor.";
  return (
    "7 gün sonrası için doğrusal model " +
    number(value) +
    " TL · son 7 gözlemde ortalama mutlak yüzde hata %" +
    number(error * 100) +
    ". Bu bir senaryodur."
  );
}
export function trade(d: Plus): Panel[] {
  const panels: Panel[] = [],
    a = d.supply || [],
    today = Date.parse(
      new Date(Date.parse(d.at) + 10800000).toISOString().slice(0, 10),
    );
  const best = a
    .filter((r) => r.requests > 0 && r.offers > 0)
    .sort((l, r) => r.requests - l.requests)[0];
  const route = d.spreads?.[0];
  panels.push({
    title: "Bugün neye bakmalı?",
    note: "İlanlardan üretilen karşılaştırma. Sipariş, gerçekleşen satış veya kâr garantisi içermez.",
    rows: [
      [
        "Eşleşme",
        best
          ? best.prod +
            " · " +
            best.requests +
            " alım, " +
            best.offers +
            " satış ilanı. Miktar ve kaliteyi teyit et."
          : "Aynı üründe açık alım ve satış eşleşmesi yok.",
      ],
      [
        "Fiyat farkı",
        route
          ? route.prod +
            " · " +
            route.src +
            " / " +
            route.dest +
            " arasında " +
            number(route.gap) +
            " TL/" +
            route.unit +
            ". Nakliye, fire ve komisyonu düş."
          : "Aynı ürün ve birimde farklı fiyatlı iki şehir bulunamadı.",
      ],
      [
        "Örneklem",
        d.total +
          " görüntüleme · " +
          d.accounts +
          " farklı üye. " +
          (d.total < 10
            ? "İlgi verisi sınırlı."
            : "Görüntülemeler tekrar içerebilir."),
      ],
    ],
  });
  panels.push({
    title: "Arz ve talep",
    note: "Türkiye genelindeki aktif ilan sayıları · en fazla 60 ürün. Miktarsız talep sıfır ton sayılmaz.",
    rows: a.map((r) => [
      r.prod,
      r.offers + " satış · " + r.requests + " alım",
      r.exports + " ihracata hazır satış",
    ]),
  });
  panels.push({
    title: "Şehre göre stok",
    note: "Satıcının bildirdiği miktar. Teyitli depo stoğu değildir. Birimler ayrı tutulur. İlk 100 grup.",
    rows: (d.stock || []).map((r) => [
      r.prod + " · " + r.town,
      r.qty && r.unit !== "—"
        ? number(r.qty) +
          " " +
          r.unit +
          (r.unit === "kg" ? " · " + number(r.qty / 1000) + " ton" : "")
        : "Miktar eksik",
      r.known +
        "/" +
        r.n +
        " miktarlı · " +
        (r.med && r.unit !== "—"
          ? number(r.med) + " TL/" + r.unit
          : "Fiyat yok"),
    ]),
  });
  panels.push({
    title: "Şehirler arası fiyat farkı",
    note: "Her ürün ve birim için en düşük ve en yüksek şehir medyanı. Kalite ve taşıma maliyetleri değişebilir.",
    rows: (d.spreads || []).map((r) => [
      r.prod + " / " + r.unit,
      r.src +
        " " +
        number(r.lo) +
        " TL → " +
        r.dest +
        " " +
        number(r.hi) +
        " TL",
      number(r.gap) + " TL brüt fark",
    ]),
  });
  panels.push({
    title: "İlanlarım ve diğer satıcılar",
    note: "Görüntüleme seçilen dönemden, arama ve mesaj sayaçları ilan ömründendir. Arama, düğmeye basılmasını ölçer. Karşılaştırma kendi ilanlarını dışarıda bırakır.",
    rows: (d.mine || []).map((r) => [
      r.prod + " · " + r.town + " / " + r.unit,
      (r.price ? number(r.price) + " TL" : "Fiyat yok") +
        (r.price && r.benchmark
          ? " · diğer medyan " +
            number(r.benchmark) +
            " TL · %" +
            number((r.price / r.benchmark - 1) * 100)
          : " · karşılaştırma yok"),
      r.views +
        " görüntüleme · " +
        (r.calls ?? "—") +
        " arama · " +
        (r.msgs ?? "—") +
        " mesaj",
    ]),
  });
  const h = d.history || [];
  if (!h.length)
    panels.push({
      title: "3, 6 ve 12 aylık geçmiş",
      note: d.product
        ? "Bu üründe henüz fiyat kaydı yok."
        : "Üstten ürün seçerek fiyat geçmişini aç.",
      rows: [],
    });
  for (const unit of new Set(h.map((x) => x.unit))) {
    const s = h
      .filter((x) => x.unit === unit)
      .sort((a, b) => a.day.localeCompare(b.day));
    const last = s.at(-1)!;
    const months = new Map<string, number[]>();
    for (const p of s) {
      const key = p.day.slice(0, 7);
      months.set(key, [...(months.get(key) || []), p.med]);
    }
    const rows = [3, 6, 12].map((n) => {
      const date = new Date(today);
      date.setUTCMonth(date.getUTCMonth() - n);
      const p = s.filter((p) => Date.parse(p.day) <= +date).at(-1);
      return [
        n + " ay önce",
        p && +date - Date.parse(p.day) < day * 8
          ? p.day + " · " + number(p.med) + " TL"
          : "Dönem verisi yok",
        p && +date - Date.parse(p.day) < day * 8
          ? "Son kayda göre %" + number((last.med / p.med - 1) * 100)
          : "—",
      ];
    });
    panels.push({
      title: "Fiyat geçmişi · TL/" + unit,
      note:
        "Son kayıt " +
        last.day +
        " · " +
        number(last.med) +
        " TL · " +
        last.n +
        " ilan. Aylık değerler günlük medyanların ortalamasıdır. " +
        model(s, today),
      rows: [
        ...rows,
        ...[...months]
          .reverse()
          .map(([key, vs]) => [
            key,
            number(vs.reduce((a, b) => a + b, 0) / vs.length) + " TL",
            vs.length + " günlük kayıt",
          ]),
      ],
    });
  }
  return panels;
}
