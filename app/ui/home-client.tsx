"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Map,
  Search,
  Plus,
  Leaf,
  Smartphone,
  Store,
  MessageCircle,
  ScrollText,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { PLAY_STORE } from "@/lib/play-store";
import { useMe } from "@/lib/me";

const TurkeyHeatMap = dynamic(() => import("@/components/map/TurkeyHeatMap"), {
  loading: () => (
    <p role="status" className="py-8">
      Harita yükleniyor…
    </p>
  ),
});

type Listing = {
  id: string;
  product_name?: string;
  title?: string;
  city?: string;
  district?: string;
  price?: number;
  price_per_unit?: number;
  min_price?: number;
  max_price?: number;
  post_type?: string;
  unit?: string;
  media_urls?: string[];
  media_types?: string[];
  listing_media?: { url?: string; thumb_url?: string; media_type?: string }[];
};

const tl = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
function price(item: Listing) {
  const value = item.price_per_unit ?? item.price;
  const range = [item.min_price, item.max_price].filter(
    (n): n is number => n != null,
  );
  const values = value != null ? [value] : range;
  if (!values.length || values.some((n) => !Number.isFinite(Number(n))))
    return "Fiyat sor";
  return (
    values.map((n) => tl.format(n)).join(" – ") +
    " ₺" +
    (item.unit ? " / " + item.unit : "")
  );
}

function ListingCard({ item }: { item: Listing }) {
  const [failed, setFailed] = useState(false);
  const image =
    item.listing_media
      ?.map((m) => m.thumb_url || (m.media_type !== "video" && m.url))
      .find(Boolean) ||
    item.media_urls?.find((_, i) => item.media_types?.[i] !== "video");
  const title = item.product_name || item.title || "İlan";
  return (
    <Link
      href={`/pazar/${item.id}`}
      className="group min-w-0 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm transition hover:shadow-md dark:border-white/10 dark:bg-white/5"
    >
      <div className="relative grid aspect-[1.5] place-items-center overflow-hidden bg-[#e0edda]">
        {image &&
        !failed &&
        /^https:\/\//.test(image) &&
        !/\.(mp4|mov|webm)(\?|$)/i.test(image) ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
          />
        ) : (
          <Leaf size={40} className="text-emerald-800" />
        )}
        <span className="absolute left-2 top-2 rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold text-[#144338]">
          {item.post_type === "request" ? "Alım talebi" : "Satılık"}
        </span>
      </div>
      <div className="p-3 sm:p-4">
        <h3 className="truncate font-bold sm:text-lg">{title}</h3>
        <div className="mt-1 flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300">
          <MapPin size={14} className="shrink-0" />
          <span className="truncate">
            {[item.district, item.city].filter(Boolean).join(", ") || "Türkiye"}
          </span>
        </div>
        <p className="mt-3 text-sm font-bold text-emerald-800 dark:text-emerald-300 sm:text-base">
          {price(item)}
        </p>
      </div>
    </Link>
  );
}

function MarketFeed() {
  const [items, setItems] = useState<Listing[] | null>(null);
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (document.hidden) return;
    const id = ++generation.current;
    try {
      const result = await supabase.rpc("get_home_market_items", {
        limit_count: 8,
      });
      if (id !== generation.current) return;
      if (result.error || !Array.isArray(result.data)) throw new Error();
      setItems(result.data);
      setError(false);
    } catch {
      if (id === generation.current) setError(true);
    }
  }, []);
  useEffect(() => {
    void refresh();
    let queued: number | undefined;
    function changed() {
      if (queued !== undefined || document.hidden) return;
      queued = window.setTimeout(() => {
        queued = undefined;
        void refresh();
      }, 1200);
    }
    const ch = supabase
      .channel("home-live-market")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "listings" },
        changed,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "listing_media" },
        changed,
      )
      .subscribe();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++generation.current;
      window.clearTimeout(queued);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      void supabase.removeChannel(ch);
    };
  }, [refresh]);
  return (
    <section className="mt-9 sm:mt-12" aria-labelledby="latest">
      <div className="mb-5 flex items-center justify-between gap-2">
        <h2
          id="latest"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          Son ilanlar
        </h2>
        <Link
          className="flex items-center gap-1 py-2 text-sm font-bold text-emerald-800 dark:text-emerald-300"
          href="/pazar"
        >
          Tümünü gör <ArrowRight size={17} />
        </Link>
      </div>
      {error && (
        <p role="status" className="mb-4 text-sm">
          İlanlar güncellenemedi.{" "}
          <button onClick={refresh} className="font-semibold underline">
            Tekrar dene
          </button>
        </p>
      )}
      {items?.length === 0 && (
        <p>
          Şu anda aktif ilan yok.{" "}
          <Link className="underline" href="/create-listing">
            İlan ver
          </Link>
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {items?.map((item) => (
          <ListingCard key={item.id} item={item} />
        ))}
        {!items &&
          !error &&
          [1, 2, 3, 4].map((n) => (
            <div
              key={n}
              aria-hidden
              className="aspect-square rounded-2xl bg-black/5 motion-safe:animate-pulse dark:bg-white/10"
            />
          ))}
      </div>
    </section>
  );
}

export default function HomeClient() {
  const { userId, authed } = useMe();
  const [loadMap, setLoadMap] = useState(false);
  const mapSlot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mapSlot.current || !("IntersectionObserver" in window)) {
      setLoadMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: "350px" },
    );
    observer.observe(mapSlot.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!userId) return;
    async function touch() {
      if (!document.hidden)
        await supabase
          .from("profiles")
          .update({ last_seen: new Date().toISOString() })
          .eq("id", userId);
    }
    void touch();
    const timer = window.setInterval(touch, 60000);
    return () => window.clearInterval(timer);
  }, [userId]);
  const create = authed ? "/create-listing" : "/auth?next=%2Fcreate-listing";
  return (
    <>
      <section className="relative isolate overflow-hidden rounded-[26px] bg-[#103e33] text-white sm:rounded-[32px]">
        <img
          src="/hasat.svg"
          alt=""
          fetchPriority="high"
          className="pointer-events-none absolute -right-10 -top-4 -z-10 w-44 sm:-right-32 sm:top-0 sm:w-[430px] lg:inset-y-0 lg:-right-6 lg:h-full lg:w-[52%] lg:object-contain"
        />
        <div className="p-5 pb-7 pt-7 sm:w-[67%] sm:p-10 lg:w-[59%] lg:p-12">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-[#daf5a0] sm:text-xs">
            <Leaf size={16} /> HalApp Pazar
          </p>
          <h1 className="mt-7 text-[clamp(29px,7.6vw,54px)] font-bold leading-[1.06] tracking-[-.045em] sm:mt-5">
            Meyve ve sebze
            <br />
            <span className="text-[#dcf7a6]">toptan pazarı</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#e2eee9] sm:text-base">
            Ürün ve şehir bazında ilanları karşılaştır, üretici ve alıcılarla
            doğrudan görüş.
          </p>
          <form
            action="/pazar"
            role="search"
            className="mt-6 flex items-center gap-2 rounded-2xl bg-white p-1.5 text-[#13382e]"
          >
            <Search size={20} className="ml-2 shrink-0" aria-hidden />
            <input
              name="q"
              type="search"
              aria-label="Ürün veya şehir ara"
              maxLength={100}
              placeholder="Ürün veya şehir ara"
              className="min-w-0 flex-1 bg-transparent py-2 text-base placeholder:text-zinc-500"
            />
            <button className="h-11 rounded-xl bg-[#daf59c] px-4 text-sm font-bold hover:bg-[#c7ed75] sm:px-6">
              Ara
            </button>
          </form>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <Link
              className="flex items-center gap-1.5 hover:underline"
              href="/pazar"
            >
              <Store size={17} /> Pazarı gez
            </Link>
            <Link
              className="flex items-center gap-1.5 hover:underline"
              href={create}
            >
              <Plus size={17} /> İlan ver
            </Link>
            <a
              className="flex items-center gap-1.5 hover:underline"
              href="#live-map"
            >
              <Map size={17} /> Harita
            </a>
          </div>
        </div>
      </section>
      <MarketFeed />
      <section
        id="features"
        className="mt-12 grid gap-4 sm:grid-cols-3"
        aria-label="Hızlı erişim"
      >
        {[
          {
            icon: ScrollText,
            title: "İlan oluştur",
            href: create,
            text: "Ürününü veya alım talebini pazara ekle.",
          },
          {
            icon: MessageCircle,
            title: "Mesajlar",
            href: "/conversations",
            text: "Teklifleri ve görüşmelerini takip et.",
          },
          {
            icon: Smartphone,
            title: "Google Play’den indir",
            href: PLAY_STORE,
            text: "HalApp’i Android telefonunda kullan.",
          },
        ].map(({ icon: Icon, title, href, text }) => (
          <a
            key={title}
            href={href}
            className="rounded-2xl border border-emerald-800/10 bg-emerald-50 p-5 text-emerald-950 transition hover:bg-emerald-100 dark:bg-emerald-950 dark:text-white dark:hover:bg-emerald-900"
          >
            <div className="flex items-center gap-2 font-bold">
              <Icon size={20} />
              {title}
              <ArrowUpRight className="ml-auto" size={18} />
            </div>
            <p className="mt-2 text-sm opacity-80">{text}</p>
          </a>
        ))}
      </section>
      <div id="live-map" ref={mapSlot} className="min-h-40">
        {loadMap ? (
          <TurkeyHeatMap />
        ) : (
          <div>
            <Link className="mt-8 inline-block font-bold" href="/map">
              Türkiye pazar haritasını aç →
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
