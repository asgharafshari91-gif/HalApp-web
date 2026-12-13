"use client";;
import {HaWord} from "@/components/HaLocale";

import Decision,{Monitor} from "./Decision";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import provinces from "./provinces.json";
import "./pulse.css";
type Row = Record<string, any>;
const num = (v: unknown) =>
  v == null
    ? "—"
    : Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const norm = (x: string) =>
  x
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/^afyonkarahisar$/, "afyon")
    .trim();
export function Trust({ id }: { id: string }) {
  const [v, V] = useState<Row>(),
    [msg, M] = useState("");
  return (
    <details
      onToggle={async (e) => {
        if (!e.currentTarget.open || v) return;
        M("Yükleniyor…");
        const r = await supabase.rpc("halapp_pulse", {
          mode_key: "trust",
          target_listing: id,
        });
        V(r.data);
        M(r.data ? "" : "Doğrulanmış hesap gerekli veya ilan kapalı.");
      }}
    >
      <summary><HaWord label={"Ticaret geçmişi"}/></summary>
      {v ? (
        <p>
          {v.verified ? "Doğrulanmış hesap" : "Doğrulama yok"} · {v.since}{" "}
          <HaWord label={"yılından beri"}/>
          <br />
          {v.completed} <HaWord label={"tamamlanan satış ·"}/> {v.partners} <HaWord label={"farklı alıcı"}/>
          <br />★ {num(v.stars)} / 5 · {v.reviews} <HaWord label={"alıcı"}/>
          <br />
          <HaWord label={"İlk yanıt (90 gün) ·"}/> {num(v.hours)} <HaWord label={"saat"}/>
        </p>
      ) : (
        msg
      )}
    </details>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="hp-stat">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}
export function Operations({ d }: { d: Row }) {
  return (
    <section className="hp hp-ops">
      <h2><HaWord label={"Operasyon ve üyelik"}/></h2>
      <Monitor/>
      <div className="hp-grid">
        {Object.entries({
          "Son 5 dk aktif": d.online,
          "Bugün · ₺": d.day,
          "Bu ay · ₺": d.month,
          "Bu yıl · ₺": d.year,
          "30 günde süresi dolan": d.eligible,
          "Yenileyen · %": d.eligible ? (100 * d.renewed) / d.eligible : null,
          "Yenilemeyen · %": d.eligible
            ? (100 * (d.eligible - d.renewed)) / d.eligible
            : null,
          "İlan şikâyeti · 7 gün": d.reports,
          "Olası tekrar grubu": d.duplicates,
          "Açık uyuşmazlık": d.disputes,
          "Sorunlu rapor · 2 gün": d.mailFailed,
          "Kabul edilen e-posta": d.mailAccepted,
          "Analist isteği": d.ai,
        }).map(([l, v]) => (
          <Stat key={l} label={l} value={num(v)} />
        ))}
      </div>
      <p>
        Onaylı Piyasa Zekâsı tahsilatları · Yenileme, süresi dolan hesapların
        bugün geçerli başka bir ücretli dönemi olmasına göre hesaplanır.
      </p>
      <p>
        <HaWord label={"Son fiyat ·"}/> {d.price || "—"}　<HaWord label={"Bülten ·"}/> {d.quote || "—"}　<HaWord label={"Dahili arşiv ·"}/>{" "}
        {d.archive || "—"}
      </p>
      <p>
        <HaWord label={"24 saatte ilan görüntüleyen üyeler (≥3) ·"}/>{" "}
        {d.countries?.map((x: Row) => x.country + " " + x.n).join(" · ") ||
          "Yeterli veri yok"}
      </p>
      <details>
        <summary><HaWord label={"Son yönetici işlemleri"}/></summary>
        {d.audit?.map((a: Row, i: number) => (
          <p key={i}>
            {new Date(a.created_at).toLocaleString("tr-TR", {
              timeZone: "Europe/Istanbul",
            })}{" "}
            · {a.action}
          </p>
        )) || "Kayıt yok"}
      </details>
    </section>
  );
}
export default function Pulse() {
  const [uid, U] = useState("");
  useEffect(() => {
    const x = supabase.auth.onAuthStateChange((_, s) => U(s?.user.id || ""));
    return () => x.data.subscription.unsubscribe();
  }, []);
  return uid ? <Panel key={uid} /> : null;
}
function Panel() {
  const [d, D] = useState<Row>(),
    [busy, B] = useState(false),
    [msg, M] = useState(""),
    [days, T] = useState(30),
    [field, F] = useState("offers"),
    [town, C] = useState(""),
    [fee, R] = useState(""),
    [hold, H] = useState("30"),
    [search, Q] = useState("");
  const lock = useRef(false);
  async function load(pair?: string[], span = days) {
    if (lock.current) return;
    lock.current = true;
    B(true);
    M("");
    try {
      const r = await supabase.rpc("halapp_pulse", {
        item: pair?.[0] || "",
        measure: pair?.[1] || "kg",
        span,
      });
      if (r.error || !r.data) {
        M(
          r.error?.code === "42501"
            ? "Piyasa Zekâsı erişimi gerekiyor."
            : "Veriler yüklenemedi.",
        );
        return;
      }
      if (pair?.[0] !== r.data.product || pair?.[1] !== r.data.unit) R("");
      D(r.data);
      T(span);
      C("");
      Q("");
    } catch {
      M("Bağlantı kesildi. Yeniden dene.");
    } finally {
      lock.current = false;
      B(false);
    }
  }
  const regions: Row[] = d?.regions || [],
    hist: Row[] = d?.history || [],
    pair = [d?.product, d?.unit],
    peak = Math.max(1, ...regions.map((r) => r[field]));
  const vals = hist.map((h) => Number(h.med)),
    lo = Math.min(...vals),
    hi = Math.max(...vals),
    pred = d?.forecast;
  const cost = /^\d+([,.]\d{1,4})?$/.test(fee.trim())
    ? Number(fee.replace(",", ".")) * Number(hold)
    : NaN;
  return (
    <section className="hp">
      <details
        onToggle={(e) => {
          if (e.currentTarget.open && !d) void load();
        }}
      >
        <summary className="hp-head">
          <span>
            <small><HaWord label={"HALAPP　 /　 PİYASA ZEKÂSI"}/></small>
            <b><HaWord label={"Ürün karşılaştırma merkezi"}/></b>
          </span>
          <span aria-hidden="true">＋</span>
        </summary>
        <div className="hp-body" aria-busy={busy}>
          {msg && <p role="alert">{msg}</p>}
          <div className="hp-flex">
            <button disabled={busy} onClick={() => load(pair)}>
              {busy ? "Yükleniyor…" : "Yenile"}
            </button>
            {d && (
              <>
                <input
                  type="search"
                  placeholder="Ürün ara"
                  aria-label="Ürün ara"
                  value={search}
                  onChange={(e) => Q(e.target.value)}
                />
                <select
                  aria-label="Ürün ve birim"
                  disabled={busy}
                  value={JSON.stringify(pair)}
                  onChange={(e) => load(JSON.parse(e.target.value))}
                >
                  {d.pairs
                    ?.filter(
                      (a: string[]) =>
                        a[0] === d.product || norm(a[0]).includes(norm(search)),
                    )
                    .map((a: string[]) => (
                      <option key={JSON.stringify(a)} value={JSON.stringify(a)}>
                        {a.join(" · ")}
                      </option>
                    ))}
                </select>
                {[7, 30, 90, 365].map((x) => (
                  <button
                    disabled={busy}
                    key={x}
                    aria-pressed={days === x}
                    onClick={() => load(pair, x)}
                  >
                    {x} <HaWord label={"gün"}/>
                  </button>
                ))}
              </>
            )}
          </div>
          {d && d.product && (
            <>
              <h2>
                {d.product}{" "}
                <small>
                  ₺ / {d.unit} · {d.today}
                </small>
              </h2>
              <div className="hp-grid">
                {Object.entries({
                  "Güncel ilan medyanı": d.asking,
                  "Karşılıklı onaylı satış": d.sales?.med,
                  "Satış ilanı": regions.reduce((s, r) => s + r.offers, 0),
                  "Alım ilanı": regions.reduce((s, r) => s + r.wanted, 0),
                  "Dönem medyanı": d.season?.now,
                  "365 gün önceki dönem": d.season?.past,
                }).map(([k, v]) => (
                  <Stat key={k} label={k} value={num(v)} />
                ))}
              </div>
              <p>
                {d.sales
                  ? d.sales.n + " farklı alıcı–satıcı çiftinin medyanı."
                  : "Satış fiyatı için en az 5 farklı çift, 3 alıcı ve 3 satıcı gerekir."}{" "}
                Satışları taraflar teyit eder. Banka tahsilatı ayrıca kontrol
                edilir.
              </p>
              {hist.length > 0 ? (
                <>
                  <svg
                    role="img"
                    aria-label="Günlük ilan medyanları"
                    viewBox="0 0 720 130"
                    width="100%"
                  >
                    {hist.map((h, i) => {
                      const x =
                          10 +
                          700 *
                            (1 -
                              (Date.parse(d.today) - Date.parse(h.day)) /
                                86400000 /
                                (days - 1)),
                        y = 114 - (96 * (vals[i] - lo)) / (hi - lo || 1);
                      return (
                        <g key={h.day}>
                          <path
                            d={`M${x} 120V${y}`}
                            stroke="#10b981"
                            strokeWidth={Math.max(1, 125 / days)}
                            opacity=".55"
                          />
                          <circle cx={x} cy={y} r="3" fill="#059669">
                            <title>
                              {h.day} · {h.med} ₺
                            </title>
                          </circle>
                        </g>
                      );
                    })}
                  </svg>
                  <p>
                    {hist.length} <HaWord label={"gün ·"}/> {num(lo)} – {num(hi)} ₺ · En az üç
                    ilanın bulunduğu günler
                  </p>
                </>
              ) : (
                <p><HaWord label={"Bu dönemde günlük grafik için yeterli ilan yok."}/></p>
              )}
              <p>
                {pred
                  ? "7 günlük gösterge · " +
                    num(Math.max(0, pred.med - pred.margin)) +
                    " – " +
                    num(+pred.med + +pred.margin) +
                    " ₺. Son 90 gündeki haftalık mutlak farkların %90’lık dilimi kullanılır. Gelecek için garanti vermez."
                  : "7 günlük tahmin için son 90 günde 70 gözlem günü, 45 haftalık fiyat çifti ve güncel fiyat gerekir."}
              </p>
              <h3><HaWord label={"Arz ve talep · güncel ilanlar"}/></h3>
              <div className="hp-flex">
                {["offers", "wanted"].map((v, i) => (
                  <button
                    aria-pressed={field === v}
                    key={v}
                    onClick={() => F(v)}
                  >
                    {i ? "Alım" : "Satış"}
                  </button>
                ))}
                <span>
                  <HaWord label={"En yüksek ·"}/>{" "}
                  {regions.length
                    ? Math.max(...regions.map((r) => r[field]))
                    : "—"}
                </span>
              </div>
              <svg
                viewBox="0 0 790 370"
                width="100%"
                role="img"
                aria-label="Türkiye il bazında ilan yoğunluğu"
              >
                {(provinces as [string, number[][][]][]).map(
                  ([name, paths]) => {
                    const r = regions.find((a) => norm(a.town) === norm(name));
                    return (
                      <path
                        key={name}
                        d={paths
                          .map(
                            (poly) =>
                              "M" +
                              poly.map((pt) => pt.join(" ")).join("L") +
                              "Z",
                          )
                          .join("")}
                        fill={r?.[field] ? "#008963" : "#9caeab"}
                        fillOpacity={
                          r && r[field] > 0
                            ? 0.4 + (0.6 * r[field]) / peak
                            : 0.22
                        }
                        stroke={r && town === r.town ? "#ffb32c" : "#ffffff"}
                        strokeWidth={r && town === r.town ? 3 : 1}
                        onClick={() => C(r?.town || "")}
                      >
                        <title>
                          {name} · {r?.[field] ?? "—"}
                        </title>
                      </path>
                    );
                  },
                )}
              </svg>
              <div className="hp-flex">
                <button onClick={() => C("")}><HaWord label={"Tüm iller"}/></button>
                {town && <b>{town}</b>}
              </div>
              <div className="hp-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "İl",
                        "Satış",
                        "Alım",
                        "İlan ₺",
                        "Miktar · " + d.unit,
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {regions
                      .filter((r) => !town || r.town === town)
                      .map((r) => (
                        <tr key={r.town}>
                          <td>{r.town}</td>
                          <td>{r.offers}</td>
                          <td>{r.wanted}</td>
                          <td>{num(r.med)}</td>
                          <td>{num(r.qty)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <p>
                Miktar en az üç satıcının ilanlarından hesaplanır. Depo stoğu
                ayrıca gösterilir. Gri alanlarda seçilen türde ilan yok.
              </p>
              <div className="hp-grid">
                <div>
                  <h3><HaWord label={"İhracata hazır ilanlara ilgi"}/></h3>
                  {d.export?.map((x: Row, i: number) => (
                    <p key={i}>
                      {i + 1}. {x.country} · {x.n} <HaWord label={"üye"}/>
                    </p>
                  )) || "Ülke başına en az üç farklı üye gerekir."}
                </div>
                <div>
                  <h3><HaWord label={"Hal bültenleri · son 30 gün"}/></h3>
                  {d.quotes?.map((x: Row) => (
                    <p key={x.region}>
                      {x.region} · {x.day}
                      <br />
                      {num(x.low)} – {num(x.high)} ₺
                    </p>
                  )) || "Eşleşen güncel bülten yok."}
                </div>
              </div>
              <h3><HaWord label={"Çeşit · kalite · kalibre"}/></h3>
              {d.lots?.map((x: Row, i: number) => (
                <p key={i}>
                  {x.variety} · {x.grade} · {x.caliber} <HaWord label={"mm ·"}/> {x.sellers} satıcı
                  · {num(x.med)} ₺
                </p>
              )) || "Satıcı beyanı yok."}
              <p>
                <HaWord label={"Hasat ayları ·"}/>{" "}
                {d.harvest
                  ?.map((x: Row) => x.m + ". ay (" + x.n + " satıcı)")
                  .join(" · ") ||
                  "Son bir yılda aktif ilanlarda tarih beyanı yok."}
              </p>
              <p>
                <a href="/ticaret">
                  <HaWord label={"Ticaret merkezinde kendi ilanına hasat bilgisi ekle →"}/>
                </a>
              </p>
              <h3><HaWord label={"Katılımcı stokları ·"}/> {d.stockItem || d.product}</h3>
              <p>
                {d.stockWeek} haftası · Ürün grubu bazında gönüllü beyanlar. İl
                toplamı veya çeşit bazında stok değildir.
              </p>
              {d.stocks?.map((x: Row) => (
                <p key={x.city}>
                  <b>{x.city}</b>　{num(x.lo)}–{num(x.hi)} <HaWord label={"ton ·"}/>{" "}
                  {x.trend > 0
                    ? "Artış ağırlıklı"
                    : x.trend < 0
                      ? "Azalış ağırlıklı"
                      : "Belirgin yön yok"}
                </p>
              )) || (
                <p>
                  Gösterilebilir stok verisi yok. Doğrulanmış hesap ve bölge
                  başına en az beş uygun katılımcı gerekir.
                </p>
              )}
              {["kg","kilogram"].includes(norm(d.unit)) && <Decision key={d.product} asking={d.asking} sale={d.sales?.med}/>}
              <h3><HaWord label={"Bekletme maliyeti"}/></h3>
              <div className="hp-flex">
                <label>
                  <HaWord label={"₺ / ton / gün"}/>{" "}
                  <input
                    value={fee}
                    inputMode="decimal"
                    onChange={(e) => R(e.target.value)}
                  />
                </label>
                <label>
                  <HaWord label={"Gün"}/>{" "}
                  <input
                    value={hold}
                    type="number"
                    min={1}
                    max={365}
                    onChange={(e) => H(e.target.value)}
                  />
                </label>
                <b>
                  {Number.isFinite(cost) &&
                  cost > 0 &&
                  +hold >= 1 &&
                  +hold <= 365 &&
                  Number.isInteger(+hold)
                    ? num(cost) + " ₺ / ton"
                    : "—"}
                </b>
              </div>
            </>
          )}
          {d && !d.product && <p><HaWord label={"Henüz karşılaştırılabilir ürün yok."}/></p>}
        </div>
      </details>
    </section>
  );
}
export function Lot({ id }: { id: string }) {
  const [msg, M] = useState(""),
    [busy, B] = useState(false);
  return (
    <details>
      <summary><HaWord label={"Çeşit ve hasat bilgisi ekle"}/></summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          B(true);
          try {
            const x = await supabase.rpc("halapp_lot_details", {
              lot: id,
              cultivar: f.get("variety"),
              quality: f.get("grade"),
              size_mm: f.get("size"),
              picked: f.get("date") || null,
            });
            M(
              x.error
                ? "Beyan kaydedilemedi. Aktif satış ilanını ve tarihi kontrol et."
                : "Kaydedildi.",
            );
          } finally {
            B(false);
          }
        }}
      >
        <input
          required
          name="variety"
          aria-label="Çeşit"
          placeholder="Çeşit"
          maxLength={48}
        />
        <label>
          <HaWord label={"Kalite"}/>
          <select name="grade">
            {["—", "Extra", "I", "II"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <HaWord label={"Kalibre (mm)"}/>
          <select name="size">
            {["—", "<55", "55–64", "65–74", "75–84", "85+"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <HaWord label={"Hasat tarihi"}/>
          <input type="date" name="date" />
        </label>
        <button disabled={busy}><HaWord label={"Kaydet"}/></button>
        <p role="status">{msg}</p>
      </form>
    </details>
  );
}
