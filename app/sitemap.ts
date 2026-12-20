import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabaseClient";
import { marketLinks } from "@/lib/public-market-links";
export const revalidate = 900;
const base = "https://halapp.app";
const paths = [
  "",
  "/pazar",
  "/hakkimizda",
  "/map",
  "/blog",
  "/tv",
  "/signals",
  "/features",
  "/academy",
  "/support",
  "/meyve-sebze-ilanlari",
  "/hal-fiyatlari",
  "/ureticiden-satilik",
  "/ihracatlik-meyve-sebze",
  "/privacy",
  "/terms",
  "/academy/ilan-olusturma",
  "/academy/kyc-onay",
  "/academy/premium-vitrin",
  "/academy/alici-talebi",
  "/academy/market-intelligence",
  "/academy/guvenli-ticaret",
];
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { listings, pairs } = await marketLinks();
  const urls = new Map<string, MetadataRoute.Sitemap[number]>();
  function add(path: string, last?: string | null) {
    const url = base + path;
    if (!urls.has(url))
      urls.set(url, {
        url,
        ...(last && Number.isFinite(Date.parse(last))
          ? { lastModified: new Date(last) }
          : {}),
      });
  }
  paths.forEach((p) => add(p));
  for (const { id, updated } of listings)
    if (id && /^HA-[A-F0-9]{14}$/.test(id)) add("/pazar/" + id, updated);
  for (const { path } of pairs) {
    const [, , product, city] = path.split("/");
    add("/urun/" + product);
    add("/sehir/" + city);
    add(path);
  }
  for (let off = 0; off < 10000 && urls.size < 49500; off += 500) {
    const { data, error } = await supabase
      .from("seo_articles")
      .select("slug,updated_at,created_at")
      .eq("is_published", true)
      .order("slug")
      .range(off, off + 499);
    if (error || !data) throw new Error("Blog listesi alınamadı");
    for (const item of data)
      if (item.slug)
        add(
          "/blog/" + encodeURIComponent(item.slug),
          item.updated_at || item.created_at,
        );
    if (data.length < 500) break;
  }
  return [...urls.values()];
}
