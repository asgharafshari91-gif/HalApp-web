import {HaWord} from "@/components/HaLocale";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { trade, type Plus, type Panel } from "../api/trader/analysis";
type Props = {
  d: Plus;
  tab: number;
  select: (v: string) => void;
  reload: () => void;
};
type Land = [string, string, string, number[][]];
function World({ d }: { d: Plus }) {
  const [land, setLand] = useState<Land[]>([]),
    [site, set] = useState(""),
    [res, put] = useState<{
      cities: string[];
      site: string;
      panels: Panel[];
    }>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    fetch("/market-land.json")
      .then((x) => x.json())
      .then(setLand)
      .catch(() => {});
  }, []);
  useEffect(() => {
    let active = true;
    async function run() {
      const session = (await supabase.auth.getSession()).data.session;
      const r = await fetch("/api/trader", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          world: true,
          days: d.days,
          city: d.city,
          source_filter: d.source,
          product: d.product,
          site,
        }),
        signal: AbortSignal.timeout(22000),
      });
      if (!r.ok) throw Error();
      const json = await r.json();
      if (active) put(json);
    }
    run().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
    };
  }, [d, site]);
  return (
    <>
      <section>
        <h2> <HaWord label={"İlginin geldiği ülkeler"}/> </h2>
        <svg
          viewBox="0 0 720 360"
          role="img"
          aria-label="İlan görüntülenen ülkeler"
          style={{ background: "#0b3032", borderRadius: 16, width: "100%" }}
        >
          {land.map(([code, tr, en, rings], i) => {
            const n = d.countries?.find((x) =>
              [code, tr, en].some(
                (s) => s.toLowerCase() === x.label.toLowerCase(),
              ),
            )?.n;
            return (
              <path
                key={i}
                d={rings.map((r) => "M" + r.join(" ") + "Z").join("")}
                stroke="#0b3032"
                strokeWidth=".55"
                fill={n ? "#c0fa72" : "#386160"}
              >
                <title>
                  {tr} · {n || 0}
                </title>
              </path>
            );
          })}
        </svg>
        <small> <HaWord label={"Yeşil alanlarda görüntüleme var · Natural Earth"}/> </small>
      </section>
      {failed ? (
        <p role="alert"> <HaWord label={"Kaynaklara ulaşılamadı. Yenile ile tekrar dene."}/> </p>
      ) : !res ? (
        <p role="status"> <HaWord label={"Piyasa verileri alınıyor…"}/> </p>
      ) : (
        <>
          <label> <HaWord label={"Hava tahmini ili"}/> {" "}
            <select
              value={res.site}
              onChange={(e) => {
                put(undefined);
                set(e.target.value);
              }}
            >
              {res.cities.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <Panels items={res.panels} />
        </>
      )}
    </>
  );
}
export function Panels({ items }: { items: Panel[] }) {
  return (
    <>
      {items.map((p, index) => (
        <section key={p.title + index}>
          <h2><HaWord label={p.title}/></h2>
          <p>
            <HaWord label={p.note}/>{" "}
            {p.url && (
              <a target="_blank" rel="noopener noreferrer" href={p.url}> <HaWord label={"Kaynak ↗"}/> </a>
            )}
          </p>
          {p.rows.length ? (
            p.rows.map((r, i) => (
              <div className="deskrow" key={i}>
                <strong>{r[0]}</strong>
                {r.slice(1).map((x, j) => (
                  <span key={j}>{x}</span>
                ))}
              </div>
            ))
          ) : (
            <small> <HaWord label={"Gösterilecek kayıt yok."}/> </small>
          )}
        </section>
      ))}
    </>
  );
}
function Watch({ d, select, reload }: Props) {
  const old = d.watching?.find((x) => x.prod === d.product),
    units = [
      ...new Set(
        (d.stock || [])
          .filter((x) => x.prod === d.product && x.unit !== "—" && x.med)
          .map((x) => x.unit),
      ),
    ];
  const [unit, su] = useState(old?.unit || units[0] || ""),
    [price, sp] = useState(String(old?.ceiling ?? "")),
    [views, sv] = useState(String(old?.interest ?? "")),
    [busy, sb] = useState(false),
    [msg, sm] = useState("");
  async function save(remove = "") {
    const v = views.trim(),
      p = price.trim().replace(",", ".");
    if (
      !remove &&
      ((p &&
        (!units.includes(unit) ||
          !/^\d+(\.\d+)?$/.test(p) ||
          !(+p > 0 && Number.isFinite(+p)))) ||
        (v && (!/^\d+$/.test(v) || +v < 1 || +v > 2147483647)))
    )
      return sm(
        "Pozitif fiyat ve geçerli birim veya tam sayı görüntüleme eşiği gir.",
      );
    sb(true);
    try {
      const { error } = await supabase.rpc("halapp_watch", {
        item: remove || d.product,
        measure: !remove && p ? unit : "",
        price_limit: !remove && p ? +p : null,
        view_limit: !remove && v ? +v : null,
        remove_item: !!remove,
      });
      if (error) throw error;
      sm(remove ? "Takip kaldırıldı." : "Takip kaydedildi.");
      reload();
    } catch {
      sm("Kaydedilemedi. Aktif ürün, birim ve takip sınırını kontrol et.");
    } finally {
      sb(false);
    }
  }
  return (
    <section>
      <h2> <HaWord label={"Ürün takibi ·"}/> {d.watching?.length || 0}/30</h2>
      <p>
        Türkiye genelinde en düşük ilan fiyatı hedefe iner veya son 24 saatin
        görüntülemesi eşiğe ulaşırsa uygulama içi bildirim al. 15 dakikada bir
        kontrol edilir. Eşikleri boş bırakarak yalnızca takip edebilirsin.
      </p>
      {!d.product ? (
        <strong> <HaWord label={"Başlamak için yukarıdan bir ürün seç."}/> </strong>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <strong>{d.product}</strong>
          {(units.length > 0 || price) && (
            <>
              <label> <HaWord label={"En yüksek alış fiyatım (TL)"}/> <input
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => sp(e.target.value)}
                />
              </label>
              <label> <HaWord label={"Birim"}/> <select value={unit} onChange={(e) => su(e.target.value)}>
                  {!units.includes(unit) && (
                    <option value={unit}>Birim seç</option>
                  )}
                  {units.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label> <HaWord label={"24 saatte görüntüleme"}/> <input
              inputMode="numeric"
              value={views}
              onChange={(e) => sv(e.target.value)}
            />
          </label>
          <button disabled={busy}> <HaWord label={"Takibi kaydet"}/> </button>
        </form>
      )}
      <p role="status">{msg}</p>
      {d.watching?.map((x) => (
        <div className="deskrow" key={x.prod}>
          <button onClick={() => select(x.prod)}>{x.prod}</button>
          <span>
            {x.ceiling ? x.ceiling + " TL/" + x.unit : ""}{" "}
            {x.interest ? x.interest + " görüntüleme" : ""}
          </span>
          <button disabled={busy} onClick={() => save(x.prod)}> <HaWord label={"Takibi bırak"}/> </button>
        </div>
      ))}
    </section>
  );
}
export default function ProDesk(p: Props) {
  return (
    <div className="prodesk">
      {p.tab === 3 ? (
        <Panels items={trade(p.d)} />
      ) : p.tab === 4 ? (
        <World d={p.d} />
      ) : (
        <Watch {...p} />
      )}
    </div>
  );
}
