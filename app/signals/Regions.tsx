"use client";;
import {HaWord} from "@/components/HaLocale";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { codes } from "../api/regions/metrics";
import "./prices.css";
type Panel = {
  title: string;
  note: string;
  source?: string;
  license?: string;
  rows: string[][];
};
const links = [
  ["Ankara", "https://www.ankara.bel.tr/hal-fiyatlari"],
  [
    "İstanbul",
    "https://tarim.ibb.istanbul/avrupa-yakasi-hal-mudurlugu/hal-fiyatlari.html",
  ],
  ["Mersin", "https://www.mersin.bel.tr/hal-fiyatlari"],
  ["Antalya", "https://www.antalya.bel.tr/tr/halden-gunluk-fiyatlar"],
  [
    "Konya · 2023 arşivi",
    "https://acikveri.konya.bel.tr/tr/dataset/meyve-sebze-hal-fiyatlari",
  ],
];
export default function Regions() {
  const [show, S] = useState(false),
    [code, C] = useState("080810"),
    [day, T] = useState(
      new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }),
    ),
    [query, Q] = useState(""),
    [uid, U] = useState(""),
    [panel, V] = useState<Panel>(),
    [msg, M] = useState(""),
    [reload, R] = useState(0);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) =>
      U(s?.user.id || ""),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let alive = true;
    V(undefined);
    Q("");
    M("");
    if (!show || !uid || !day) return;
    async function read() {
      const { data } = await supabase.auth.getSession();
      if (!alive || data.session?.user.id !== uid) return;
      const r = await fetch("/api/regions?day=" + day, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + data.session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
        signal: AbortSignal.timeout(16000),
      });
      if (!alive) return;
      if (r.status === 403) {
        M("Piyasa Zekâsı üyeliğinizi kontrol edin.");
        return;
      }
      if (!r.ok) throw Error();
      const v = await r.json();
      if (alive) V(v);
    }
    read().catch(() => {
      if (alive) M("Bülten alınamadı. Bağlantıyı kontrol edin.");
    });
    return () => {
      alive = false;
    };
  }, [show, uid, code, day, reload]);
  const rows = panel?.rows.filter(([name]) =>
    name.toLocaleLowerCase("tr").includes(query.trim().toLocaleLowerCase("tr")),
  );
  return (
    <section className="hf">
      <button
        className="hft"
        style={{ background: "linear-gradient(120deg,#162f43,#19525d)" }}
        aria-expanded={show}
        onClick={() => S(!show)}
      >
        <span>
          <small><HaWord label={"HAL BÜLTENLERİ / EUROSTAT"}/></small>
          <strong><HaWord label={"Bölgesel fiyatlar ve AB ticareti"}/></strong>
        </span>
        <span>{show ? "Kapat −" : "İncele +"}</span>
      </button>
      {show && (
        <div className="hfb">
          <div className="hfr">
            {[
              ["080810", "Avrupa Birliği"],
              ["bursa", "Bursa"],
              ["antalya", "Antalya"],
            ].map(([k, v]) => (
              <button
                key={k}
                aria-pressed={
                  k === "080810" ? Object.hasOwn(codes, code) : code === k
                }
                onClick={() => {
                  C(k);
                  if (!day) T(new Date().toISOString().slice(0, 10));
                }}
              >
                {v}
              </button>
            ))}
          </div>
          {code === "antalya" ? (
            <label>
              <HaWord label={"Bülten tarihi"}/>{" "}
              <input
                style={{ width: 176 }}
                type="date"
                value={day}
                onChange={(e) => T(e.target.value)}
              />
            </label>
          ) : code === "bursa" ? (
            <input
              style={{ width: "100%" }}
              aria-label="Ürün ara"
              placeholder="Ürün ara"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
          ) : (
            <select
              aria-label="İhraç ürünü"
              value={code}
              onChange={(e) => C(e.target.value)}
            >
              {Object.entries(codes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
          {!uid ? (
            <p><HaWord label={"Verileri görmek için giriş yapın."}/></p>
          ) : !panel ? (
            <p role="status">
              {msg || (!day ? "Tarih seçin." : "Veriler alınıyor…")}{" "}
              {msg && <button onClick={() => R(reload + 1)}><HaWord label={"Yenile"}/></button>}
            </p>
          ) : (
            <>
              <strong>{panel.title}</strong>
              <p>{panel.note}</p>
              <div style={{ maxHeight: 455, overflow: "auto" }}>
                {rows?.map(([k, v], i) => (
                  <div
                    key={i}
                    className="hfr"
                    style={{
                      padding: "12px 6px",
                      borderBottom: "1px solid #73998c44",
                      margin: 0,
                    }}
                  >
                    <b>{k}</b>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>
                      {v}
                    </span>
                  </div>
                ))}
              </div>
              {!rows?.length && code !== "antalya" && <p><HaWord label={"Veri bulunamadı."}/></p>}
              <div className="hfr">
                {panel.source && (
                  <a href={panel.source} target="_blank" rel="noreferrer">
                    {code === "antalya"
                      ? "Belediye PDF bültenini aç"
                      : "Veri kaynağı"}{" "}
                    ↗
                  </a>
                )}
                {panel.license && <a href={panel.license}><HaWord label={"Açık veri lisansı"}/></a>}
              </div>
            </>
          )}
          <details>
            <summary><HaWord label={"Belediyelerin kendi fiyat sayfaları"}/></summary>
            <div className="hfr">
              {links.map(([k, v]) => (
                <a key={k} href={v} target="_blank" rel="noreferrer">
                  {k} ↗
                </a>
              ))}
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
