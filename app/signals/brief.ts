export type Rank = { label: string; n: number; prev: number };
export type Brief = {
  access: string;
  at: string;
  days: number;
  product: string;
  city: string;
  source: string;
  total: number;
  previous: number;
  gps: number;
  accounts: number;
  last: string | null;
  productOptions: string[] | null;
  cityOptions: string[] | null;
  products: Rank[] | null;
  cities: Rank[] | null;
  series: { a: string; n: number }[];
  prices:
    | {
        prod: string;
        unit: string;
        n: number;
        lo: number;
        med: number;
        hi: number;
      }[]
    | null;
  routes: { prod: string; origin: string; place: string; n: number }[] | null;
};
export function change(n: number, p: number) {
  if (!p) return n ? "Önceki dönemde yok" : "Hareket yok";
  if (p < 5) return "Az veri";
  return n === p
    ? "Sabit"
    : (n > p ? "+" : "") +
        (((n - p) / p) * 100).toLocaleString("tr-TR", {
          maximumFractionDigits: 1,
        }) +
        "%";
}
export const number = (n: number) =>
  n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
export const stamp = (s: string) =>
  new Date(s).toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export function insight(d: Brief) {
  if (!d.total)
    return "Bu seçimde görüntüleme yok. Dönemi genişlet veya filtreleri temizle.";
  const lead = d.products?.[0],
    city = d.cities?.find((c) => c.label !== "Bilinmiyor" && c.n > 0);
  const up = d.products
    ?.filter((x) => x.prev >= 5 && x.n > x.prev)
    .sort((a, b) => b.n - b.prev - (a.n - a.prev))[0];
  return (
    (lead ? lead.label + " için " + lead.n + " görüntüleme kaydedildi. " : "") +
    (city
      ? "En çok ilgi " + city.label + " şehrinden geldi (" + city.n + ")."
      : "Görüntülemelerin şehri bilinmiyor.") +
    (up
      ? " " +
        up.label +
        " ilgisi " +
        up.prev +
        " görüntülemeden " +
        up.n +
        " görüntülemeye çıktı."
      : "") +
    (d.total < 10 ? " Örneklem küçük." : "")
  );
}
