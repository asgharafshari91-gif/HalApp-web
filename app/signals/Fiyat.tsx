"use client";;
import {HaWord} from "@/components/HaLocale";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import "./prices.css";
type Pair = { p: string; u: string; day: string };
type Point = { day: string; lo: number; hi: number; mid: number; ref: string };
type Market = {
  p: string;
  u: string;
  pairs: Pair[];
  rows: Point[];
  today: string;
  watch?: { lo: number | null; hi: number | null };
  fx?: { day: string; usd: number; eur: number };
};
const date = (s: string) => s.split("-").reverse().join(".");
const day = (s: string) => Date.parse(s) / 86400000;
export default function Fiyat() {
  const [account, A] = useState(""),
    [data, D] = useState<Market>(),
    [period, P] = useState(30),
    [currency, C] = useState("TRY"),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [open, O] = useState(false),
    seq = useRef(0);
  useEffect(() => {
    const { data: s } = supabase.auth.onAuthStateChange((_, v) =>
      A(v?.user.id || ""),
    );
    return () => s.subscription.unsubscribe();
  }, []);
  async function get(
    n: number,
    p = "",
    u = "",
    action = "read",
    form?: FormData,
  ) {
    const s = ++seq.current;
    B(true);
    M("");
    if (action === "read") D(undefined);
    const num = (k: string) =>
      String(form?.get(k) ?? "")
        .trim()
        .replace(",", ".") || null;
    try {
      const { data: v, error } = await supabase
        .rpc("halapp_prices", {
          item: p,
          measure: u,
          span: n,
          action,
          floor_price: num("low"),
          cap_price: num("high"),
        })
        .abortSignal(AbortSignal.timeout(15000));
      if (s !== seq.current) return;
      if (error || !v) throw Error();
      D(v);
      P(n);
      if (!v.fx) C("TRY");
      if (action !== "read")
        M(action === "watch" ? "Alarm kaydedildi." : "Alarm kaldırıldı.");
    } catch {
      if (s === seq.current)
        M(
          action === "read"
            ? "Veriler alınamadı. Piyasa üyeliğinizi ve bağlantınızı kontrol edin."
            : "Alarm kaydedilemedi. Alt sınır üst sınırdan küçük olmalı.",
        );
    } finally {
      if (s === seq.current) B(false);
    }
  }
  useEffect(() => {
    seq.current++;
    D(undefined);
    M("");
    if (account && open) void get(30);
    return () => {
      seq.current++;
    };
  }, [account, open]);
  const rows = data?.rows || [],
    last = rows[0],
    first = rows.at(-1),
    fx = data?.fx;
  const factor =
    currency === "USD" ? fx?.usd : currency === "EUR" ? fx?.eur : 1;
  const fmt = (v: number) =>
    (v / (factor || 1)).toLocaleString("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  const min = Math.min(...rows.map((r) => r.lo)),
    max = Math.max(...rows.map((r) => r.hi));
  const y = (v: number) =>
    max === min ? 74 : 136 - (122 * (v - min)) / (max - min);
  return (
    <section className="hf">
      <button className="hft" aria-expanded={open} onClick={() => O(!open)}>
        <span>
          <small><HaWord label={"İZMİR / BELEDİYE BÜLTENİ"}/></small>
          <strong><HaWord label={"Hal fiyatları ve alarmlar"}/></strong>
        </span>
        <span>{open ? "Kapat −" : "İncele +"}</span>
      </button>
      {open && (
        <div className="hfb">
          {!account && <p><HaWord label={"Fiyat geçmişi için üye hesabınızla giriş yapın."}/></p>}
          <p role="status">{busy ? "Yükleniyor…" : msg}</p>
          {account && !busy && !data && (
            <button onClick={() => get(30)}><HaWord label={"Yenile"}/></button>
          )}
          {data && account && (
            <>
              <div className="hfr">
                <select
                  aria-label="Ürün çeşidi ve birimi"
                  disabled={busy}
                  value={data.pairs.findIndex(
                    (x) => x.p === data.p && x.u === data.u,
                  )}
                  onChange={(e) => {
                    const x = data.pairs[+e.target.value];
                    void get(period, x.p, x.u);
                  }}
                >
                  {data.pairs.map((x, i) => (
                    <option key={i} value={i}>
                      {x.p} · {x.u}
                    </option>
                  ))}
                </select>
                {[7, 30, 90, 365].map((n) => (
                  <button
                    key={n}
                    aria-pressed={period === n}
                    disabled={busy}
                    onClick={() => get(n, data.p, data.u)}
                  >
                    {n} <HaWord label={"gün"}/>
                  </button>
                ))}
                {fx && (
                  <select
                    aria-label="Para birimi"
                    value={currency}
                    onChange={(e) => C(e.target.value)}
                  >
                    {["TRY", "EUR", "USD"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </div>
              {last && first ? (
                <>
                  <div className="hfr">
                    <div>
                      <small><HaWord label={"Son bülten ·"}/> {date(last.day)}</small>
                      <strong>
                        {fmt(last.lo)} – {fmt(last.hi)} {currency}/{data.u}
                      </strong>
                    </div>
                    <div>
                      <small><HaWord label={"İlk ve son bültenin orta fiyat farkı"}/></small>
                      <strong>
                        {rows.length > 1
                          ? "%" +
                            ((last.mid / first.mid - 1) * 100)
                              .toFixed(1)
                              .replace(".", ",")
                          : "Tek gözlem"}
                      </strong>
                    </div>
                  </div>
                  <svg
                    width="100%"
                    height="150"
                    viewBox="0 0 640 150"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="Dikey aralıklar alt ve üst fiyatı, noktalar orta fiyatı gösterir"
                  >
                    {rows.map((r) => {
                      const x =
                        632 -
                        ((day(data.today) - day(r.day)) * 620) / (period - 1);
                      return (
                        <g key={r.day}>
                          <title>
                            {date(r.day)} · {fmt(r.lo)} – {fmt(r.hi)}
                          </title>
                          <line
                            x1={x}
                            x2={x}
                            y1={y(r.lo)}
                            y2={y(r.hi)}
                            stroke="#16a885"
                            strokeOpacity=".48"
                            strokeWidth={period < 90 ? 9 : 2}
                          />
                          <circle
                            cx={x}
                            cy={y(r.mid)}
                            r={period < 90 ? 4 : 2}
                            fill="#0a765e"
                          />
                        </g>
                      );
                    })}
                  </svg>
                  <div className="hfr">
                    <small>
                      {date(
                        new Date((day(data.today) - period + 1) * 86400000)
                          .toISOString()
                          .slice(0, 10),
                      )}
                    </small>
                    <small>
                      {rows.length} <HaWord label={"bülten ·"}/> {date(data.today)}
                    </small>
                  </div>
                  <p>
                    Çubuklar fiyat aralığını, noktalar iki sınırın ortasını
                    gösterir. Boş günlerde veri yok. Gerçekleşen işlemlerin
                    ortalaması bilinmiyor.
                  </p>
                  {currency !== "TRY" && fx && (
                    <p>
                      <HaWord label={"Tüm tarihler için"}/> {date(fx.day)} <HaWord label={"tarihli"}/>{" "}
                      <a href="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml">
                        <HaWord label={"ECB referans kuru"}/>
                      </a>{" "}
                      <HaWord label={"kullanıldı."}/>
                    </p>
                  )}
                  <details>
                    <summary><HaWord label={"Günlük fiyatlar ve kaynaklar"}/></summary>
                    <div style={{ maxHeight: 260, overflow: "auto" }}>
                      {rows.map((r) => (
                        <div className="hfr" key={r.day}>
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href={r.ref}
                          >
                            {date(r.day)} ↗
                          </a>
                          <span>
                            {fmt(r.lo)} – {fmt(r.hi)} {currency}/{data.u}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                  <form
                    key={data.p + data.u + JSON.stringify(data.watch)}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void get(
                        period,
                        data.p,
                        data.u,
                        "watch",
                        new FormData(e.currentTarget),
                      );
                    }}
                  >
                    <h3><HaWord label={"Fiyat alarmı · TL/"}/>{data.u}</h3>
                    <p>
                      Yeni bültenin en düşük fiyatı alt sınıra iner veya en
                      yüksek fiyatı üst sınıra çıkarsa uygulama içinde bildirim
                      alırsınız. Tek sınır yeterli.
                    </p>
                    <div className="hfr">
                      <label>
                        <HaWord label={"Alt sınır"}/>{" "}
                        <input
                          name="low"
                          inputMode="decimal"
                          defaultValue={data.watch?.lo ?? ""}
                        />
                      </label>
                      <label>
                        <HaWord label={"Üst sınır"}/>{" "}
                        <input
                          name="high"
                          inputMode="decimal"
                          defaultValue={data.watch?.hi ?? ""}
                        />
                      </label>
                      <button disabled={busy}><HaWord label={"Kaydet"}/></button>
                      {data.watch && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => get(period, data.p, data.u, "clear")}
                        >
                          <HaWord label={"Alarmı kaldır"}/>
                        </button>
                      )}
                    </div>
                  </form>
                </>
              ) : (
                <p><HaWord label={"Bu dönemde bülten yok. Daha uzun bir dönem seçin."}/></p>
              )}
              <small>
                <HaWord label={"Kaynak ·"}/>{" "}
                <a href="https://acikveri.bizizmir.com/tr/dataset/sebze-ve-meyve-hal-fiyatlari">
                  <HaWord label={"İzmir Büyükşehir Belediyesi"}/>
                </a>{" "}
                ·{" "}
                <a href="https://acikveri.bizizmir.com/tr/license">
                  <HaWord label={"Açık veri lisansı"}/>
                </a>
                . Ürün adlarındaki boşluklar düzenlendi. Orta fiyat ve değişimi
                HalApp hesapladı.
              </small>
            </>
          )}
        </div>
      )}
    </section>
  );
}
