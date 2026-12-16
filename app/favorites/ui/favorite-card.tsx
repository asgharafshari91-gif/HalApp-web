"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Eye,
  GitCompareArrows,
  Heart,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Package,
} from "lucide-react";
import { Cover, inDate, live, Price } from "@/components/MarketDeck";
import { useAppLanguage, useHaLabel } from "@/components/HaLocale";

export type FavoriteListing = {
  id: string;
  seller_id: string;
  public_no: string | null;
  title: string | null;
  product_name: string | null;
  product_type: string | null;
  post_type: string | null;
  description: string | null;
  city: string | null;
  district: string | null;
  market_name: string | null;
  quantity: number | null;
  unit: string | null;
  price: number | null;
  price_per_unit: number | null;
  min_price: number | null;
  max_price: number | null;
  view_count: number | null;
  message_count: number | null;
  is_active: boolean;
  status: string | null;
  archived_at: string | null;
  expires_at: string | null;
  created_at: string | null;
  media_urls: string[] | null;
  media_types: string[] | null;
};
export type SellerProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
};

function SellerAvatar({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="saved-avatar" aria-hidden="true">
      {url && !failed ? (
        <Image
          src={url}
          alt=""
          width={30}
          height={30}
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        name.trim().slice(0, 1).toLocaleUpperCase()
      )}
    </span>
  );
}

export function FavoriteCard({
  item,
  seller,
  views,
  selected,
  compareFull,
  busy,
  removeDisabled,
  onCompare,
  onRemove,
}: {
  item: FavoriteListing;
  seller?: SellerProfile;
  views: number;
  selected: boolean;
  compareFull: boolean;
  busy: boolean;
  removeDisabled: boolean;
  onCompare: () => void;
  onRemove: () => void;
}) {
  const tr = useHaLabel(),
    language = useAppLanguage();
  const active = live(item),
    title = item.title || item.product_name || tr("İlan");
  const sellerName = seller?.full_name || tr("İlan sahibi");
  const detail =
    active && item.public_no
      ? "/pazar/" + encodeURIComponent(item.public_no)
      : null;
  const location = [item.city, item.district].filter(Boolean).join(" / ");
  return (
    <article className="saved-card" data-selected={selected}>
      <div className="saved-photo">
        <Cover x={item} />
        <button
          className="saved-heart"
          type="button"
          onClick={onRemove}
          disabled={removeDisabled}
          aria-label={tr("Favoriden çıkar") + ": " + title}
          title={tr("Favoriden çıkar")}
        >
          {busy ? (
            <LoaderCircle size={19} className="saved-spin" aria-hidden="true" />
          ) : (
            <Heart size={19} fill="currentColor" aria-hidden="true" />
          )}
        </button>
        {!active && (
          <span className="saved-unavailable">
            {tr(inDate(item) ? "Yayında değil" : "Süresi doldu")}
          </span>
        )}
      </div>
      <div className="saved-card-body">
        <div className="saved-card-topline">
          <span className="saved-product">
            {item.product_name || item.product_type || tr("İlan")}
          </span>
          <bdi>{item.public_no}</bdi>
        </div>
        <h3 title={title}>
          {detail ? <Link href={detail}>{title}</Link> : title}
        </h3>
        <div className="saved-location">
          <MapPin size={14} aria-hidden="true" />
          <span>{location || "—"}</span>
          {active && <i title={tr("Yayında")} aria-label={tr("Yayında")} />}
        </div>
        <div className="saved-value">
          <Price x={item} />
          {item.quantity != null && Number(item.quantity) > 0 && (
            <span className="saved-quantity">
              <Package size={14} aria-hidden="true" />
              {Number(item.quantity).toLocaleString(language)} {item.unit}
            </span>
          )}
        </div>
        <div className="saved-seller">
          <SellerAvatar
            key={seller?.avatar_url}
            name={sellerName}
            url={seller?.avatar_url || null}
          />
          <div>
            <small>{tr("İlan sahibi")}</small>
            <span title={sellerName}>{sellerName}</span>
          </div>
          {detail && item.post_type === "product" && (
            <Link
              className="saved-offer"
              href={"/ticaret?id=" + encodeURIComponent(item.public_no!)}
            >
              {tr("Teklif ver")}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="saved-engagement">
          <span>
            <Eye size={15} aria-hidden="true" />
            <strong>
              {(Number(item.view_count || 0) + views).toLocaleString(language)}
            </strong>
            <small>{tr("görüntüleme")}</small>
          </span>
          <span>
            <MessageCircle size={14} aria-hidden="true" />
            <strong>
              {Number(item.message_count || 0).toLocaleString(language)}
            </strong>
            <small>{tr("mesajlaşma")}</small>
          </span>
        </div>
        <div className="saved-card-actions">
          {detail ? (
            <Link className="saved-detail" href={detail}>
              {tr("İlanı incele")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <span className="saved-detail-disabled">{tr("Yayında değil")}</span>
          )}
          <button
            className="saved-compare-button"
            type="button"
            aria-pressed={selected}
            aria-label={tr("Karşılaştır") + ": " + title}
            disabled={!selected && compareFull}
            onClick={onCompare}
            title={tr(
              !selected && compareFull
                ? "En fazla 3 ilanı karşılaştır"
                : selected
                  ? "Karşılaştırmadan çıkar"
                  : "Karşılaştır",
            )}
          >
            {selected ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <GitCompareArrows size={16} aria-hidden="true" />
            )}
            <span>{tr(selected ? "Seçildi" : "Karşılaştır")}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
