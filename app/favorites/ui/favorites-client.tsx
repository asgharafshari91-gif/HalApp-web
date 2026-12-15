"use client";;



import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import {Banner,Find,Cover,Info,Detail,Price,useViews,live,match} from "@/components/MarketDeck";
import {useHaLabel} from "@/components/HaLocale";
type MediaType = "image" | "video";

function isVideoType(t: any): t is "video" {
  return String(t) === "video";
}

function getMedia(listing: any): { urls: string[]; types: MediaType[] } {
  const urls: string[] = Array.isArray(listing?.media_urls) ? listing.media_urls : [];
  const typesRaw: any[] = Array.isArray(listing?.media_types) ? listing.media_types : [];
  const types: MediaType[] = typesRaw.map((t) => (isVideoType(t) ? "video" : "image"));
  const len = Math.min(urls.length, types.length);
  return { urls: urls.slice(0, len), types: types.slice(0, len) };
}

// listing_media fallback
async function fetchListingMediaFor(listingIds: string[]) {
  const map = new Map<string, { urls: string[]; types: MediaType[] }>();
  if (!listingIds.length) return map;

  const { data, error } = await supabase
    .from("listing_media")
    .select("listing_id,url,type,sort_order")
    .in("listing_id", listingIds)
    .order("sort_order", { ascending: true });

  if (error || !data) return map;

  for (const r of data as any[]) {
    const id = String(r.listing_id);
    const url = String(r.url);
    const type: MediaType = String(r.type) === "video" ? "video" : "image";
    const cur = map.get(id) ?? { urls: [], types: [] };
    cur.urls.push(url);
    cur.types.push(type);
    map.set(id, cur);
  }
  return map;
}

/**
 * ✅ listing_favorites tablosu:
 * id, user_id, listing_id, created_at
 */
async function fetchFavoriteListingIds(userId: string) {
  const { data, error } = await supabase
    .from("listing_favorites")
    .select("listing_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? [])
    .map((r: any) => r.listing_id)
    .filter(Boolean)
    .map(String);
}

/** ✅ Satıcı profilleri (profiles tablosu varsayımı)
 * Beklenen kolonlar:
 * - id (uuid) -> user id
 * - full_name (text) veya name/username
 * - avatar_url (text)
 *
 * Eğer sende kolon isimleri farklıysa: aşağıdaki select’te düzelt.
 */
type SellerProfile = { id: string; full_name: string | null; avatar_url: string | null };

async function fetchSellerProfiles(sellerIds: string[]) {
  const map = new Map<string, SellerProfile>();
  if (!sellerIds.length) return map;

  const uniq = Array.from(new Set(sellerIds)).filter(Boolean);

  // 1) profiles
  const { data, error } = await supabase
    .from("profiles_public")
    .select("id, full_name, avatar_url")
    .in("id", uniq);

  if (!error && data) {
    for (const p of data as any[]) {
      map.set(String(p.id), {
        id: String(p.id),
        full_name: p.full_name ?? null,
        avatar_url: p.avatar_url ?? null,
      });
    }
  }

  return map;
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  const letter = (name?.trim()?.[0] ?? "U").toUpperCase();
  return (
    <div className="relative h-11 w-11 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900/40">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-sm font-black text-zinc-700 dark:text-zinc-200">
          {letter}
        </div>
      )}
    </div>
  );
}

export default function FavoritesClient() {
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [q, setQ] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [sellerMap, setSellerMap] = useState<Map<string, SellerProfile>>(new Map());

  // Lightbox
  const views=useViews(items),tr=useHaLabel()
  const [chosen,choose]=useState<string[]>([]),[mode,modeSet]=useState("all"),[city,town]=useState("")
  const compare=items.filter(x=>chosen.includes(x.id))
  async function load() {
    setLoading(true);
    setErr(null);
    setToast(null);

    try {
      const {
        data: { user },
        error: uerr,
      } = await supabase.auth.getUser();

      if (uerr || !user){setItems([]);choose([]);setErr("Giriş gerekli");return}
      if (!user?.id) throw new Error("Giriş yapılmamış. Lütfen giriş yap.");

      // 1) favori listing id’leri
      const favIds = await fetchFavoriteListingIds(user.id);

      if (!favIds.length) {
        setItems([]);choose([]);
        setSellerMap(new Map());
        return;
      }

      // 2) listings
      const { data: listings, error: lerr } = await supabase
        .from("listings")
        .select(
          [
            "id","status","archived_at","public_no","view_count","message_count","post_type","quantity",
            "title",
            "description",
            "product_name",
            "product_type",
            "city",
            "district",
            "neighborhood",
            "market_name",
            "unit",
            "price_per_unit",
            "price",
            "min_price",
            "max_price",
            "is_active",
            "is_boosted",
            "expires_at",
            "created_at",
            "seller_id",
            "media_urls",
            "media_types",
            "deleted_at",
          ].join(",")
        )
        .in("id", favIds)
        .is("deleted_at", null);

      if (lerr) throw lerr;

      // 3) listing_media fallback
      const mediaMap = await fetchListingMediaFor(favIds);

      // 4) favori sırasına göre sırala
      const byId = new Map((listings ?? []).map((x: any) => [String(x.id), x]));
      const ordered = favIds
        .map((id) => byId.get(String(id)))
        .filter(Boolean)
        .map((x: any) => {
          const cur = getMedia(x);
          if ((!cur.urls || cur.urls.length === 0) && mediaMap.has(String(x.id))) {
            const m = mediaMap.get(String(x.id))!;
            return { ...x, media_urls: m.urls, media_types: m.types };
          }
          return x;
        });

      setItems(ordered);choose(a=>a.filter(id=>ordered.some((x:any)=>x.id===id)));

      // 5) seller profiles
      const sellerIds = ordered.map((x: any) => String(x.seller_id)).filter(Boolean);
      const smap = await fetchSellerProfiles(sellerIds);
      setSellerMap(smap);
    } catch (e: any) {
      setErr(e?.message ? String(e.message) : "Favoriler yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered=items.filter(x=>match(x,q)&&(!city||x.city===city)&&(mode==="all"||mode==="live"&&live(x)||mode==="buy"&&x.post_type==="demand"||mode==="sell"&&x.post_type!=="demand"))
  async function removeFavorite(listingId: string) {
    setBusyId(listingId);
    setToast(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id) throw new Error("Giriş yapılmamış.");

      const { error } = await supabase
        .from("listing_favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("listing_id", listingId);

      if (error) throw error;

      setItems((prev) => prev.filter((x) => String(x.id) !== String(listingId)));
      choose(a=>a.filter(i=>i!==listingId)); setToast({ type: "ok", msg: "Favorilerden çıkarıldı." });
    } catch (e: any) {
      setToast({ type: "err", msg: e?.message ? String(e.message) : "Silme hatası" });
    } finally {
      setBusyId(null);
    }
  }

  return (
<div className="md-wrap mx-auto max-w-6xl py-6">
<Banner title="Favorilerim" subtitle="Fiyat, miktar ve konumu karşılaştırmak için en fazla üç ilan seç."><a href="/pazar">{tr("Pazarı keşfet")} ↗</a></Banner>
<div className="md-tools"><Find q={q} setQ={setQ}/><select value={mode} onChange={e=>modeSet(e.target.value)} aria-label={tr("Filtreler")}>{["Tümü","Yayında","Alım","Satılık"].map((n,i)=><option key={i} value={["all","live","buy","sell"][i]}>{tr(n)}</option>)}</select>
<select value={city} onChange={e=>town(e.target.value)} aria-label={tr("Şehir")}><option value="">{tr("Tüm şehirler")}</option>{Array.from(new Set(items.map(x=>String(x.city||"")).filter(Boolean))).sort().map(c=><option key={c}>{c}</option>)}</select>
<button disabled={loading} onClick={()=>load()}>{tr("Yenile")}</button></div>
{compare.length>0&&<section className="md-compare"><header className="md-row"><h2>{tr("Karşılaştır")} · {compare.length}/3</h2><button onClick={()=>choose([])}>{tr("Temizle")}</button></header>
<div>{compare.map(x=><section key={x.id}><strong>{x.title}</strong><Price x={x}/><span>{x.quantity??"—"} {x.unit} · {x.city} / {x.district}</span><span>{tr(live(x)?"Yayında":"Kapalı")} · {x.post_type==="demand"?tr("Alım"):tr("Satılık")}</span><Detail x={x}/><button onClick={()=>choose(a=>a.filter(v=>v!==x.id))}>{tr("Çıkar")}</button></section>)}</div></section>}
{toast&&<p role="status">{toast.msg}</p>}
{err==="Giriş gerekli"&&<a className="inline-flex rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white" href="/auth?next=/favorites">{tr("Giriş Yap")} →</a>}
{loading||err||!filtered.length?<div className="md-empty" role="status">{loading?tr("Favoriler yükleniyor..."):err||(!items.length?tr("Henüz favori ilan yok."):<button onClick={()=>{town("");modeSet("all");setQ("")}}>{tr("Sonuç yok. Filtreleri temizle")}</button>)}</div>:
<div className="md-grid">{filtered.map(x=>{const seller=sellerMap.get(x.seller_id),selected=chosen.includes(x.id)
return <article key={x.id}><Cover x={x}/><div className="md-body"><Info x={x} views={views[x.id]}/>
<div className="md-row"><Avatar name={seller?.full_name||tr("Kullanıcı")} url={seller?.avatar_url||null}/>{seller?.full_name||tr("Kullanıcı")}</div>
<div className="md-actions"><Detail x={x}/><button aria-pressed={selected} disabled={!selected&&compare.length>=3} onClick={()=>choose(a=>selected?a.filter(k=>k!==x.id):[...a,x.id])}>{selected?"✓ ":""}{tr("Karşılaştır")}</button></div>
<div className="md-row">{live(x)&&<a href={"/ticaret?id="+x.public_no}>{tr("Ticaret merkezi")} ↗</a>}<button className="danger" disabled={!!busyId} onClick={()=>removeFavorite(x.id)}>{tr("Favoriden çıkar")}</button></div></div></article>})}</div>}
</div>)}
