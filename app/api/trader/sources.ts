import type { Plus, Panel } from "./analysis";
import { number } from "../../signals/brief";
import points from "./points.json";
const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
const cityTable = Object.entries(points);
const iz =
  "https://acikveri.bizizmir.com/tr/dataset/sebze-ve-meyve-hal-fiyatlari";
const ecb = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
const met = "https://api.met.no/weatherapi/locationforecast/2.0/compact";
const citrus =
  "https://adana.tarimorman.gov.tr/Belgeler/SUBELER/bitkisel_uretim_ve_bitki_sagligi_sube_mudurlugu/Turun%C3%A7gil%20Kitab%C4%B1%202014.pdf";
const sources = [
  [
    "Elma · Granny Smith",
    "Ekim sonu",
    "https://adana.tarimorman.gov.tr/Belgeler/SUBELER/bitkisel_uretim_ve_bitki_sagligi_sube_mudurlugu/meyve_yetistiriciligi_ve_mucadelesi/Elma.pdf",
  ],
  [
    "Portakal · Valencia",
    "Nisan ayında olgunlaşır, temmuza kadar dalda kalabilir.",
    citrus,
  ],
  [
    "Limon",
    "Çeşide göre eylül başı ile mart başı arasında",
    "https://www.tarimorman.gov.tr/TAGEM/Belgeler/yayin/Turun%C3%A7gil%20Sekt%C3%B6r%20Politika%20Belgesi%20%282025-2029%29.pdf",
  ],
];
async function get(url: string, seconds: number) {
  const r = await fetch(url, {
    headers: {
      "User-Agent": "HalApp/1.1 (https://halapp.app/support)",
      "Accept-Encoding": "gzip",
    },
    next: { revalidate: seconds },
    signal: AbortSignal.timeout(3500),
  });
  if (!r.ok) throw Error();
  return r.text();
}
async function bulletin() {
  for (const n of [0, 1, 2, 3, 4]) {
    const date = new Date(Date.now() + 10800000 - n * 86400000)
      .toISOString()
      .slice(0, 10);
    try {
      const b = JSON.parse(
        await get(
          "https://openapi.izmir.bel.tr/api/ibb/halfiyatlari/sebzemeyve/" +
            date,
          14400,
        ),
      );
      if (b.BultenTarihi?.startsWith(date) && b.HalFiyatListesi?.length)
        return {
          date,
          rows: b.HalFiyatListesi as {
            MalAdi: string;
            Birim: string;
            AsgariUcret: number;
            AzamiUcret: number;
          }[],
        };
    } catch {}
  }
}
async function fx() {
  const xml = await get(ecb, 14400),
    rate = (code: string) =>
      Number(
        xml.match(
          new RegExp("currency=['\"]" + code + "['\"]\\s+rate=['\"]([0-9.]+)"),
        )?.[1],
      );
  const eur = rate("TRY"),
    usd = eur / rate("USD"),
    date = xml.match(/time=['"]([\d-]+)/)?.[1];
  if (
    date &&
    Date.now() - Date.parse(date) < 7 * 86400000 &&
    eur > 0 &&
    Number.isFinite(usd) &&
    usd > 0
  )
    return { date, eur, usd };
}
async function weather(pt: number[]) {
  const x = JSON.parse(
    await get(met + "?lat=" + pt[0] + "&lon=" + pt[1], 7200),
  );
  const a = x.properties.timeseries.filter(
    (s: { time: string }) =>
      Date.parse(s.time) >= Date.now() &&
      Date.parse(s.time) < Date.now() + 48 * 3600000,
  );
  const temps = a
    .map((s: any) => s.data.instant.details.air_temperature)
    .filter(Number.isFinite);
  if (
    temps.length < 42 ||
    Date.now() - Date.parse(x.properties.meta.updated_at) > 86400000
  )
    return;
  const min = Math.min(...temps),
    max = Math.max(...temps);
  const rain = a
    .map((s: any) => s.data.next_1_hours?.details.precipitation_amount)
    .filter(Number.isFinite);
  return [
    number(min) + " – " + number(max) + " °C",
    rain.length === a.length
      ? number(rain.reduce((a: number, b: number) => a + b, 0)) + " mm yağış"
      : "Yağış verisi eksik",
    min <= 0
      ? "Don ihtimali · yerel uyarıyı kontrol et"
      : max >= 35
        ? "Sıcaklık yüksek · soğuk zinciri gözden geçir"
        : "Yerel tahmini ayrıca kontrol et",
  ];
}
export async function international(d: Plus, requested: string) {
  const match = (x: string) => cityTable.find(([key]) => norm(key) === norm(x));
  const towns = [...new Set((d.stock || []).map((x) => x.town))];
  const site = match(requested) || match(towns[0] || "") || match("Antalya")!;
  const [rates, b, w] = await Promise.all([
    fx().catch(() => undefined),
    Promise.race([
      bulletin(),
      new Promise<undefined>((r) => setTimeout(() => r(undefined), 5900)),
    ]),
    weather(site[1]).catch(() => undefined),
  ]);
  const panels: Panel[] = [];
  panels.push({
    title: "Yurt dışından ilgi",
    note: "Ülke, ziyaretçinin konumundan gelir. İkinci sayı ihracata hazır olarak işaretlenmiş satış ilanlarının görüntülenmesidir. Sipariş anlamına gelmez.",
    rows: (d.countries || [])
      .filter(
        (c) => !["tr", "turkey", "turkiye", "turkei"].includes(norm(c.label)),
      )
      .map((c) => [
        c.label,
        c.n + " görüntüleme",
        c.export_views + " ihracat ilanı görüntülemesi",
      ]),
  });
  panels.push({
    title: "Dövizle karşılaştır",
    url: ecb,
    note: rates
      ? rates.date +
        " · Avrupa Merkez Bankası referans kurlarıyla hesaplandı. 1 EUR = " +
        number(rates.eur) +
        " TL · 1 USD = " +
        number(rates.usd) +
        " TL. İşlem kuru değildir."
      : "Güncel referans kuru alınamadı.",
    rows: rates
      ? (d.prices || []).map((p) => [
          p.prod + " / " + p.unit,
          number(p.med) + " TL",
          number(p.med / rates.eur) +
            " EUR · " +
            number(p.med / rates.usd) +
            " USD",
        ])
      : [],
  });
  let term = norm(d.product).split(/[ (]/)[0];
  if (term === "hiyar") term = "salatalik";
  const relevant =
    b?.rows.filter(
      (x) =>
        typeof x.MalAdi === "string" &&
        (!term || norm(x.MalAdi).startsWith(term)) &&
        Number.isFinite(x.AsgariUcret) &&
        Number.isFinite(x.AzamiUcret),
    ) || [];
  panels.push({
    title: "İzmir hal bülteni",
    url: iz,
    note: b
      ? b.date +
        " · İzmir Büyükşehir Belediyesi Açık Veri Portalı. Ürün ailesi bazında ilk 20 satır. Cins ve kaliteyi karşılaştır."
      : "Son beş günde erişilebilir bülten bulunamadı.",
    rows: relevant.slice(0, 20).map((x) => {
      const same = d.prices?.find(
        (p) =>
          norm(p.unit) === norm(x.Birim) && norm(p.prod) === norm(x.MalAdi),
      );
      return [
        x.MalAdi.trim() + " / " + x.Birim,
        number(x.AsgariUcret) + " – " + number(x.AzamiUcret) + " TL",
        same
          ? "HalApp medyanı " + number(same.med) + " TL"
          : "Birebir eşleşme yok",
      ];
    }),
  });
  panels.push({
    title: site[0] + " · 48 saat",
    url: "https://api.met.no/",
    note: "MET Norway · CC BY 4.0 · İl sınır kutusunun orta noktasında tahmin özeti. Tarla düzeyinde değildir. Hava koşulları sevkiyatı etkileyebilir. Fiyat etkisi ölçülmedi.",
    rows: w ? [w] : [],
  });
  for (const [name, period, url] of sources.filter(
    ([name]) => !term || norm(name).startsWith(term),
  ))
    panels.push({
      title: "Hasat · " + name,
      url,
      note: "Tarım ve Orman Bakanlığı · Yaklaşık dönem, bölgeye ve çeşide göre değişir.",
      rows: [[period]],
    });
  if (term && !panels.some((x) => x.title.startsWith("Hasat")))
    panels.push({
      title: "Hasat takvimi",
      note: "Bu ürün için doğrulanmış dönem henüz eklenmedi.",
      rows: [],
    });
  return { panels, cities: cityTable.map(([name]) => name), site: site[0] };
}
