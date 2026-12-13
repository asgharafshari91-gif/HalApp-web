import Link from "next/link";
import { marketLinks } from "@/lib/public-market-links";
export const metadata = {
  "title": "Toptan Meyve ve Sebze İlanları",
  "description": "Güncel alım ve satım ilanlarını ürün ve şehre göre filtreleyin. Miktar, birim fiyat ve konum bilgilerini inceleyin.",
  "alternates": {
    "canonical": "/pazar"
  },
  "openGraph": {
    "title": "Toptan Meyve ve Sebze İlanları",
    "description": "Güncel alım ve satım ilanlarını ürün ve şehre göre filtreleyin. Miktar, birim fiyat ve konum bilgilerini inceleyin.",
    "url": "/pazar",
    "images": [
      "/og-image.png"
    ],
    "locale": "tr_TR",
    "siteName": "HalApp"
  }
};
import PazarClient from "./ui/pazar-client";

export const dynamic = "force-dynamic";

export default async function PazarPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const pairs=initialQuery ? [] : await marketLinks().then(v=>v.pairs).catch(()=>[]);
  return <>
    <PazarClient key={initialQuery} initialQuery={initialQuery} />
    {pairs.length>0 && <nav aria-label="Bölgesel ilanlar" className="mx-auto max-w-6xl px-5 py-8">
      <h2 className="mb-3 text-lg font-bold">Şehre göre toptan ilanlar</h2>
      <div className="flex flex-wrap gap-2">{pairs.slice(0,24).map(x=><Link prefetch={false} key={x.path} href={x.path} className="rounded-full border border-emerald-500/30 px-4 py-2 text-sm hover:bg-emerald-500/10">{x.city} · {x.product}</Link>)}</div>
    </nav>}
  </>;
}
