export const codes: Record<string, string> = {
  "080810": "Elma",
  "080830": "Armut",
  "080610": "Sofralık ve diğer taze üzüm",
  "080550": "Limon ve lime",
  "080510": "Portakal",
  "080521": "Mandalina",
  "080929": "Kiraz (vişne hariç)",
  "070200": "Domates",
  "070700": "Hıyar ve kornişon",
  "080440": "Avokado",
  "081010": "Çilek",
  "080420": "İncir (taze veya kuru)",
};
const countries: Record<string, string> = {
  EU27_2020: "AB 27",
  DE: "Almanya",
  FR: "Fransa",
  IT: "İtalya",
  NL: "Hollanda",
  PL: "Polonya",
  RO: "Romanya",
};
export function tradeURL(code: string) {
  if (!Object.hasOwn(codes, code)) throw Error("product");
  const u = new URL(
    "https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/DS-045409",
  );
  u.searchParams.set("lang", "EN");
  for (const k of Object.keys(countries)) u.searchParams.append("reporter", k);
  for (const [k, v] of Object.entries({
    partner: "TR",
    product: code,
    flow: "1",
    freq: "M",
    sinceTimePeriod: new Date().getUTCFullYear() - 2 + "-01",
  }))
    u.searchParams.set(k, v);
  return u.href;
}
type Json = Record<string, any>;
export function parseTrade(r: Json, code: string) {
  if (
    r.source !== "ESTAT" ||
    !Array.isArray(r.id) ||
    !r.value ||
    r.dimension.flow.category.label["1"] !== "IMPORT"
  )
    throw Error("schema");
  const keys = (k: string) => r.dimension[k].category.index;
  const months = Object.keys(keys("time"))
    .filter((s) => /^\d{4}-\d{2}$/.test(s))
    .sort()
    .reverse();
  function value(month: string, reporter: string, indicators: string) {
    const dims: Record<string, string> = {
      reporter,
      time: month,
      indicators,
      partner: "TR",
      flow: "1",
      product: code,
      freq: "M",
    };
    let i = 0;
    for (let n = 0; n < r.id.length; n++) {
      const key = r.id[n],
        pos = keys(key)[dims[key]];
      if (!Number.isInteger(pos)) return null;
      i = i * r.size[n] + pos;
    }
    const v = r.value[i];
    return typeof v === "number" && v >= 0 && Number.isFinite(v) ? v : null;
  }
  function row(m: string, k: string) {
    const eur = value(m, k, "VALUE_IN_EUROS"),
      h = value(m, k, "QUANTITY_IN_100KG"),
      kg = h == null ? null : h * 100;
    return {
      m,
      name: countries[k],
      eur,
      kg,
      price: kg && eur != null ? eur / kg : null,
    };
  }
  const series = months
    .map((m) => row(m, "EU27_2020"))
    .filter((x) => x.eur != null || x.kg != null);
  const last = series[0];
  const previous =
    last &&
    series.find(
      (x) => x.m === String(Number(last.m.slice(0, 4)) - 1) + last.m.slice(4),
    );
  return {
    series: series.slice(0, 13),
    changed:
      last?.kg != null && previous?.kg
        ? (last.kg / previous.kg - 1) * 100
        : null,
    markets: last
      ? Object.keys(countries)
          .slice(1)
          .map((k) => row(last.m, k))
          .sort((a, b) => (b.kg ?? -1) - (a.kg ?? -1))
      : [],
    updated: r.updated?.slice(0, 10),
    product: codes[code],
    code,
    source: tradeURL(code),
  };
}
export function bursa(rows: Json[]) {
  const out = [];
  for (const r of rows) {
    const date = String(r.tarih).split(".").reverse().join("-"),
      unit = String(r.br)
        .toLowerCase()
        .replace(/[().\s]/g, "")
        .replace("ğ", "g"),
      lo = Number(String(r.min).replace(",", ".")),
      hi = Number(String(r.max).replace(",", "."));
    if (
      ["Sebze", "Meyve", "İthal"].includes(r.KategoriIsim) &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date <= new Date().toISOString().slice(0, 10) &&
      r.urun_ad &&
      lo > 0 &&
      hi >= lo &&
      Number.isFinite(hi) &&
      unit
    )
      out.push({ date, unit, lo, hi, p: r.urun_ad, cat: r.KategoriIsim });
  }
  const date = out
    .map((x) => x.date)
    .sort()
    .pop();
  if (!date) throw Error("no data");
  return {
    date,
    rows: out
      .filter((x) => x.date === date)
      .sort((a, b) => a.p.localeCompare(b.p, "tr")),
  };
}
