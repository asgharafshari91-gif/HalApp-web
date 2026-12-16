"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  ArrowUpRight,
  Check,
  GitCompareArrows,
  Heart,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { live, match, Price, useViews } from "@/components/MarketDeck";
import { useAppLanguage, useHaLabel } from "@/components/HaLocale";
import {
  FavoriteCard,
  type FavoriteListing,
  type SellerProfile,
} from "./favorite-card";
import "./favorites.css";

type Filter = "all" | "live" | "buy" | "sell";
type Sort = "saved" | "newest" | "views";
type MediaRow = {
  listing_id: string;
  url: string;
  type: string | null;
  media_type: string | null;
};

function normalizeMedia(listing: FavoriteListing, media: MediaRow[]) {
  const urls = Array.isArray(listing.media_urls) ? listing.media_urls : [];
  if (urls.length) {
    return {
      ...listing,
      media_urls: urls,
      media_types: urls.map((url, i) =>
        listing.media_types?.[i] === "video" ||
        /\.(mp4|mov|webm)(\?|$)/i.test(url)
          ? "video"
          : "image",
      ),
    };
  }
  return {
    ...listing,
    media_urls: media.map((row) => row.url),
    media_types: media.map((row) =>
      (row.media_type || row.type) === "video" ||
      /\.(mp4|mov|webm)(\?|$)/i.test(row.url)
        ? "video"
        : "image",
    ),
  };
}

export default function FavoritesClient() {
  const tr = useHaLabel();
  const language = useAppLanguage();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"login" | "load" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<"removed" | "failed" | null>(null);
  const [items, setItems] = useState<FavoriteListing[]>([]);
  const [sellers, setSellers] = useState<Map<string, SellerProfile>>(new Map());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [city, setCity] = useState("");
  const [sort, setSort] = useState<Sort>("saved");
  const [selected, setSelected] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const request = useRef(0);
  const views = useViews(items);
  const format = (value: number) => value.toLocaleString(language);

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (current !== request.current) return;
      if (authError || !user) {
        setItems([]);
        setSelected([]);
        setSellers(new Map());
        setError("login");
        return;
      }
      const { data: favorites, error: favoriteError } = await supabase
        .from("listing_favorites")
        .select("listing_id,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (favoriteError) throw favoriteError;
      const ids = [
        ...new Set(
          (favorites ?? []).flatMap((row) =>
            row.listing_id ? [String(row.listing_id)] : [],
          ),
        ),
      ];
      if (!ids.length) {
        if (current === request.current) {
          setItems([]);
          setSelected([]);
          setSellers(new Map());
        }
        return;
      }
      const [listingResult, mediaResult] = await Promise.all([
        supabase
          .from("listings")
          .select(
            "id,status,archived_at,public_no,view_count,message_count,post_type,quantity,title,description,product_name,product_type,city,district,market_name,unit,price_per_unit,price,min_price,max_price,is_active,expires_at,created_at,seller_id,media_urls,media_types,deleted_at",
          )
          .in("id", ids)
          .is("deleted_at", null),
        supabase
          .from("listing_media")
          .select("listing_id,url,type,media_type,sort_order")
          .in("listing_id", ids)
          .order("sort_order", { ascending: true }),
      ]);
      if (listingResult.error) throw listingResult.error;
      const media = new Map<string, MediaRow[]>();
      for (const row of (mediaResult.data ?? []) as MediaRow[]) {
        if (row.url)
          media.set(row.listing_id, [
            ...(media.get(row.listing_id) ?? []),
            row,
          ]);
      }
      const byId = new Map(
        ((listingResult.data ?? []) as unknown as FavoriteListing[]).map(
          (row) => [row.id, row],
        ),
      );
      const ordered = ids.flatMap((id) => {
        const listing = byId.get(id);
        return listing ? [normalizeMedia(listing, media.get(id) ?? [])] : [];
      });
      if (current !== request.current) return;
      setItems(ordered);
      setSelected((previous) => previous.filter((id) => byId.has(id)));
      const sellerIds = [
        ...new Set(ordered.map((row) => row.seller_id).filter(Boolean)),
      ];
      if (!sellerIds.length) {
        setSellers(new Map());
        return;
      }
      const { data: profiles } = await supabase
        .from("profiles_public")
        .select("id,full_name,avatar_url")
        .in("id", sellerIds);
      if (current === request.current)
        setSellers(
          new Map((profiles ?? []).map((profile) => [profile.id, profile])),
        );
    } catch {
      if (current === request.current) setError("load");
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const cancelPending = () => {
      request.current++;
    };
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        request.current++;
        setItems([]);
        setSellers(new Map());
        setSelected([]);
        setCompareOpen(false);
        setLoading(false);
        setError("login");
      }
    });
    return () => {
      cancelPending();
      data.subscription.unsubscribe();
    };
  }, [load]);

  const counts = {
    all: items.length,
    live: items.filter(live).length,
    buy: items.filter((item) => item.post_type === "demand").length,
    sell: items.filter((item) => item.post_type !== "demand").length,
  };
  const cities = [
    ...new Set(
      items
        .map((item) => item.city)
        .filter((value): value is string => !!value),
    ),
  ].sort((a, b) => a.localeCompare(b, language));
  const compare = items.filter((item) => selected.includes(item.id));
  const filtered = useMemo(() => {
    const result = items.filter(
      (item) =>
        match(item, query) &&
        (!city || item.city === city) &&
        (filter === "all" ||
          (filter === "live" && live(item)) ||
          (filter === "buy" && item.post_type === "demand") ||
          (filter === "sell" && item.post_type !== "demand")),
    );
    if (sort === "newest")
      result.sort(
        (a, b) =>
          Date.parse(b.created_at || "") - Date.parse(a.created_at || ""),
      );
    if (sort === "views")
      result.sort(
        (a, b) =>
          Number(b.view_count || 0) +
          (views[b.id] || 0) -
          Number(a.view_count || 0) -
          (views[a.id] || 0),
      );
    return result;
  }, [items, query, city, filter, sort, views]);
  const hasFilters = !!query || !!city || filter !== "all";
  function clearFilters() {
    setQuery("");
    setCity("");
    setFilter("all");
  }
  function toggleCompare(id: string) {
    setSelected((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : previous.length < 3
          ? [...previous, id]
          : previous,
    );
  }

  async function removeFavorite(id: string) {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    const current = request.current;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("login");
      const { error: removeError } = await supabase
        .from("listing_favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("listing_id", id);
      if (removeError) throw removeError;
      if (current !== request.current) return;
      setItems((previous) => previous.filter((item) => item.id !== id));
      setSelected((previous) => previous.filter((value) => value !== id));
      setNotice("removed");
    } catch {
      if (current === request.current) setNotice("failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="saved-page" dir={language === "ar" ? "rtl" : "ltr"}>
      <header className="saved-header">
        <Heart
          className="saved-header-art"
          size={220}
          strokeWidth={0.65}
          aria-hidden="true"
        />
        <div className="saved-heading">
          <span className="saved-eyebrow">
            <Heart size={15} aria-hidden="true" /> HALAPP · {tr("ÖZEL LİSTEN")}
          </span>
          <h1>{tr("Favorilerim")}</h1>
          <p>{tr("Takip ettiğin ilanlar, tek bir yerde.")}</p>
          <div className="saved-overview">
            <span>
              <strong>{loading ? "—" : format(counts.all)}</strong>{" "}
              {tr("kayıtlı ilan")}
            </span>
            <span>
              <i aria-hidden="true" />
              <strong>{loading ? "—" : format(counts.live)}</strong>{" "}
              {tr("yayında")}
            </span>
            <span>
              <MapPin size={13} aria-hidden="true" />
              <strong>{loading ? "—" : format(cities.length)}</strong>{" "}
              {tr("şehir")}
            </span>
          </div>
        </div>
        <Link className="saved-explore" href="/pazar">
          {tr("Pazarı keşfet")}
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </header>

      {!error && (
        <section
          className="saved-controls"
          aria-label={tr("Favorileri filtrele")}
        >
          <div className="saved-search-row">
            <label className="saved-search">
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tr("Ürün, şehir veya ilan no")}
                aria-label={tr("Favorilerde ara")}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={tr("Aramayı temizle")}
                >
                  <X size={16} />
                </button>
              )}
            </label>
            <label className="saved-city">
              <MapPin size={17} aria-hidden="true" />
              <select
                value={city}
                onChange={(event) => setCity(event.target.value)}
                aria-label={tr("Şehir")}
              >
                <option value="">{tr("Tüm şehirler")}</option>
                {cities.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <button
              className="saved-refresh"
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label={tr("Yenile")}
              title={tr("Yenile")}
            >
              <RefreshCw size={18} className={loading ? "saved-spin" : ""} />
            </button>
          </div>
          <div className="saved-filter-row">
            <div
              className="saved-tabs"
              role="group"
              aria-label={tr("İlan türü")}
            >
              {(
                [
                  ["all", "Tümü"],
                  ["live", "Yayında"],
                  ["sell", "Satılık"],
                  ["buy", "Alım"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {key === "live" && <i aria-hidden="true" />}
                  {tr(label)}
                  <span>{loading ? "—" : format(counts[key])}</span>
                </button>
              ))}
            </div>
            <label className="saved-sort">
              <ArrowDownUp size={15} aria-hidden="true" />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as Sort)}
                aria-label={tr("Sıralama")}
              >
                <option value="saved">{tr("Son kaydedilen")}</option>
                <option value="newest">{tr("En yeni ilanlar")}</option>
                <option value="views">{tr("En çok görüntülenen")}</option>
              </select>
            </label>
          </div>
        </section>
      )}

      {notice && (
        <div
          className="saved-notice"
          role={notice === "failed" ? "alert" : "status"}
          data-error={notice === "failed"}
        >
          {notice === "removed" ? <Check size={17} /> : <Heart size={17} />}
          {tr(
            notice === "removed"
              ? "Favorilerden çıkarıldı."
              : "İşlem tamamlanamadı. Tekrar dene.",
          )}
          <button
            type="button"
            aria-label={tr("Kapat")}
            onClick={() => setNotice(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {compareOpen && compare.length > 0 && (
        <section
          id="saved-comparison"
          className="saved-comparison"
          aria-label={tr("İlan karşılaştırması")}
        >
          <div className="saved-section-heading">
            <div>
              <span className="saved-kicker">HALAPP · {tr("KARŞILAŞTIR")}</span>
              <h2>{tr("Yan yana, daha net.")}</h2>
            </div>
            <button
              className="saved-icon-button"
              type="button"
              aria-label={tr("Karşılaştırmayı kapat")}
              onClick={() => setCompareOpen(false)}
            >
              <X size={19} />
            </button>
          </div>
          <div className="saved-table-scroll">
            <table>
              <caption className="sr-only">
                {tr("İlan karşılaştırması")}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{tr("İlan bilgileri")}</th>
                  {compare.map((item) => (
                    <th key={item.id} scope="col">
                      {item.title || item.product_name}
                      <bdi>{item.public_no}</bdi>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{tr("Fiyat")}</th>
                  {compare.map((item) => (
                    <td key={item.id}>
                      <Price x={item} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{tr("Miktar")}</th>
                  {compare.map((item) => (
                    <td key={item.id}>
                      {item.quantity != null
                        ? format(Number(item.quantity))
                        : "—"}{" "}
                      {item.unit}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{tr("Konum")}</th>
                  {compare.map((item) => (
                    <td key={item.id}>
                      {[item.city, item.district].filter(Boolean).join(" / ") ||
                        "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{tr("İlan türü")}</th>
                  {compare.map((item) => (
                    <td key={item.id}>
                      {tr(item.post_type === "demand" ? "Alım" : "Satılık")} ·{" "}
                      {tr(live(item) ? "Yayında" : "Kapalı")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{tr("Detay")}</th>
                  {compare.map((item) => (
                    <td key={item.id}>
                      {live(item) && item.public_no ? (
                        <Link
                          href={"/pazar/" + encodeURIComponent(item.public_no)}
                        >
                          {tr("İlanı incele")}
                          <ArrowUpRight size={14} />
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="saved-results-heading">
          <div>
            <span className="saved-kicker">{tr("SENİN SEÇİMLERİN")}</span>
            <h2>
              {tr("Kaydettiğin ilanlar")}
              <span>{format(filtered.length)}</span>
            </h2>
          </div>
          {hasFilters ? (
            <button type="button" onClick={clearFilters}>
              <X size={14} />
              {tr("Filtreleri temizle")}
            </button>
          ) : (
            <span className="saved-compare-hint">
              <GitCompareArrows size={15} aria-hidden="true" />
              {tr("En fazla 3 ilanı karşılaştır")}
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div
          className="saved-grid saved-skeletons"
          role="status"
          aria-label={tr("Favoriler yükleniyor...")}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div className="saved-skeleton" key={index} aria-hidden="true">
              <div />
              <span />
              <span />
              <span />
            </div>
          ))}
          <span className="sr-only">{tr("Favoriler yükleniyor...")}</span>
        </div>
      ) : error || !filtered.length ? (
        <section
          className="saved-empty"
          role={error === "load" ? "alert" : "status"}
        >
          <div className="saved-empty-icon">
            {hasFilters && !error ? (
              <SlidersHorizontal size={30} />
            ) : (
              <Heart size={32} />
            )}
          </div>
          <h2>
            {tr(
              error === "login"
                ? "Favorilerin seni bekliyor"
                : error === "load"
                  ? "Favoriler yüklenemedi"
                  : items.length
                    ? "Bu filtrede ilan bulunamadı"
                    : "Beğendiğin ilanları burada biriktir",
            )}
          </h2>
          <p>
            {tr(
              error === "login"
                ? "Kaydettiğin ilanları görmek için hesabına giriş yap."
                : error === "load"
                  ? "Bağlantını kontrol edip yeniden deneyebilirsin."
                  : items.length
                    ? "Farklı bir ürün veya şehir deneyebilir, filtreleri temizleyebilirsin."
                    : "Pazarda ilgini çeken ilanların kalbine dokun. Daha sonra buradan kolayca ulaş.",
            )}
          </p>
          {error === "login" ? (
            <Link href="/auth?next=/favorites">
              {tr("Giriş Yap")}
              <ArrowUpRight size={17} />
            </Link>
          ) : error === "load" ? (
            <button type="button" onClick={() => void load()}>
              <RefreshCw size={17} />
              {tr("Tekrar dene")}
            </button>
          ) : items.length ? (
            <button type="button" onClick={clearFilters}>
              {tr("Filtreleri temizle")}
            </button>
          ) : (
            <Link href="/pazar">
              {tr("Pazarı keşfet")}
              <ArrowUpRight size={17} />
            </Link>
          )}
        </section>
      ) : (
        <div className="saved-grid">
          {filtered.map((item) => (
            <FavoriteCard
              key={item.id}
              item={item}
              seller={sellers.get(item.seller_id)}
              views={views[item.id] || 0}
              selected={selected.includes(item.id)}
              compareFull={compare.length >= 3}
              busy={busyId === item.id}
              removeDisabled={busyId !== null}
              onCompare={() => toggleCompare(item.id)}
              onRemove={() => void removeFavorite(item.id)}
            />
          ))}
        </div>
      )}

      {!loading && !error && compare.length > 0 && (
        <aside
          className="saved-selection"
          aria-label={tr("Karşılaştırılacak ilanlar")}
        >
          <div className="saved-selection-count">
            <GitCompareArrows size={20} aria-hidden="true" />
            <strong>
              {format(compare.length)}
              <small>/3</small>
            </strong>
          </div>
          <div className="saved-selection-list">
            {compare.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleCompare(item.id)}
                aria-label={
                  tr("Karşılaştırmadan çıkar") +
                  ": " +
                  (item.title || item.product_name)
                }
              >
                <span>{item.title || item.product_name}</span>
                <X size={13} />
              </button>
            ))}
          </div>
          <button
            className="saved-selection-clear"
            type="button"
            onClick={() => {
              setSelected([]);
              setCompareOpen(false);
            }}
            aria-label={tr("Seçimi temizle")}
            title={tr("Seçimi temizle")}
          >
            <X size={18} />
          </button>
          <button
            className="saved-selection-open"
            type="button"
            aria-expanded={compareOpen}
            aria-controls="saved-comparison"
            onClick={() => {
              if (compareOpen) {
                setCompareOpen(false);
                return;
              }
              setCompareOpen(true);
              requestAnimationFrame(() =>
                document
                  .getElementById("saved-comparison")
                  ?.scrollIntoView({
                    behavior: window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "instant"
                      : "smooth",
                    block: "start",
                  }),
              );
            }}
          >
            {tr("Karşılaştır")}
            <ArrowUpRight size={16} />
          </button>
        </aside>
      )}
    </div>
  );
}
