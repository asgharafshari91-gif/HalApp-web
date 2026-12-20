"use client";;
import {HaWord,useHaLabel,useAppLanguage} from "@/components/HaLocale";


import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import {
  Heart, MoreHorizontal, ArrowRight,
  BadgeCheck,
  ShieldCheck,
  Truck,
  Globe,
  Sprout,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Map,
  Search,
  Plus,
  Leaf,
  Smartphone,
  Store,
  Play,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { PLAY_STORE } from "@/lib/play-store";
import { useMe } from "@/lib/me";

const PhoneMarket=dynamic(()=>import("./PhoneMarket"),{ssr:false})
const PhoneForm=dynamic(()=>import("../create-listing/CreateListingClient"),{ssr:false})
const TurkeyHeatMap = dynamic(() => import("@/components/map/TurkeyHeatMap"), {
  loading: () => (
    <p role="status" className="py-8">
      <HaWord label={"Harita yükleniyor…"}/>
    </p>
  ),
});

type Listing = {
  public_no?:string;
  id: string;
  created_at?: string;
  quantity?:number; min_quantity?:number; seller_id?:string; tier?:number;
  seller?:string; avatar?:string; verified_seller?:boolean; export_ready?:boolean;
  cold_chain?:boolean; transport_included?:boolean; packaging_type?:string; seller_type?:string;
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
    (item.unit && (item.price_per_unit != null || item.price == null) ? " / " + item.unit : "")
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
      href={`/pazar/${item.public_no||item.id}`}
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
          {(item.post_type === "request" || item.post_type === "demand") ? "Alım talebi" : "Satılık"}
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

function useMarket() {
  const [items, setItems] = useState<Listing[] | null>(null);
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const firstSeen = useRef<number|null>(null);
  const seen = useRef(new Set<string>());
  const [queue,notify]=useState<Listing[]>([]);
  const notice=queue[0]??null;
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>notify(q=>q.slice(1)),4800);
    return ()=>clearTimeout(timer);
  },[notice]);
  const refresh = useCallback(async () => {
    if (document.hidden) return;
    const id = ++generation.current;
    try {
      const result = await supabase.rpc("get_home_market_items", {
        limit_count: 8,
      });
      if (id !== generation.current) return;
      if (result.error || !Array.isArray(result.data)) throw new Error();
      const next:Listing[]=result.data;
      if(next.length){
        const {data}=await supabase.from("ha_market_feed")
          .select("id,public_no,quantity,min_quantity,seller_id,tier,verified_seller,export_ready,cold_chain,packaging_type,transport_included,seller_type")
          .in("id",next.map(x=>x.id));
        if(data?.length){
          const ids=Array.from(new Set(data.map(x=>x.seller_id).filter(Boolean)));
          const profiles=ids.length?(await supabase.rpc("get_public_profiles",{ids})).data:[];
          for(const x of next){
            const detail=data.find(row=>row.id===x.id);
            const p=Array.isArray(profiles)?profiles.find(p=>p.id===detail?.seller_id):null;
            Object.assign(x,detail,{seller:p?.full_name,avatar:p?.avatar_url});
          }
        }
      }
      if(id!==generation.current)return;
      const stamp=(x:Listing)=>Date.parse(x.created_at||"")||0;
      const last=firstSeen.current;
      const fresh=next.filter(x=>last!==null && stamp(x)>=last && !seen.current.has(x.id));
      firstSeen.current=Math.max(last??0,...next.map(stamp));
      seen.current=new Set(next.map(x=>x.id));
      notify(q=>[...q.filter(x=>seen.current.has(x.id)),...fresh.reverse()].slice(-8));
      setItems(next);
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
        { event: "UPDATE", schema: "public", table: "market_refresh" },
        changed,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") changed();
      });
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
  return { items, error, refresh, notice };
}
function MarketFeed({ items, error, refresh }: ReturnType<typeof useMarket>) {
  return (
    <section className="mt-9 sm:mt-12" aria-labelledby="latest">
      <div className="mb-5 flex items-center justify-between gap-2">
        <h2
          id="latest"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          <HaWord label={"Son ilanlar"}/>
        </h2>
        <Link
          className="flex items-center gap-1 py-2 text-sm font-bold text-emerald-800 dark:text-emerald-300"
          href="/pazar"
        > <HaWord label={"Tümünü gör"}/> <ArrowRight size={17} />
        </Link>
      </div>
      {error && (
        <p role="status" className="mb-4 text-sm">
          <HaWord label={"İlanlar güncellenemedi."}/>{" "}
          <button onClick={refresh} className="font-semibold underline">
            <HaWord label={"Tekrar dene"}/>
          </button>
        </p>
      )}
      {items?.length === 0 && (
        <p>
          <HaWord label={"Şu anda aktif ilan yok."}/>{" "}
          <Link className="underline" href="/create-listing"> <HaWord label={"İlan ver"}/> </Link>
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

function ExpandCard({
  icon,
  title,
  text,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  detail: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen((v) => !v)}
      className="group relative w-full overflow-hidden rounded-[28px] border border-black/10 bg-white/75 p-5 text-left shadow-[0_24px_90px_rgba(0,0,0,0.065)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/30 hover:shadow-[0_34px_120px_rgba(34,197,94,.16)] dark:border-white/10 dark:bg-white/[0.045] sm:rounded-[34px] sm:p-6"
    >
      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-emerald-500/16 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent" />
      </div>

      <div className="relative">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-2xl ring-1 ring-emerald-500/20 transition-transform duration-300 group-hover:scale-110">
          {icon}
        </div>

        <h3 className="mt-5 text-lg font-black text-zinc-950 dark:text-white">
          {title}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-white/60">
          {text}
        </p>

        <div
          className={[
            "grid transition-all duration-300",
            open
              ? "mt-5 grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0",
          ].join(" ")}
        >
          <div className="overflow-hidden">
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm font-semibold leading-relaxed text-emerald-950 dark:text-emerald-100">
              {detail}
            </div>
          </div>
        </div>

        <div className="mt-5 inline-flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-300">
          {open ? "Detayı kapat" : "Detayı gör"}
          <span>{open ? "↑" : "→"}</span>
        </div>
      </div>
    </button>
  );
}

function AccountCTA() {
  const me = useMe();

  const displayName = useMemo(() => {
    const p: any = me.profile ?? null;
    return (p?.company_name || p?.full_name || "HalApp Kullanıcısı").toString();
  }, [me.profile]);

  const avatarUrl = useMemo(() => {
    const p: any = me.profile ?? null;
    return (p?.avatar_url ?? "") as string;
  }, [me.profile]);

  if (me.loading) {
    return (
      <div className="inline-flex h-14 w-full items-center justify-center rounded-2xl border border-black/10 bg-white/70 px-4 text-sm font-black text-zinc-500 dark:border-white/10 dark:bg-white/[0.055] dark:text-white/50 sm:w-auto">
        <HaWord label={"Yükleniyor..."}/>
      </div>
    );
  }

  if (!me.authed) {
    return (
      <a
        href="/auth"
        className="inline-flex h-14 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 text-sm font-black text-emerald-800 transition hover:bg-emerald-500/15 dark:text-emerald-200 sm:w-auto"
      >
        <HaWord label={"Giriş Yap"}/>
      </a>
    );
  }

  return (
    <a
      href="/profile"
      className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-black/10 bg-white/70 px-4 pr-6 text-sm font-black text-zinc-900 transition hover:bg-white dark:border-white/10 dark:bg-white/[0.055] dark:text-white dark:hover:bg-white/[0.09] sm:w-auto"
    >
      <span className="relative h-9 w-9 overflow-hidden rounded-2xl bg-emerald-500/12 ring-1 ring-emerald-500/20">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Profil"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-xs font-black text-emerald-700 dark:text-emerald-200">
            <HaWord label={"HA"}/>
          </span>
        )}
      </span>

      <span className="max-w-[150px] truncate">{displayName}</span>
    </a>
  );
}

function PhoneEmblem({size}:{size:number}){
  return <span className="ha-emblem" style={{width:size,height:size}} aria-hidden="true">
    <style>{`
      .ha-emblem{isolation:isolate;position:relative;display:inline-grid;flex:none;overflow:hidden;border-radius:28%;padding:2px;box-shadow:0 2px 8px #ad741c40;background:#c48b30}
      .ha-emblem::before{content:"";position:absolute;inset:-30%;z-index:-1;background:conic-gradient(#b27118,#ffdc78,#fff9d6,#d69325,#996115,#ffd975,#fff9dc,#b27118);animation:haPhoneGold 5s linear infinite}
      .ha-emblem img{width:100%;height:100%;border-radius:24%;object-fit:cover;background:#086137}
      @keyframes haPhoneGold{to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){.ha-emblem::before{animation:none}}
    `}</style>
    <img src="/android-chrome-192x192.png" alt="" width={size-4} height={size-4}/>
  </span>
}

function PhoneMockup3D({
  items,
  notice,
}: Pick<ReturnType<typeof useMarket>, "items" | "notice">) {
  const [panel,show]=useState<"feed"|"market"|"create"|"map">("feed")
  const me=useMe()
  const [draft,begin]=useState(false)
  const [index, select] = useState(0);
  const n = items?.length || 0;
  const active = n ? items?.[index % n] : null;
  const [stopped, stop] = useState(false);
  const [reverse, back] = useState(false);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    back(false);
    select(0);
  }, [items?.[0]?.id]);
  function move(dir: number) {
    if (n < 2) return;
    back(dir < 0);
    select((i) => (i + n + dir) % n);
  }

  const [paused, pause] = useState(false);
  useEffect(() => {
    if (
      n < 2 || panel!=="feed" ||
      paused ||
      stopped ||
      !!notice ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(() => {
      if (!document.hidden) move(1);
    }, 6000);
    return () => clearInterval(timer);
  }, [n, paused, stopped, notice,panel]);
  return (
    <div
      className="relative flex h-[500px] items-center justify-center sm:h-[576px] lg:h-[620px]"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) pause(false);
      }}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) pause(true);
      }}
    >
      <div aria-hidden className="ha-orbit">
        <i />
        <i />
        <i />
      </div>
      <div className="relative shrink-0 scale-[.76] min-[370px]:scale-[.84] sm:scale-95 lg:scale-100 [perspective:1800px]">
        <div className="ha-device relative h-[574px] w-[294px] -rotate-3 overflow-hidden rounded-[46px] border-[7px] border-[#132322] bg-[#f8fbfa] text-zinc-950 shadow-[0_36px_56px_-16px_#00342b66,0_0_0_2px_#91aaa2] motion-safe:transition-transform motion-safe:duration-500 hover:rotate-0">
          <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-black" />
          <div className="bg-gradient-to-br from-[#064335] to-[#047453] px-4 pt-10 pb-14 text-white">
            <div className="flex items-center gap-2 text-xl font-bold">
              <PhoneEmblem size={32}/> <HaWord label={"HalApp"}/> <span className="ml-auto flex items-center gap-1.5 text-xs">
                <span className="size-2 rounded-full bg-lime-300" />
                <HaWord label={"Canlı pazar"}/>
              </span>
            </div>
          </div>
          <div
            className="-mt-10 overflow-hidden px-3 [touch-action:pan-y]"
            onTouchStart={(e) => {
              if(panel!=="feed")return;
              touch.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              const delta = (touch.current ?? 0) - e.changedTouches[0].clientX;
              if (touch.current !== null && Math.abs(delta) > 48)
                move(delta > 0 ? 1 : -1);
              touch.current = null;
            }}
          >
            <div role="status" aria-live="polite">
              {notice && (
                <Link
                  key={notice.id}
                  href={"/pazar/" + (notice.public_no||notice.id)}
                  className="ha-alert absolute inset-x-2 top-8 z-20 flex items-center gap-2 rounded-2xl border border-white/90 bg-white/95 p-3 shadow-xl backdrop-blur-md"
                >
                  <PhoneEmblem size={34}/>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                      <HaWord label={"Yeni ilan"}/> <span className="text-[10px]"><HaWord label={"Şimdi"}/></span>
                    </div>
                    <div className="truncate text-sm font-semibold">
                      {[notice.product_name || notice.title, notice.city]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    <div className="truncate text-xs text-slate-600">{price(notice)}</div>
                  </div>
                </Link>
              )}
            </div>
            <div hidden={panel!=="feed"}>
            {active ? (
              <div key={active.id} className={"ha-slide grid gap-2 "+(reverse?"ha-back":"")}>
                <PhoneRow item={active}/>
                {items && n>1 && <PhoneRow item={items[(index+1)%n]}/>}
              </div>
            ) : (
              <div className="grid h-80 place-items-center rounded-3xl bg-white">
                <Leaf size={44} className="text-emerald-600" />
              </div>
            )}
            <div className="mt-1 flex h-11 items-center justify-between">
              {n > 1 && (
                <>
                  <button
                    aria-label="Önceki ilan"
                    className="p-3"
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    type="button"
                    aria-label={stopped ? "Akışı başlat" : "Akışı duraklat"}
                    onClick={() => stop((v) => !v)}
                    className="flex min-h-11 items-center gap-2 px-2 text-xs font-bold"
                  >
                    {stopped ? "▶" : "Ⅱ"} {(index % n) + 1} / {n}
                  </button>
                  <button
                    className="p-3"
                    aria-label="Sonraki ilan"
                    onClick={() => move(1)}
                  >
                    <ChevronRight />
                  </button>
                </>
              )}
            </div>
            </div>
            {panel!=="feed"&&<div className="ha-mini">
              <div className="flex items-center justify-between border-b border-black/5 px-2">
                <button className="p-2 text-emerald-800" onClick={()=>show("feed")}><HaWord label="← Geri"/></button>
                <strong><HaWord label={panel==="map"?"Harita":panel==="market"?"Pazar":"İlan ver"}/></strong>
              </div>
              {panel!=="create"&&<PhoneMarket key={panel} map={panel==="map"}/>}
              {panel==="create"&&!me.userId&&<div className="grid gap-4 px-4 pt-16 text-center" role="status">
                <PhoneEmblem size={42}/><strong><HaWord label={me.loading?"Yükleniyor…":"Giriş gerekli"}/></strong>
                {!me.loading&&<Link href="/auth?next=%2Fcreate-listing" className="rounded-xl bg-emerald-800 p-3 text-white"><HaWord label="Giriş Yap"/></Link>}
              </div>}
            </div>}
            {draft&&me.userId&&<div key={me.userId} hidden={panel!=="create"} className="ha-draft"><PhoneForm embedded/></div>}
            <div className="ha-dock">
              <button aria-pressed={panel==="market"} onClick={()=>show("market")}><Store/><HaWord label="Pazar"/></button>
              <button aria-label="İlan ver" aria-pressed={panel==="create"} onClick={()=>{begin(true);show("create")}}><Plus/></button>
              <button aria-pressed={panel==="map"} onClick={()=>show("map")}><Map/><HaWord label="Harita"/></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
function PhoneRow({item:x}:{item:Listing}){
  const tr=useHaLabel();
  const {userId}=useMe();
  const [fav,setFav]=useState(false),[busy,setBusy]=useState(false);
  const [failed,fail]=useState(false);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let live=true;
    if(userId)void supabase.from("listing_favorites").select("listing_id").eq("listing_id",x.id).eq("user_id",userId).maybeSingle().then(({data})=>{if(live)setFav(!!data)});
    return ()=>{live=false}
  },[x.id,userId]);
  async function favorite(){
    if(!userId){window.location.assign("/auth");return}
    setBusy(true);
    try{
      const db=supabase.from("listing_favorites");
      const {error}=fav?await db.delete().eq("listing_id",x.id).eq("user_id",userId):await db.insert({listing_id:x.id,user_id:userId});
      if(error)throw error;
      setFav(!fav);setError(false)
    }catch{setError(true)}finally{setBusy(false)}
  }
  const src=x.listing_media?.map(m=>m.thumb_url||(m.media_type!=="video"&&m.url)).find(Boolean)||x.media_urls?.find((_,i)=>x.media_types?.[i]!=="video");
  const buyer=["demand","request"].includes(x.post_type||"");
  const href="/pazar/"+(x.public_no||x.id);
  const qty=x.quantity??x.min_quantity;
  const days=(d:Date)=>d.toLocaleDateString("tr-TR",{timeZone:"Europe/Istanbul"});
  const date=new Date(x.created_at||"");
  const chips=[(x.tier??0)>1&&"★ "+tr(x.tier===2?"Öne çıkanlar":x.tier===4?"Vitrin Plus":"Vitrin"),days(date)===days(new Date())&&"🔥 "+tr("Bugün"),x.export_ready&&"🌍 "+tr("İhracat"),x.cold_chain&&"❄ "+tr("Soğuk Zincir"),x.transport_included&&tr("Nakliye"),x.seller_type,x.packaging_type].filter(Boolean);
  const name=x.seller||tr(buyer?"Alıcı":"Satıcı");
  return <article className="phone-row">
    <Link href={href} prefetch={false} className="phone-photo" aria-label={x.title||x.product_name||tr("İlan")}>
      {src&&!failed&&src.startsWith("https://")&&!/\.(mp4|mov|webm)(\?|$)/i.test(src)?<img src={src} alt="" onError={()=>fail(true)}/>:<Sprout/>}
    </Link>
    <div className="min-w-0">
      <div className="flex items-center">
        <Link href={href} className="flex-1 truncate text-[12px] font-black">{x.title||x.product_name}</Link>
        <button type="button" disabled={busy} onClick={favorite} aria-pressed={fav} aria-label={tr(fav?"Favoriden çıkar":"Favorilere ekle")} className="grid size-7 place-items-center"><Heart size={14} color={fav?"#d12b4d":"#34544a"} fill={fav?"#d12b4d":"none"}/></button>
        <Link href={href} aria-label={tr("Detay")} className="grid size-6 place-items-center"><MoreHorizontal size={14}/></Link>
      </div>
      <Link href={href} prefetch={false} className="grid gap-1">
        {x.product_name && x.title && x.title.trim().toLocaleLowerCase("tr")!==x.product_name.trim().toLocaleLowerCase("tr") && <span className="truncate text-slate-500">{x.product_name}</span>}
        <div className="flex items-center gap-2"><b style={{color:buyer?"#145797":"#00704e"}}>{tr(buyer?"Alım":"Satılık")}</b><time className="text-slate-500">{days(date)}</time></div>
        <div className="flex items-center justify-between gap-1"><b className="truncate text-[12px] text-emerald-800">{price(x)}</b>{qty!=null&&<span className="truncate">{x.quantity==null?"Min. ":""}{tl.format(qty)} {x.unit}</span>}</div>
        <div className="flex items-center gap-1"><MapPin size={11}/><span className="truncate">{[x.city,x.district].filter(Boolean).join(" · ")}</span></div>
        <div className="flex gap-1 overflow-hidden">{chips.map((c,i)=><span className="shrink-0 rounded-md bg-emerald-50 px-1 py-0.5 text-emerald-900" key={i}>{c}</span>)}</div>
        <div className="flex items-center gap-1 font-bold">{x.avatar?.startsWith("https://")?<img src={x.avatar} alt="" className="size-5 rounded-full object-cover"/>:<span className="grid size-5 place-items-center rounded-full bg-emerald-100">{name[0]}</span>}<span className="truncate">{error?tr("Tekrar dene"):name}</span>{x.verified_seller&&<BadgeCheck size={13} color="#059669"/>}</div>
      </Link>
    </div>
  </article>
}
const tvPromoCopy = {
  tr: { description: "Tarım haberleri, hal piyasası ve dünya ticareti.", action: "HalApp TV’yi izle", access: "Ücretsiz · Üyeliksiz" },
  en: { description: "Agriculture news, wholesale markets and global trade.", action: "Watch HalApp TV", access: "Free · No sign-up" },
  ar: { description: "أخبار الزراعة وأسواق الجملة والتجارة العالمية.", action: "شاهد HalApp TV", access: "مجانًا · دون تسجيل" },
  ru: { description: "Новости агросектора, оптовые рынки и мировая торговля.", action: "Смотреть HalApp TV", access: "Бесплатно · Без регистрации" },
} as const;

function HomeTvPromo() {
  const lang = useAppLanguage();
  const t = tvPromoCopy[lang];
  return (
    <Link
      href="/tv"
      className="group relative mt-6 block min-w-0 overflow-hidden rounded-[24px] border border-[#d9b66d]/35 bg-gradient-to-br from-[#0b3029] via-[#103e34] to-[#09271f] p-2.5 text-white shadow-[0_16px_38px_-16px_#062e28a0] outline-offset-4 motion-safe:transition-all motion-safe:duration-300 hover:border-[#eccb86]/80 hover:shadow-[0_20px_44px_-14px_#062e28b0] focus-visible:outline-2 focus-visible:outline-emerald-600 sm:p-3 dark:focus-visible:outline-amber-200"
    >
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] sm:gap-4">
        <div className="relative isolate aspect-[2.1] min-w-0 overflow-hidden rounded-[17px] bg-[#062a21] ring-1 ring-white/15 sm:aspect-video">
          <img
            src="/tv/halapp-tv-poster.webp"
            alt=""
            width={1280}
            height={720}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.035]"
          />
          <span aria-hidden="true" className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-full border border-white/45 bg-[#082a23]/90 text-[#f5d998] shadow-lg sm:size-10">
            <Play size={16} fill="currentColor" />
          </span>
        </div>
        <div className="min-w-0 px-1 pb-1 sm:px-0 sm:pb-0">
          <h2 className="text-[clamp(1.15rem,4vw,1.5rem)] font-black leading-tight tracking-tight text-white">HalApp <span className="text-[#edcf90]">TV</span></h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-emerald-50/85 sm:text-sm">{t.description}</p>
          <span className="mt-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-[#edcf90] px-3 py-2 text-sm font-extrabold leading-snug text-[#123126] motion-safe:transition-colors group-hover:bg-[#ffe7b0]">
            <span>{t.action}</span>
            <ArrowRight size={18} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
          </span>
          <p className="mt-1.5 text-center text-[11px] font-medium leading-snug text-emerald-100/80">{t.access}</p>
        </div>
      </div>
    </Link>
  );
}

function HowItWorksSection() {
  const steps = [
    [
      "1",
      "İlan Ver",
      "Ürününü fotoğraf, video, fiyat ve şehir bilgisiyle yayınla.",
    ],
    [
      "2",
      "Alıcılar Görsün",
      "Türkiye genelindeki alıcılar ürününe veya talebine ulaşsın.",
    ],
    [
      "3",
      "Mesajlaş",
      "Uygulama içinden satıcı veya alıcıyla direkt bağlantı kur.",
    ],
    ["4", "Ticaret Yap", "Anlaşmanı tamamla, pazar hareketini canlı takip et."],
  ];

  return (
    <section className="mt-16">
      <div className="mb-7">
        <div className="inline-flex rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-200">
          <HaWord label={"HALAPP NASIL ÇALIŞIR?"}/>
        </div>

        <h2 className="mt-3 text-3xl font-black tracking-tight text-zinc-950 dark:text-white sm:text-4xl">
          <HaWord label={"Ürünü pazara çıkarmak artık çok daha hızlı."}/>
        </h2>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {steps.map(([no, title, text]) => (
          <div
            key={no}
            className="group relative overflow-hidden rounded-[32px] border border-black/10 bg-white/75 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.06)] backdrop-blur-xl transition hover:-translate-y-1 hover:shadow-[0_32px_120px_rgba(34,197,94,.15)] dark:border-white/10 dark:bg-white/[0.045]"
          >
            <div className="absolute -right-20 -top-20 h-52 w-52 rounded-full bg-emerald-500/12 blur-3xl opacity-0 transition group-hover:opacity-100" />

            <div className="relative">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-xl font-black text-black shadow-lg shadow-emerald-500/25">
                {no}
              </div>

              <h3 className="mt-5 text-lg font-black text-zinc-950 dark:text-white">
                {title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-white/60">
                {text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
export default function HomeClient() {
  const haLabel=useHaLabel();
  const { userId } = useMe();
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
  const market = useMarket();
  return (
    <>
      <section className="ha-intro relative isolate overflow-hidden rounded-[32px] border border-emerald-900/10 bg-gradient-to-br from-white via-[#f8fffc] to-[#c6efde] px-5 pt-8 shadow-[0_22px_65px_-36px_#184f4044] sm:px-10 lg:px-14 lg:py-5 dark:from-[#0b1918] dark:via-[#0e2724] dark:to-[#114439]">
        <div className="grid items-center gap-3 lg:grid-cols-[1.1fr_1fr]">
          <div className="z-10 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.17em] text-emerald-800 dark:text-emerald-200">
              <Leaf size={18} />
              <HaWord label={"Türkiye’nin Dijital Hali"}/>
            </div>
            <h1 className="mt-6 text-[clamp(32px,8.6vw,64px)] font-bold leading-[1.04] tracking-[-.055em] text-[#112d29] dark:text-white">
              <HaWord label={"Hal ticaretinde"}/>
              <br />
              <span className="text-emerald-700 dark:text-emerald-300">
                <HaWord label={"yeni dönem"}/>
              </span>
              <br />
              <HaWord label={"başladı."}/>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-white/75">
              Üreticiler, tüccarlar ve ihracatçılar aynı pazarda. Güncel
              fiyatları karşılaştır, ilan ver ve satıcıyla doğrudan görüş.
            </p>
            <form
              action="/pazar"
              role="search"
              className="mt-6 flex items-center gap-2 rounded-2xl border border-emerald-950/15 shadow-sm bg-white p-1.5 text-[#13382e]"
            >
              <Search size={20} className="ml-2 shrink-0" aria-hidden />
              <input
                name="q"
                type="search"
                aria-label="Ürün veya şehir ara"
                maxLength={100}
                placeholder={haLabel("Ürün veya şehir ara")}
                className="min-w-0 flex-1 bg-transparent py-2 text-base placeholder:text-zinc-500"
              />
              <button className="h-11 rounded-xl bg-emerald-800 text-white px-4 text-sm font-bold hover:bg-emerald-700 sm:px-6">
                <HaWord label={"Ara"}/>
              </button>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href="/pazar"
                className="inline-flex h-14 items-center gap-2 rounded-2xl bg-[#103f32] px-5 text-sm font-bold text-white hover:bg-emerald-800"
              > <HaWord label={"Canlı Pazarı Aç"}/> <ArrowRight size={18} />
              </Link>
              <AccountCTA />
            </div>
            <HomeTvPromo />
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
              <Link href="/hakkimizda"><HaWord label="Hakkımızda"/></Link>
              <a href="#live-map" className="flex items-center gap-2">
                <Map size={17} />
                <HaWord label={"Türkiye haritası"}/>
              </a>
              <a className="flex items-center gap-2" href={PLAY_STORE}>
                <Smartphone size={17} />
                <HaWord label={"Google Play"}/>
              </a>
            </div>
          </div>
          <PhoneMockup3D items={market.items} notice={market.notice} />
        </div>
      </section>

      <MarketFeed {...market} />
      <section id="trust" className="mt-14">
        <div className="grid gap-5 md:grid-cols-3">
          <ExpandCard
            icon={<BadgeCheck />}
            title="Onaylı Satıcı"
            text="Satıcının profilini ve doğrulama durumunu incele."
            detail="İlan sayfasında satıcının adına dokunarak diğer ilanlarına ve değerlendirmelerine ulaşabilirsin."
          />
          <ExpandCard
            icon={<ShieldCheck />}
            title="Doğrudan iletişim"
            text="Miktarı, kaliteyi ve teslim tarihini satıcıya sor."
            detail="Mesajlar bölümünde aynı kişiyle yaptığın tüm görüşmeleri tek satırdan açabilirsin."
          />
          <ExpandCard
            icon={<MapPin />}
            title="Gerçek Pazar Akışı"
            text="Aktif ilan, talep ve şehir sinyalleri tek ekranda takip edilir."
            detail="Haritadan bir il seç ve bulunduğun bölgedeki ilanlarla karşılaştır."
          />
        </div>
      </section>
      <section id="features" className="mt-16">
        <div className="mb-7">
          <div className="inline-flex rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-200">
            <HaWord label={"KİMLER İÇİN?"}/>
          </div>

          <h2 className="mt-3 max-w-4xl text-3xl font-black tracking-tight text-zinc-950 dark:text-white sm:text-4xl">
            HalApp, tarım ticaretinin bütün taraflarını aynı canlı pazarda
            buluşturur.
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <ExpandCard
            icon={<Sprout />}
            title="Üretici"
            text="Ürününü daha fazla alıcıya göster, pazar hareketini takip et."
            detail="İlanına hasat tarihini, ürünün çeşidini, miktarını ve güncel fotoğrafını ekle."
          />
          <ExpandCard
            icon={<Store />}
            title="Hal & Komisyoncu"
            text="Güncel ilan akışıyla alıcı ve satıcı bağlantısını hızlandır."
            detail="Gün içinde tekrar bakacağın ilanları favorilerine ekle."
          />
          <ExpandCard
            icon={<Truck />}
            title="Tüccar"
            text="Şehir, ürün ve fiyat bilgileriyle doğru fırsatı daha hızlı bul."
            detail="Fiyatları karşılaştırırken birimi ve en düşük sipariş miktarını kontrol et."
          />
          <ExpandCard
            icon={<Globe />}
            title="İhracatçı"
            text="Kaliteli ürün, doğru satıcı ve güncel piyasa bilgisine ulaş."
            detail="Teklif vermeden önce kalibre, ambalaj ve sevkiyat koşullarını satıcıyla netleştir."
          />
        </div>
      </section>
      <div id="live-map" ref={mapSlot} className="min-h-40">
        {loadMap ? (
          <TurkeyHeatMap />
        ) : (
          <div>
            <Link className="mt-8 inline-block font-bold" href="/map"> <HaWord label={"Türkiye pazar haritasını aç →"}/> </Link>
          </div>
        )}
      </div>
      <HowItWorksSection />{" "}
      <section className="mt-16 overflow-hidden rounded-[34px] border border-emerald-500/15 bg-gradient-to-br from-emerald-950 via-zinc-950 to-slate-950 p-6 text-white shadow-[0_34px_140px_rgba(0,0,0,.22)] sm:rounded-[42px] sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-black text-emerald-200">
              <HaWord label={"HALAPP WEB"}/>
            </div>

            <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
              <HaWord label={"Pazar artık sadece halde değil, tüm Türkiye’nin ekranında."}/>
            </h2>

            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/60 sm:text-base">
              HalApp ürünleri, talepleri, satıcı profillerini ve pazar
              hareketlerini tek yerde toplar.
            </p>
          </div>

          <div className="lg:col-span-4">
            <a
              href="/pazar"
              className="inline-flex h-14 w-full items-center justify-center rounded-2xl bg-emerald-400 px-7 text-sm font-black text-black shadow-[0_24px_80px_rgba(52,211,153,.28)] transition hover:scale-[1.02] hover:bg-emerald-300"
            >
              <HaWord label={"HalApp Pazarına Gir →"}/>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
