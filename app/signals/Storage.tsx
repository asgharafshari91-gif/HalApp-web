"use client";;
import {HaWord} from "@/components/HaLocale";

import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import "./prices.css";
type Snapshot = {
  week: string;
  from: string;
  to: string;
  cities: string[];
  products: string[];
  bounds: number[];
  verified: boolean;
  mine: null | { band: number; trend: number };
  fees: null | { ca: boolean; rate: number }[];
  signal: null | { lo: number; hi: number; count: string; trend: string };
};
const trends = ["Azaldı", "Değişmedi", "Arttı"];
export default function Storage() {
  const [uid, user] = useState("");
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) =>
      user(s?.user.id || ""),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return uid ? <Panel key={uid} /> : null;
}
function Panel() {
  const [open, toggle] = useState(false),
    [city, C] = useState("Isparta"),
    [item, P] = useState("Elma"),
    [data, D] = useState<Snapshot>(),
    [busy, B] = useState(false),
    [msg, M] = useState(""),
    [fee, F] = useState(""),
    [days, T] = useState("30");
  const gate = useRef(false);
  async function load(
    cmd = "read",
    province = city,
    product = item,
    f?: FormData,
  ) {
    if (gate.current) return;
    gate.current = true;
    B(true);
    M("");
    try {
      const { data: d, error } = await supabase.rpc("halapp_storage_market", {
        cmd,
        province,
        product,
        period: data?.week ?? null,
        ...(f
          ? {
              size_band: Number(f.get("band")),
              direction: Number(f.get("trend")),
              consent: f.has("consent"),
            }
          : {}),
      });
      if (error || !d) throw Error();
      C(province);
      P(product);
      D(d as Snapshot);
      if (province !== city) F("");
      M(
        cmd === "withdraw"
          ? "Bildirim geri çekildi."
          : cmd === "save"
            ? "Bu haftanın bildirimi kaydedildi."
            : "",
      );
    } catch {
      M("İşlem doğrulanamadı. Verileri yenileyip tekrar dene.");
    } finally {
      gate.current = false;
      B(false);
    }
  }
  const cost = Number(fee.replace(",", ".")) * Number(days),
    s = data?.signal;
  return (
    <section className="hf">
      <button
        className="hft"
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          if (!open) void load();
        }}
      >
        <span>
          <small><HaWord label={"SOĞUK DEPO"}/></small>
          <strong><HaWord label={"Depo fiyatları ve stok eğilimi"}/></strong>
        </span>
        <span>{open ? "Kapat" : "İncele"}</span>
      </button>
      {open && (
        <div className="hfb" aria-busy={busy}>
          <div className="hfr">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {data && (
                <>
                  <select
                    disabled={busy}
                    aria-label="İl"
                    value={city}
                    onChange={(e) => load("read", e.target.value)}
                  >
                    {data.cities.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    disabled={busy}
                    aria-label="Ürün"
                    value={item}
                    onChange={(e) => load("read", city, e.target.value)}
                  >
                    {data.products.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </>
              )}
              <button disabled={busy} onClick={() => load()}>
                {busy ? "Güncelleniyor…" : "Yenile"}
              </button>
            </div>
            <a href="/ticaret?tab=rooms"><HaWord label={"Kiralık depolar ↗"}/></a>
          </div>
          <p role="status">{msg}</p>
          {data && (
            <>
              {data.fees === null ? (
                <p>
                  Bölge verileri için hesap doğrulaması ve Piyasa Zekası erişimi
                  gerekir.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit,minmax(min(100%,270px),1fr))",
                    gap: 18,
                  }}
                >
                  <div>
                    <h3>
                      {city} · {item}
                    </h3>
                    <p>
                      {data.from} – {data.to} <HaWord label={"· Önceki hafta"}/>
                    </p>
                    {s ? (
                      <>
                        <strong>{s.trend}</strong>
                        <p>
                          {s.count} <HaWord label={"katılımcının toplam stok aralığı yaklaşık"}/>{" "}
                          {s.lo}–{s.hi} <HaWord label={"ton. İl toplamını göstermez."}/>
                        </p>
                      </>
                    ) : (
                      <p><HaWord label={"Stok eğilimi için yeterli bağımsız bildirim yok."}/></p>
                    )}
                    <details>
                      <summary><HaWord label={"Nasıl hesaplanıyor?"}/></summary>
                      <p>
                        En az beş hesabın beyanı gerekir. Bir hesabın üst sınırı
                        toplamın yarısını aşarsa sonuç gizlenir. Artış ve azalış
                        bildirenlerin sayıları arasındaki fark katılımcıların en
                        az %40’ına ulaşırsa yön gösterilir. Toplam aralık dışa
                        doğru 50 tona yuvarlanır.
                      </p>
                    </details>
                  </div>
                  <div>
                    <h3><HaWord label={"Güncel kira · tüm ürünler"}/></h3>
                    <p>
                      Depo türü başına en az üç doğrulanmış ilan sahibinin
                      ortanca günlük fiyatları esas alınır.
                    </p>
                    {data.fees.length ? (
                      data.fees.map((x) => (
                        <button
                          key={String(x.ca)}
                          onClick={() => F(String(x.rate))}
                        >
                          {x.ca ? "Kontrollü atmosfer" : "Standart"} · {x.rate}{" "}
                          <HaWord label={"TL/ton/gün kullan"}/>
                        </button>
                      ))
                    ) : (
                      <p><HaWord label={"Fiyat yayımlamak için yeterli ilan yok."}/></p>
                    )}
                  </div>
                </div>
              )}
              <div className="hfr">
                <label>
                  <HaWord label={"TL/ton/gün"}/>{" "}
                  <input
                    inputMode="decimal"
                    value={fee}
                    onChange={(e) => F(e.target.value)}
                  />
                </label>
                <label>
                  <HaWord label={"Gün"}/>{" "}
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={days}
                    onChange={(e) => T(e.target.value)}
                  />
                </label>
                <b aria-live="polite">
                  {/^\d+([.,]\d{1,2})?$/.test(fee) &&
                  Number.isInteger(+days) &&
                  +days >= 1 &&
                  +days <= 365 &&
                  cost > 0 &&
                  Number.isFinite(cost)
                    ? "Kira ≈ " +
                      cost.toLocaleString("tr-TR", {
                        maximumFractionDigits: 2,
                      }) +
                      " TL/ton"
                    : "Günlük ücret ve 1–365 gün gir."}
                </b>
              </div>
              {(data.verified || data.mine) && (
                <details
                  key={city + item + data.week + JSON.stringify(data.mine)}
                >
                  <summary>
                    {data.mine
                      ? "Haftalık bildirimim · " + trends[data.mine.trend + 1]
                      : "Gönüllü stok bildirimi"}
                  </summary>
                  <p>
                    {data.week} <HaWord label={"haftası ·"}/> {city} / {item}. Hesap kimliğin
                    tekrarı önlemek için sunucuda saklanır. Diğer kullanıcılara
                    yalnız toplu sonuç gösterilir. Pazartesi 00.00’a kadar
                    (Türkiye saati) geri çekebilirsin. Cihaz bağlantısı
                    gerekmez.
                  </p>
                  {data.verified && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void load(
                          "save",
                          city,
                          item,
                          new FormData(e.currentTarget),
                        );
                      }}
                    >
                      <div className="hfr">
                        <label>
                          <HaWord label={"Stok"}/>{" "}
                          <select
                            required
                            name="band"
                            defaultValue={data.mine?.band ?? ""}
                          >
                            <option value="">Ton seç</option>
                            {data.bounds.slice(1).map((v, i) => (
                              <option key={v} value={i + 1}>
                                {data.bounds[i]}–{v} ton
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <HaWord label={"Geçen haftaya göre"}/>{" "}
                          <select
                            required
                            name="trend"
                            defaultValue={data.mine?.trend ?? ""}
                          >
                            <option value="">Yön seç</option>
                            {trends.map((t, i) => (
                              <option key={t} value={i - 1}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p>
                        <label>
                          <input
                            type="checkbox"
                            name="consent"
                            required
                            style={{
                              width: 20,
                              minHeight: 20,
                              verticalAlign: "middle",
                            }}
                          />{" "}
                          <HaWord label={"Bildirimimin bölge özetine katılmasını kabul ediyorum."}/>
                        </label>
                      </p>
                      <button disabled={busy}><HaWord label={"Bildirimi kaydet"}/></button>
                    </form>
                  )}
                  {data.mine && (
                    <button disabled={busy} onClick={() => load("withdraw")}>
                      <HaWord label={"Bildirimi geri çek"}/>
                    </button>
                  )}
                </details>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
