"use client";;
import {HaWord,useHaLabel} from "@/components/HaLocale";

import Link from "next/link";
import { useState } from "react";
import {
  BarChart3,
  ArrowUpRight,
  MapPin,
  Store,
  MessagesSquare,
  Handshake,
  Heart,
  Headphones,
  Smartphone,
  Layers,
  Search,
  ChartSpline,
} from "lucide-react";
import { PLAY_STORE } from "@/lib/play-store";

const cards = [
  {
    name: "Pazar",
    desc: "Satış ilanlarını ve alım taleplerini şehir, ürün ve fiyatla daralt.",
    href: "/pazar",
    icon: Store,
    for: ["Alıcı", "Satıcı"],
  },
  {
    name: "Piyasa Zekâsı",
    desc: "İlan fiyatlarını onaylı satışlarla karşılaştır. Bölgesel talebi incele ve raporunu indir.",
    href: "/signals",
    icon: ChartSpline,
    for: ["Alıcı", "Satıcı", "Analiz"],
    note: "Üyelik veya deneme",
  },
  {
    name: "Ticaret merkezi",
    desc: "Tekliflerini, anlaşmalarını ve soğuk depo seçeneklerini takip et.",
    href: "/ticaret",
    icon: Handshake,
    for: ["Alıcı", "Satıcı"],
  },
  {
    name: "Harita",
    desc: "İlanları konumlarına göre incele, ilgilendiğin bölgeye odaklan.",
    href: "/map",
    icon: MapPin,
    for: ["Alıcı", "Analiz"],
  },
  {
    name: "İlanlarım",
    desc: "Yayındaki ürünlerini kontrol et ve ilanlarını güncelle.",
    href: "/my-listings",
    icon: Layers,
    for: ["Satıcı"],
  },
  {
    name: "Favoriler",
    desc: "Kaydettiğin ilanlara dön ve seçeneklerini karşılaştır.",
    href: "/favorites",
    icon: Heart,
    for: ["Alıcı", "Analiz"],
  },
  {
    name: "Mesajlar",
    desc: "Görüşmelerini bul, okunmamış mesajları ayır ve önemli sohbetleri sabitle.",
    href: "/conversations",
    icon: MessagesSquare,
    for: ["Alıcı", "Satıcı"],
    note: "Doğrulanmış hesap",
  },
  {
    name: "Destek",
    desc: "Hesap, ilan veya ödeme sorunun için ekibe ulaş.",
    href: "/support",
    icon: Headphones,
    for: ["Alıcı", "Satıcı", "Analiz"],
  },
];
export default function Features() {
  const haLabel=useHaLabel();
  const [role, setRole] = useState("Tümü");
  const [v, setV] = useState(["", "", ""]);
  const [price, cost, loss] = v.map((x) => Number(x.replace(",", ".")));
  const valid =
    v.every((x) => /^\d+([.,]\d+)?$/.test(x)) &&
    price > 0 &&
    cost >= 0 &&
    loss >= 0 &&
    loss < 100;
  const target = (price + cost) / (1 - loss / 100);
  return (
    <section className="hx">
      <div className="hx-hero">
        <div>
          <small>
            <Layers size={16} /> <HaWord label={"HALAPP ARAÇLARI"}/>
          </small>
          <h1><HaWord label={"Bugün ne yapmak istiyorsun?"}/></h1>
          <p><HaWord label={"Ürün ara, tekliflerini yönet veya satış zamanını planla."}/></p>
        </div>
        <form action="/pazar" className="hx-find">
          <Search />
          <input
            name="q"
            aria-label="Pazarda ara"
            maxLength={100}
            placeholder={haLabel("Ürün veya şehir")}
          />
          <button className="hx-btn"><HaWord label={"Ara"}/></button>
        </form>
      </div>
      <div className="hx-row">
        <div className="hx-tabs">
          {["Tümü", "Alıcı", "Satıcı", "Analiz"].map((x) => (
            <button
              key={x}
              aria-pressed={role === x}
              onClick={() => setRole(x)}
            >
              <HaWord label={String(x)} />
            </button>
          ))}
        </div>
      </div>
      <div className="hx-cards">
        {cards
          .filter((c) => role === "Tümü" || c.for.includes(role))
          .map((c) => (
            <Link key={c.href} className="hx-tool" href={c.href}>
              <span>
                <c.icon />
                <ArrowUpRight size={18} />
              </span>
              <h2><HaWord label={String(c.name)} /></h2>
              <p><HaWord label={String(c.desc)} /></p>
              {c.note && <small>{c.note}</small>}
            </Link>
          ))}
      </div>
      <div className="hx-math">
        <h2>
          <BarChart3 /> <HaWord label={"Bekletme hesabı"}/>
        </h2>
        <p>
          Bugün satmakla aynı geliri elde etmek için bekleme sonunda gereken
          kilogram fiyatı.
        </p>
        <div className="hx-filters">
          {[
            "Bugünkü fiyat (₺/kg)",
            "Bekletme gideri (₺/kg)",
            "Beklenen fire (%)",
          ].map((title, i) => (
            <label key={i}>
              <HaWord label={String(title)} />
              <input
                inputMode="decimal"
                maxLength={12}
                placeholder={["Ör. 25", "Ör. 2,50", "Ör. 5"][i]}
                value={v[i]}
                onChange={(e) =>
                  setV(v.map((x, k) => (i === k ? e.target.value : x)))
                }
              />
            </label>
          ))}
        </div>
        <output aria-live="polite">
          {valid && Number.isFinite(target)
            ? "Başabaş fiyatı · " +
              target.toLocaleString("tr-TR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }) +
              " ₺/kg"
            : v.every(Boolean)
              ? "Fiyatı ve gideri kontrol et. Fire %0 ile %100 arasında ve %100’den küçük olmalı."
              : "Hesaplamak için üç değeri de gir."}
        </output>
        <p>
          Hesap yalnızca girdiğin maliyetleri ve fireyi içerir. Piyasa tahmini
          değildir.
        </p>
      </div>
      <a href={PLAY_STORE} className="hx-btn">
        <Smartphone size={18} /> <HaWord label={"Android uygulamasını indir"}/>
      </a>
    </section>
  );
}
