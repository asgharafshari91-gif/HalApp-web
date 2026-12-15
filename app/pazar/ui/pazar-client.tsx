"use client";
import ListingChat from "@/components/ListingChat";
import {Eye,MessageCircle as ChatIcon} from "lucide-react";;
import {HaWord,useHaLabel} from "@/components/HaLocale";


import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { supabase } from "@/lib/supabaseClient";
import SellerChip from "./seller-chip";
import { Lightbox, SquareMedia } from "@/app/my-listings/ui/listing-card";

type MediaType = "image" | "video";
type LocationsMap = Record<string, Record<string, string[]>>;

const PRODUCTS = [
  "Elma",
  "Elma (Golden)",
  "Elma (Granny Smith)",
  "Elma (Starking)",
  "Armut",
  "Ayva",
  "Portakal",
  "Portakal (Sıkmalık)",
  "Portakal (Valencia Pak)",
  "Mandalina",
  "Mandarin",
  "Mandarin (Paket)",
  "Greyfurt",
  "Limon",
  "Lime Limon",
  "Muz",
  "Muz (Yerli)",
  "Muz İthal",
  "Karpuz",
  "Kavun",
  "Kavun (Kırkağaç)",
  "Üzüm",
  "Üzüm (Beyaz)",
  "Üzüm (Siyah)",
  "Çilek",
  "Altın Çilek",
  "Ahududu",
  "Böğürtlen",
  "Blue Berry",
  "Yaban Mersini",
  "Dut",
  "Kiraz",
  "Vişne",
  "Şeftali",
  "Kayısı",
  "Nektarin",
  "Erik",
  "Nar",
  "İncir",
  "Kivi",
  "Ananas",
  "Mango",
  "Avokado",
  "Hindistan Cevizi",
  "Hurma",
  "Amme (Cennet Meyvesi)",

  "Domates",
  "Domates (Ceri)",
  "Domates (Pembe)",
  "Domates Kokteyl",
  "Biber",
  "Biber Çarli",
  "Biber Kapya",
  "Biber Sivri",
  "Biber Üçburun",
  "Patlıcan",
  "Patlıcan (Topak)",
  "Salatalık",
  "Hıyar",
  "Kabak",
  "Kabak (Bal)",
  "Kabak (Sakız)",
  "Patates",
  "Patates (Baby)",
  "Patates (Kumpirlik)",
  "Soğan",
  "Soğan Kuru",
  "Soğan (Arpacık)",
  "Soğan (Kırmızı)",
  "Soğan (Yeşil) Bağ",
  "Sarımsak",
  "Sarımsak (Taze)",
  "Havuç",
  "Turp",
  "Turp (Kırmızı)",
  "Turp (Fındık)",
  "Pancar",
  "Brokoli",
  "Karnabahar",
  "Lahana",
  "Lahana (Beyaz)",
  "Lahana (Kırmızı)",
  "Marul",
  "Marul (Aysberk)",
  "Marul (Düz)",
  "Marul (Kıvırcık)",
  "Ispanak",
  "Pazı",
  "Pazı Bağ",
  "Kereviz",
  "Pırasa",
  "Karadeniz Yaprağı",
  "Kuzu Kulağı",
  "Semizotu",
  "Semizotu Bağ",
  "Enginar",
  "Bamya",
  "Fasulye",
  "Bezelye",
  "Bakla",
  "Mısır",
  "Mantar",
  "Kuşkonmaz",

  "Roka",
  "Roka Bağ",
  "Nane",
  "Maydanoz",
  "Maydonoz",
  "Dereotu",
  "Fesleğen",
  "Tere",
  "Tere Bağ",
  "Tere Su",

  "Ceviz",
  "Badem",
  "Fındık",
  "Antep Fıstığı",
  "Zencefil",
];

import {
  ArrowUpRight,
  MapPin,
  Heart,
  Search,
  SlidersHorizontal,
  MessagesSquare,
  RefreshCw,
  Store,
  Layers,
  ChevronRight,
  X,
  Leaf,
  Map as MapIcon,
} from "lucide-react";
function fmtNum(v: any) {
  if (v == null) return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("tr-TR");
}

function fmtDate(d: any) {
  const s = String(d ?? "").trim();
  if (!s) return "—";
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return s;
  return dt.toLocaleDateString("tr-TR");
}

function fmtPrice(x: any) {
  const unit = x?.unit ? String(x.unit) : null;

  const ppu = x?.price_per_unit;
  const price = x?.price;
  const minP = x?.min_price;
  const maxP = x?.max_price;

  const hasPPU = ppu != null && Number.isFinite(Number(ppu));
  const hasPrice = price != null && Number.isFinite(Number(price));
  const hasMin = minP != null && Number.isFinite(Number(minP));
  const hasMax = maxP != null && Number.isFinite(Number(maxP));

  if (hasPPU) return { main: fmtNum(ppu), sub: unit ? `/ ${unit}` : "" };
  if (hasPrice) return { main: fmtNum(price), sub: "Toplam" };
  if (hasMin && hasMax)
    return { main: `${fmtNum(minP)} - ${fmtNum(maxP)}`, sub: "Aralık" };
  if (hasMin) return { main: fmtNum(minP), sub: "Min" };
  if (hasMax) return { main: fmtNum(maxP), sub: "Max" };
  return { main: "—", sub: "" };
}

function isVideoType(t: any): t is "video" {
  return String(t) === "video";
}

function getMedia(listing: any): { urls: string[]; types: MediaType[] } {
  const urls: string[] = Array.isArray(listing?.media_urls)
    ? listing.media_urls
    : [];
  const typesRaw: any[] = Array.isArray(listing?.media_types)
    ? listing.media_types
    : [];
  const types: MediaType[] = typesRaw.map((t) =>
    isVideoType(t) ? "video" : "image",
  );
  return {urls,types:urls.map((url,i):MediaType=>types[i]??(/\.(mov|mp4|webm)(\?|$)/i.test(url)?"video":"image"))};
}

async function fetchListingMediaFor(listingIds: string[]) {
  const map = new Map<string, { urls: string[]; types: MediaType[] }>();
  const uniq = Array.from(new Set(listingIds)).filter(Boolean);
  if (!uniq.length) return map;

  const { data, error } = await supabase
    .from("listing_media")
    .select("listing_id,url,type,media_type,sort_order")
    .in("listing_id", uniq)
    .order("sort_order", { ascending: true });

  if (error || !data) return map;

  for (const r of data as any[]) {
    const id = String(r.listing_id);
    const url = String(r.url);
    const type: MediaType = String(r.media_type ?? r.type) === "video" ? "video" : "image";
    const cur = map.get(id) ?? { urls: [], types: [] };
    cur.urls.push(url);
    cur.types.push(type);
    map.set(id, cur);
  }

  return map;
}

type SellerProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_premium?: boolean | null;
};

type SellerStats = {
  seller_id: string;
  listings_count: number;
  sales_count: number;
};

async function fetchSellerProfiles(sellerIds: string[]) {
  const map = new Map<string, SellerProfile>();
  const uniq = Array.from(new Set(sellerIds))
    .map((x) => String(x || "").trim())
    .filter((x) => x && x !== "null" && x !== "undefined");

  if (!uniq.length) return map;

  const { data, error } = await supabase.rpc("get_public_profiles", {
    ids: uniq,
  });

  if (error) {
    console.error(
      "get_public_profiles error:",
      (error as any)?.message ?? error,
    );
    return map;
  }

  for (const p of (data ?? []) as any[]) {
    map.set(String(p.id), {
      id: String(p.id),
      full_name: p.full_name ?? null,
      avatar_url: p.avatar_url ?? null,
      is_premium: p.is_premium ?? null,
    });
  }

  return map;
}

async function fetchSellerStats(sellerIds: string[]) {
  const map = new Map<string, SellerStats>();
  const uniq = Array.from(new Set(sellerIds))
    .map((x) => String(x || "").trim())
    .filter((x) => x && x !== "null" && x !== "undefined");

  if (!uniq.length) return map;

  try {
    const { data, error } = await supabase.rpc("get_seller_stats", {
      ids: uniq,
    });

    if (error) throw error;

    for (const r of (data ?? []) as any[]) {
      map.set(String(r.seller_id), {
        seller_id: String(r.seller_id),
        listings_count: Number(r.listings_count ?? 0) || 0,
        sales_count: Number(r.sales_count ?? 0) || 0,
      });
    }
  } catch {
    // boş
  }

  return map;
}

async function fetchListingViews(listingIds: string[]) {
  const map = new Map<string, number>();
  const uniq = Array.from(new Set(listingIds)).filter(Boolean);
  if (!uniq.length) return map;

  try {
    const { data, error } = await supabase.rpc("get_listing_views", {
      ids: uniq,
    });

    if (error) throw error;

    for (const r of (data ?? []) as any[]) {
      map.set(String(r.listing_id), Number(r.views ?? r.view_count ?? 0) || 0);
    }
  } catch {
    // boş
  }

  return map;
}

async function fetchMyFavoriteIds(userId: string) {
  const { data, error } = await supabase
    .from("listing_favorites")
    .select("listing_id")
    .eq("user_id", userId);

  if (error) throw error;

  return new Set((data ?? []).map((r: any) => String(r.listing_id)));
}

export default function PazarClient({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const tr=useHaLabel()
  const [me, setMe] = useState<string | null>(null);
  const [favSet, setFavSet] = useState<Set<string>>(new Set());
  const [busyFav, setBusyFav] = useState<string | null>(null);

  const [rows, setRows] = useState<any[]>([]);
  const [sellerMap, setSellerMap] = useState<Map<string, SellerProfile>>(
    new Map(),
  );
  const [sellerStats, setSellerStats] = useState<Map<string, SellerStats>>(
    new Map(),
  );
  const [viewsMap, setViewsMap] = useState<Map<string, number>>(new Map());

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [q, setQ] = useState(initialQuery);
  const [product, setProduct] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [onlyFeatured, setOnlyFeatured] = useState(false);

  const [locMap, setLocMap] = useState<LocationsMap>({});

  useEffect(() => {
    fetch("/locations.json")
      .then((r) => r.json())
      .then((j) => setLocMap(j || {}))
      .catch((e) => console.error("locations.json error", e));
  }, []);

  const cities = useMemo(
    () => Object.keys(locMap).sort((a, b) => a.localeCompare(b, "tr")),
    [locMap],
  );

  const districts = useMemo(() => {
    if (!city) return [];
    return Object.keys(locMap[city] || {}).sort((a, b) =>
      a.localeCompare(b, "tr"),
    );
  }, [locMap, city]);

  const neighborhoods = useMemo(() => {
    if (!city || !district) return [];
    return locMap[city]?.[district] || [];
  }, [locMap, city, district]);

  const [lbOpen, setLbOpen] = useState(false);
  const [lbTitle, setLbTitle] = useState("");
  const [lbUrls, setLbUrls] = useState<string[]>([]);
  const [lbTypes, setLbTypes] = useState<MediaType[]>([]);
  const [lbPosters, setLbPosters] = useState<Array<string | null>>([]);
  const [lbStart, setLbStart] = useState(0);

  async function toggleFavorite(listingId: string) {
    if (!me) {
      setErr("Favorilemek için giriş yapmalısın.");
      return;
    }

    setBusyFav(listingId);
    setErr(null);

    try {
      const isFav = favSet.has(String(listingId));

      if (isFav) {
        const { error } = await supabase
          .from("listing_favorites")
          .delete()
          .eq("user_id", me)
          .eq("listing_id", listingId);

        if (error) throw error;

        setFavSet((prev) => {
          const n = new Set(prev);
          n.delete(String(listingId));
          return n;
        });
      } else {
        const { error } = await supabase.from("listing_favorites").insert([
          {
            user_id: me,
            listing_id: listingId,
          },
        ]);

        if (error) throw error;

        setFavSet((prev) => {
          const n = new Set(prev);
          n.add(String(listingId));
          return n;
        });
      }
    } catch (e: any) {
      setErr(e?.message ? String(e.message) : "Favori işlemi başarısız");
    } finally {
      setBusyFav(null);
    }
  }

  const [kind, kindSet] = useState(""),
    [sorting, sort] = useState("default"),
    [show, expand] = useState(false),
    [exportOnly, setExport] = useState(false),
    [unit, setUnit] = useState("");
  const [page, setPage] = useState(0),
    [more, setMore] = useState(false),
    [refresh, reload] = useState(0);
  const currency = (s: string) => (s ? Number(s.replace(",", ".")) : null);
  const low = currency(minPrice),
    high = currency(maxPrice);
  const invalid =
    [low, high].some((n) => n != null && (!Number.isFinite(n) || n < 0)) ||
    (low != null && high != null && low > high);
  const n = [
    product,
    city,
    district,
    neighborhood,
    minPrice,
    maxPrice,
    onlyFeatured,
    exportOnly,
    unit,
  ].filter(Boolean).length;
  function reset() {
    setQ("");
    setProduct("");
    setCity("");
    setDistrict("");
    setNeighborhood("");
    setMinPrice("");
    setMaxPrice("");
    setOnlyFeatured(false);
    setExport(false);
    setUnit("");
    kindSet("");
    sort("default");
    if (initialQuery)
      window.history.replaceState(window.history.state, "", "/pazar");
  }
  useEffect(() => {
    let live = true;
    const { data } = supabase.auth.onAuthStateChange((_, session) => {
      if (!live) return;
      const uid = session?.user.id ?? null;
      setMe(uid);
      setFavSet(new Set());
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!me) return;
    let ok = true;
    fetchMyFavoriteIds(me)
      .then((x) => {
        if (ok) setFavSet(x);
      })
      .catch(() => {
        if (ok) setErr("Favoriler yüklenemedi.");
      });
    return () => {
      ok = false;
    };
  }, [me]);
  useEffect(()=>{
    const deadlines = rows.flatMap(x=>[Date.parse(x.valid_until||""),Date.parse(x.expires_at+"T23:59:59.999+03:00")+1]).filter(Number.isFinite);
    if (!deadlines.length) return;
    const end=Math.min(...deadlines);
    const timer=setTimeout(()=>reload(v=>v+1),Math.min(2147483647,Math.max(2000,end-Date.now()+250)));
    return ()=>clearTimeout(timer);
  },[rows]);
  useEffect(()=>{
    let t:number|undefined;
    const channel=supabase.channel("pazar-benefits").on("postgres_changes",{event:"UPDATE",schema:"public",table:"market_refresh"},()=>{
      if(t===undefined)t=window.setTimeout(()=>{t=undefined;if(!document.hidden && window.scrollY<500)reload(v=>v+1)},1800)
    }).subscribe();
    function resume(){if(!document.hidden && window.scrollY<500)reload(v=>v+1)}
    document.addEventListener("visibilitychange",resume);
    return ()=>{clearTimeout(t);document.removeEventListener("visibilitychange",resume);void supabase.removeChannel(channel)}
  },[]);
  const key = JSON.stringify([
    q,
    kind,
    sorting,
    product,
    city,
    district,
    neighborhood,
    low,
    high,
    onlyFeatured,
    exportOnly,
    unit,
    refresh,
  ]);
  const [loaded, setLoaded] = useState("");
  const offset = loaded === key ? page : 0;
  useEffect(() => {
    let live = true;
    const abort = new AbortController();
    setLoading(true);
    setErr(null);
    if (!offset) {
      setRows([]);
      setMore(false);
      setPage(0);
    }
    const timer = setTimeout(async () => {
      try {
        if (invalid) return;
        
        const limit = 18;
        let req = supabase
          .from("ha_market_feed")
          .select(
            "id,public_no,view_count,message_count,title,product_name,product_type,post_type,city,district,neighborhood,unit,price_per_unit,price,min_price,max_price,min_quantity,quantity,tier,valid_until,expires_at,created_at,seller_id,media_urls,media_types,export_ready",
          )
          ;
        if (kind) req = req.eq("post_type", kind);
        if (city) req = req.eq("city", city);
        if (district) req = req.eq("district", district);
        if (neighborhood) req = req.eq("neighborhood", neighborhood);
        if (product) req = req.eq("product_name", product);
        if (unit) req = req.eq("unit", unit);
        if (exportOnly) req = req.eq("export_ready", true);
        if (onlyFeatured) req = req.gte("tier",2);
        const byCode=/^HA-[A-F0-9]{14}$/i.test(q.trim()); if(byCode)req=req.eq("public_no",q.trim().toUpperCase());
        const words = (byCode?"":q)
          .replace(/[^\p{L}\p{N}]+/gu, " ")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 6);
        for (const word of words)
          req = req.or(
            [
              "title",
              "city",
              "district",
              "product_name",
              "product_type",
              "description",
              "market_name",
              "neighborhood",
            ]
              .map((k) => k + ".ilike.*" + word + "*")
              .join(","),
          );
        for (const [value, op] of [
          [low, "gte"],
          [high, "lte"],
        ] as const) {
          if (value != null)
            req = req.or(
              ["price_per_unit", "price", "min_price", "max_price"]
                .map((k, i, a) =>
                  i
                    ? "and(" +
                      a
                        .slice(0, i)
                        .map((v) => v + ".is.null")
                        .join(",") +
                      "," +
                      k +
                      "." +
                      op +
                      "." +
                      value +
                      ")"
                    : k + "." + op + "." + value,
                )
                .join(","),
            );
        }
        if (sorting === "default")
          req = req.order("tier",{ascending:false});
        if (sorting === "qty")
          req = req.order("quantity", { ascending: false, nullsFirst: false });
        const { data, error } = await req
          .order("created_at", { ascending: sorting === "old" })
          .order("id")
          .range(offset * limit, offset * limit + limit)
          .abortSignal(abort.signal);
        if (!live) return;
        if (error) throw error;
        const list: any[] = (data || []).slice(0, limit);
        const ids = list.map((x) => x.id),
          sellers = list.map((x) => x.seller_id);
        const [media, p, stats, v] = await Promise.all([
          fetchListingMediaFor(
            list.filter((x) => !getMedia(x).urls.length).map((x) => x.id),
          ),
          fetchSellerProfiles(sellers),
          fetchSellerStats(sellers),
          fetchListingViews(ids),
        ]);
        if (!live) return;
        const next = list.map((x) => {
          const m = media.get(x.id);
          return m ? { ...x, media_urls: m.urls, media_types: m.types } : x;
        });
        setSellerMap((old) => (offset ? new Map([...old, ...p]) : p));
        setSellerStats((old) => (offset ? new Map([...old, ...stats]) : stats));
        setViewsMap((old) => (offset ? new Map([...old, ...v]) : v));
        setRows((old) =>
          Array.from(
            new Map(
              [...(offset ? old : []), ...next].map((x) => [x.id, x]),
            ).values(),
          ),
        );
        setLoaded(key);
        setMore((data?.length ?? 0) > limit);
      } catch {
        if (live) setErr("İlanlar alınamadı. Yenile düğmesiyle tekrar dene.");
      } finally {
        if (live) setLoading(false);
      }
    }, 240);
    return () => {
      live = false;
      abort.abort();
      clearTimeout(timer);
    };
  }, [key, offset, invalid]);
  function pick(
    title: string,
    value: string,
    opts: string[],
    change: (v: string) => void,
  ) {
    return (
      <label>
        {title}
        <select value={value} onChange={(e) => change(e.target.value)}>
          <option value="">{tr("Tümü")}</option>
          {opts.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  const tiers=["Son ilanlar","Premium üyelerden","Öne çıkanlar","Vitrin","Vitrin Plus"];
  const groups=sorting==="default"?[4,3,2,1,0]:[-1];
  return (
    <section className="hx bazaar">
      <Lightbox
        open={lbOpen}
        title={lbTitle}
        urls={lbUrls}
        types={lbTypes}
        posters={lbPosters}
        startIndex={lbStart}
        onClose={() => setLbOpen(false)}
      />

      <div className="hx-hero">
        <div>
          <small>
            <Store size={16} /> <HaWord label={"HALAPP PAZAR"}/>
          </small>
          <h1><HaWord label={"Toptan pazar"}/></h1>
          <p><HaWord label={"Ürünü bul, fiyatı karşılaştır, doğrudan görüş."}/></p>
        </div>
        <div className="hx-tools">
          <Link href="/map">
            <MapIcon size={17} /> {tr("Harita")}
          </Link>
          <Link href="/my-listings">
            {tr("İlanlarım")} <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      <div className="hx-bar">
        <div className="hx-find">
          <Search />
          <input
            type="search"
            value={q}
            placeholder={tr("Ürün, il veya ilçe ara")+" · HA-…"}
            aria-label={tr("İlanlarda ara")}
            onChange={(e) => setQ(e.target.value)}
            maxLength={100}
          />
        </div>
        <button
          className="hx-btn"
          aria-expanded={show}
          onClick={() => expand(!show)}
        >
          <SlidersHorizontal size={16} />
          <HaWord label={"Filtreler"}/> {n || ""}
        </button>
        <button
          className="hx-btn"
          aria-label="Yenile"
          onClick={() => reload((a) => a + 1)}
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {show && (
        <div className="hx-filters">
          {pick("Ürün", product, PRODUCTS, setProduct)}
          {pick("İl", city, cities, (v) => {
            setCity(v);
            setDistrict("");
            setNeighborhood("");
          })}
          {pick("İlçe", district, districts, (v) => {
            setDistrict(v);
            setNeighborhood("");
          })}
          {pick("Mahalle", neighborhood, neighborhoods, setNeighborhood)}
          {pick("Birim", unit, ["kg", "ton", "adet", "kasa"], (v) => {
            setUnit(v);
            if (!v && sorting === "qty") sort("default");
          })}
          <label>
            <HaWord label={"En az ₺"}/>
            <input
              inputMode="decimal"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
          </label>
          <label>
            <HaWord label={"En çok ₺"}/>
            <input
              inputMode="decimal"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={onlyFeatured}
              onChange={(e) => setOnlyFeatured(e.target.checked)}
            />{" "}
            <HaWord label={"Vitrin ve öne çıkanlar"}/>
          </label>
          <label>
            <input
              type="checkbox"
              checked={exportOnly}
              onChange={(e) => setExport(e.target.checked)}
            />{" "}
            <HaWord label={"İhracata hazır"}/>
          </label>
          <button className="hx-btn" onClick={() => expand(false)}>
            <HaWord label={"Sonuçlara dön"}/>
          </button>
        </div>
      )}
      <div className="hx-row">
        <div className="hx-tabs">
          {[
            ["", "Tümü"],
            ["product", "Satılık"],
            ["demand", "Alım"],
          ].map(([k, t]) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => kindSet(k)}
            >
              {tr(t)}
            </button>
          ))}
        </div>
        <select
          aria-label={tr("Sıralama")}
          value={sorting}
          onChange={(e) => sort(e.target.value)}
        >
          <option value="default">{tr("Öne çıkanlar önce")}</option>
          <option value="new">{tr("En yeni")}</option>
          <option value="old">{tr("En eski")}</option>
          {unit && <option value="qty">Miktar azalan</option>}
        </select>
        {(!!n || !!kind || !!q || sorting !== "default") && (
          <button onClick={reset}>
            <X size={15} />
            <HaWord label={"Temizle"}/>
          </button>
        )}
      </div>
      {invalid ? (
        <p role="alert"><HaWord label={"Geçerli bir fiyat aralığı gir."}/></p>
      ) : err ? (
        <p role="alert">{err}</p>
      ) : null}
      {groups.map(tier=>{
        const entries=tier<0?rows:rows.filter(x=>x.tier===tier);
        if(!entries.length)return null;
        return <section className="ha-shelf" data-tier={tier} key={tier}>
        {tier>=0 && <header><h2>{tier>0 && <span aria-hidden>✦ </span>}{tr(tiers[tier])}</h2>
        {tier>1 && <Link href="/my-listings">{tr("İlanlarım")} ↗</Link>}</header>}
        <div className="hx-cards">
        {entries.map((x) => {
          const { urls, types } = getMedia(x),
            seller = sellerMap.get(x.seller_id),
            price = fmtPrice(x),
            fav = favSet.has(x.id),
            stats = sellerStats.get(x.seller_id);
          const demand = x.post_type === "demand",
            title = x.title || x.product_name || "İlan",
            link = "/pazar/" + x.public_no;
          return (
            <article key={x.id} data-paid={x.tier>1}>
              <div className="hx-cover">
                {urls.length ? (
                  <SquareMedia
                    compact
                    title={title}
                    urls={urls}
                    types={types}
                    onOpen={(i, p) => {
                      setLbUrls(urls);
                      setLbTypes(types);
                      setLbStart(i);
                      setLbTitle(title);
                      setLbPosters(p);
                      setLbOpen(true);
                    }}
                  />
                ) : (
                  <Link href={link} aria-label={title}>
                    <Leaf size={48} />
                  </Link>
                )}
                <span className={demand ? "hx-buy" : ""}>
                  {tr(demand ? "Alım" : "Satılık")}
                </span>
                <button
                  aria-label={fav ? "Favoriden çıkar" : "Favorilere ekle"}
                  aria-pressed={fav}
                  disabled={!!busyFav}
                  onClick={() => toggleFavorite(x.id)}
                >
                  <Heart size={18} fill={fav ? "currentColor" : "none"} />
                </button>
              </div>
              <div className="hx-body">
                {tier<0 && x.tier>0 && <strong className="ha-medal">✦ {tr(tiers[x.tier])}</strong>}
                <small>
                  <MapPin size={14} />
                  {[x.city, x.district].filter(Boolean).join(" · ") ||
                    "Konum belirtilmedi"}
                </small>
                <Link href={link}>
                  <h2>{title}</h2>
                </Link>
                <div className="hx-facts">
                  <b>
                    {price.main === "—" ? tr("Fiyat sor") : price.main + " ₺"}{" "}
                    <small>{price.sub}</small>
                  </b>
                  {(x.quantity ?? x.min_quantity) != null && (
                    <span>
                      {x.quantity == null ? "Min. " : ""}
                      {fmtNum(x.quantity ?? x.min_quantity)} {x.unit}
                    </span>
                  )}
                </div>
                <small className="flex-wrap tabular-nums">
                  <span>{fmtDate(x.created_at)}</span> · <span dir="ltr">{x.public_no}</span>
                  <span className="flex w-full flex-wrap items-center gap-1"><Eye size={14}/> {fmtNum(Number(x.view_count||0)+Number(viewsMap.get(x.id)||0))} <HaWord label="görüntüleme"/>
                  <ChatIcon size={14} className="ms-2"/> {fmtNum(x.message_count||0)} <HaWord label="mesajlaşma"/>{x.export_ready?" · "+tr("İhracata hazır"):""}</span>
                </small>
                <div className="ha-merchant"><SellerChip
                  compact
                  name={seller?.full_name || (demand ? "Alıcı" : "Satıcı")}
                  avatarUrl={seller?.avatar_url || null}
                  sub={[
                    seller?.is_premium ? "Premium" : "",
                    stats
                      ? stats.listings_count +
                        " ilan · " +
                        stats.sales_count +
                        " satış"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
                </div><div className="hx-links">
                  <Link href={link}>
                    {tr("Detay")} <ChevronRight size={16} />
                  </Link>
                  {x.seller_id && me !== x.seller_id && (
                    <ListingChat seller={x.seller_id} id={x.id} code={x.public_no}/>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      </section>})}
      <div className="hx-center" role="status">
        {loading ? (
          tr("İlanlar yükleniyor…")
        ) : !rows.length && !invalid && !err ? (
          <>
            <Layers /> {tr("Eşleşen ilan bulunamadı.")}{" "}
            <button className="hx-btn" onClick={reset}>
              <HaWord label={"Filtreleri temizle"}/>
            </button>
          </>
        ) : more && !err ? (
          <button className="hx-btn" onClick={() => setPage((a) => a + 1)}>
            <HaWord label={"Daha fazla göster"}/>
          </button>
        ) : null}
      </div>
    </section>
  );
}
