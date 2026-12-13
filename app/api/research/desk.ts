import { trade } from "../trader/analysis";
import type { Panel, Plus } from "../trader/analysis";
import { number } from "../../signals/brief";
export type Research = {
  cold?: {
    city: string;
    prod: string;
    oldest: string;
    sites: number;
    kg: number;
    capacity: number;
    fill: number;
    energy: number;
    kwh: number;
    other: number;
  }[];
  mov?: { city: string; prod: string; sites: number; delta: number }[];
  quotes?: {
    prod: string;
    day: string;
    region: string;
    currency: string;
    unit: string;
    low: number;
    high: number;
    ref: string;
  }[];
  quality?: { prod: string; n: number; sellers: number; unit: string }[];
  admin: boolean;
  health?: {
    daily: string;
    archive: string;
    rooms: number;
    bulletins: number;
    subscriptions: number;
  };
  pref?: { lang: string; period: number };
};
export const calcLabels = {
  kg: "Başlangıç miktarı (kg)",
  buy: "Alış (TL/kg)",
  now: "Bugünkü satış (TL/kg)",
  later: "Beklenen satış (TL/kg)",
  days: "Bekleme (gün)",
  loss: "Toplam fire (%)",
  kwh: "Partiye düşen kWh/gün",
  rate: "Elektrik (TL/kWh)",
  other: "Elektrik hariç depo (TL/gün)",
  finance: "Finansman (TL/gün)",
  ship: "Nakliye ve ambalaj (TL)",
  fee: "Komisyon (%)",
};
export function scenario(values: Record<string, string>): Panel {
  const x = Object.fromEntries(
    Object.keys(calcLabels).map((k) => {
      const v = String(values[k] ?? "")
        .trim()
        .replace(",", ".");
      if (!/^\d+(\.\d{1,6})?$/.test(v) || +v > 1e9) throw Error();
      return [k, +v];
    }),
  );
  if (
    x.kg <= 0 ||
    x.loss >= 100 ||
    x.fee >= 100 ||
    !Number.isInteger(x.days) ||
    x.days < 1 ||
    x.days > 3650
  )
    throw Error();
  const net = 1 - x.fee / 100,
    qty = x.kg * (1 - x.loss / 100),
    base = x.kg * x.buy + x.ship,
    power = x.days * x.kwh * x.rate,
    hold = power + x.days * (x.other + x.finance),
    today = x.kg * x.now * net - base,
    future = qty * x.later * net - base - hold;
  if (
    ![base, hold, today, future].every((v) =>
      Number.isSafeInteger(Math.round(v * 100)),
    )
  )
    throw Error();
  const tl = (n: number) =>
    n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
  return {
    title: "Satış karşılaştırması",
    note: "İki senaryoda aynı nakliye, ambalaj ve komisyon oranı kullanılır. Vergi hariç. Fire yalnızca bekletmede uygulanır.",
    rows: [
      ["Bugün net sonuç", tl(today)],
      ["Bekletince net sonuç", tl(future)],
      ["Bekletme farkı", tl(future - today)],
      ["Kalan miktar", number(qty) + " kg"],
      ["Elektrik", tl(power)],
      ["Toplam bekleme maliyeti", tl(hold)],
      [
        "Bugünle eşit sonuç için gereken fiyat",
        tl((today + base + hold) / (qty * net)) + "/kg",
      ],
    ],
  };
}
export const confidence = (s: number) => Math.round((100 * s) / (s + 5));
export function panels(d: Plus, a: Research, question: string): Panel[] {
  const rows = (a.quality || []).map((x) => [
    x.prod + " / " + x.unit,
    x.n + " ilan · " + x.sellers + " satıcı",
    confidence(x.sellers) + "/100",
  ]);
  const focus = question.toLocaleLowerCase("tr");
  const findings: string[][] = [];
  if (!focus || /talep|ilgi|alım|ihrac|ülke/.test(focus)) {
    const best = d.countries?.[0],
      s = d.supply?.slice().sort((x, y) => y.requests - x.requests)[0];
    if (s)
      findings.push([
        "Alım ilanları",
        s.prod +
          " · " +
          s.requests +
          " talep, " +
          s.offers +
          " satış. Miktarları karşılaştırmadan hacim sonucu çıkarma.",
      ]);
    if (best)
      findings.push([
        "En fazla ilgi",
        best.label +
          " · " +
          best.n +
          " kayıt. İhracata hazır ilanlarda " +
          best.export_views +
          " görüntüleme.",
      ]);
  }
  if (!focus || /fiyat|sat|alım|şehir|fark/.test(focus)) {
    const top = d.spreads?.[0];
    if (top)
      findings.push([
        "Şehir farkı",
        top.prod +
          " · " +
          top.src +
          " → " +
          top.dest +
          " · " +
          number(top.gap) +
          " TL/" +
          top.unit +
          " brüt. Depo hesaplayıcısında masrafları karşılaştır.",
      ]);
    else
      findings.push([
        "Şehir farkı",
        "Fark hesaplamak için aynı ürün ve birimde farklı fiyatlı en az iki şehir gerekiyor.",
      ]);
    for (const x of (d.prices || []).slice(0, 3))
      findings.push([
        x.prod,
        number(x.med) +
          " TL/" +
          x.unit +
          " medyan · " +
          x.n +
          " ilan. " +
          (x.n < 5
            ? "Az sayıda ilan, bağımsız teklif al."
            : "Kalite ve teslim koşullarını doğrula."),
      ]);
  }
  if (/depo|stok|bekle/.test(focus))
    findings.push([
      "Stok",
      a.mov?.length
        ? a.mov[0].prod +
          " · " +
          a.mov[0].city +
          " · haftalık değişim " +
          number(a.mov[0].delta) +
          " kg"
        : "Karşılaştırılabilir stok serisi yok. Depo sekmesinde kendi maliyetini hesaplayabilirsin.",
    ]);
  if (
    d.product &&
    d.accounts >= 5 &&
    (!focus || /talep|ilgi|alım|fiyat|satış/.test(focus))
  ) {
    const scope = [d.city, d.source].filter(Boolean).join(" · ");
    const diff = d.total - d.previous;
    const delta =
      d.previous >= 5
        ? diff === 0
          ? "Görüntüleme değişmedi."
          : "Görüntüleme %" +
            number(Math.round((Math.abs(diff) * 1000) / d.previous) / 10) +
            (diff > 0 ? " arttı." : " azaldı.")
        : "Önceki dönem karşılaştırma için yetersiz.";
    findings.unshift([
      "Üye ilgisi" + (scope ? " · " + scope : ""),
      d.product +
        " · Son " +
        d.days +
        " günde " +
        number(d.accounts) +
        " hesap, " +
        number(d.total) +
        " görüntüleme. " +
        delta +
        " İlgi, satış hacmini göstermez.",
    ]);
  }
  const h = a.health;
  return [
    {
      title: "Piyasa analisti",
      note: "Seçili ürün için kural tabanlı özet. Fiyat, talep, ülke veya stok konusunu sorabilirsin. İlan fiyatları gerçekleşen satış değildir.",
      rows: findings.length
        ? findings
        : [
            [
              "Yeterli eşleşme yok",
              "Ürünü üst filtreden seçip fiyat, stok veya talep sor.",
            ],
          ],
    },
    {
      title: "Fiyat örneklemi",
      note: "Kapsam puanı = 100 × benzersiz satıcı / (satıcı + 5). Doğruluk olasılığı değildir. Aynı satıcının aynı şehir, ürün, birim, fiyat ve miktardaki tekrarları tek sayılır. En az 5 satıcıda satıcı medyanlarının ortancasının beş katı üstü ve beşte biri altı dışlanır.",
      rows,
    },
    {
      title: "Soğuk depo doluluğu",
      note: "Son 7 günde yönetici tarafından doğrulanan son bölme kayıtları. Aynı şehir ve üründe en az 3 ayrı bölme gerekir. Türkiye toplamını temsil etmez.",
      rows: (a.cold || []).map((x) => [
        x.city + " · " + x.prod,
        "%" +
          number(x.fill) +
          " · " +
          number(x.kg) +
          " / " +
          number(x.capacity) +
          " kg",
        x.sites + " bölme · en eski " + x.oldest,
      ]),
    },
    {
      title: "Günlük muhafaza maliyeti",
      note: "Bildirilen günlük tüketim ve diğer giderler. Ayrı günlerdeki son bildirimler toplanır.",
      rows: (a.cold || []).map((x) => [
        x.city + " · " + x.prod,
        number(x.kwh) + " kWh · " + number(x.energy) + " TL elektrik",
        number(x.other) +
          " TL diğer · toplam " +
          number(x.energy + x.other) +
          " TL",
      ]),
    },
    {
      title: "Haftalık stok hareketi",
      note: "6–8 gün arayla aynı ürünü bildiren en az 3 ortak bölmede net stok değişimi.",
      rows: (a.mov || []).map((x) => [
        x.city + " · " + x.prod,
        x.sites + " ortak bölme",
        number(x.delta) + " kg",
      ]),
    },
    ...trade(d).filter((p) => p.title.startsWith("Fiyat geçmişi")),
    {
      title: "İhracat ilanlarına ilgi",
      note: "Üye konumuna göre en çok ihracat ilanı görüntülenen dış pazarlar. Aynı üyenin aynı ilana 30 dakikalık zaman dilimindeki ziyaretleri bir kez sayılır. Sipariş veya gümrük hacmi ölçülmez.",
      rows: (d.countries || [])
        .filter(
          (c) =>
            c.export_views > 0 &&
            !/^(tr|türkiye|turkey|turkiye|türkei|bilinmiyor)$/i.test(c.label),
        )
        .sort((a, b) => b.export_views - a.export_views)
        .slice(0, 12)
        .map((c) => [
          c.label,
          c.export_views + " ihracat ilanı görüntülemesi",
          c.n + " toplam görüntüleme",
        ]),
    },
    ...(a.quotes?.map((x) => ({
      title: x.region + " · " + x.prod,
      note: x.day + " · Kaynaklı piyasa kaydı",
      url: x.ref,
      rows: [
        [number(x.low) + " – " + number(x.high), x.currency + "/" + x.unit],
      ],
    })) || [
      {
        title: "Yurt içi ve dışı bültenler",
        note: "Bu seçim için kaynaklı kayıt yok.",
        rows: [],
      },
    ]),
    ...(h
      ? [
          {
            title: "Yönetici · Veri sağlığı",
            note: "Arşiv aynı veritabanında tutulur. Son 14 günlük kopya saklanır.",
            rows: [
              ["Son günlük fiyat", h.daily || "—"],
              ["Son arşiv", h.archive || "—"],
              ["Güncel bölme", String(h.rooms)],
              ["Bülten", String(h.bulletins)],
              ["Rapor aboneliği", String(h.subscriptions)],
            ],
          },
        ]
      : []),
  ];
}
const base = {
  date: "Kayıt günü (YYYY-AA-GG)",
  region: "Şehir veya ülke / pazar",
  prod: "Ürün",
};
export const forms = {
  cold: {
    ...base,
    site: "Sabit bölme kodu",
    capacity: "Kapasite (kg)",
    kg: "Mevcut stok (kg)",
    kwh: "Günlük tüketim (kWh)",
    rate: "Elektrik (TL/kWh)",
    other: "Diğer günlük gider (TL)",
    ref: "İç kayıt referansı",
  },
  quote: {
    ...base,
    currency: "Para birimi (TRY, USD, EUR, INR, RUB, AED, GBP)",
    unit: "Birim (kg, ton, adet, kasa)",
    low: "En düşük fiyat",
    high: "En yüksek fiyat",
    ref: "Kaynak bağlantısı (https)",
  },
};
