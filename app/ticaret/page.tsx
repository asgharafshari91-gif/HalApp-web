"use client";;
import {HaWord} from "@/components/HaLocale";

import { Trust, Lot } from "../signals/Pulse";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import "./hub.css";
type Obj = Record<string, any>;
export default function Exchange() {
  const [view, V] = useState<Obj>(),
    [language, L] = useState("tr"),
    [tab, T] = useState("deals"),
    [params, P] = useState<Obj>({}),
    [dialog, D] = useState<Obj>(),
    [busy, B] = useState(false),
    [msg, M] = useState(""),
    [auth, A] = useState(""),
    seq = useRef(0);
  const t = view?.labels ?? {};
  useEffect(() => {
    const url = new URLSearchParams(location.search);
    if (url.get("id")) {
      T("items");
      const ref=url.get("id")!;
      if(ref.startsWith("HA-"))void supabase.from("ha_market_feed").select("id").eq("public_no",ref).maybeSingle().then(({data})=>{if(data)P({id:data.id});else M("İlan bulunamadı")});
      else P({id:ref});
    } else if (url.get("tab") === "rooms") T("rooms");
    else if (url.get("tab") === "control") T("control");
    L(localStorage.getItem("ha-language") || "tr");
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === "SIGNED_OUT") {
        V(undefined);
        D(undefined);
      }
      A(s?.user?.id || "");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    const n = ++seq.current;
    V(undefined);
    D(undefined);
    M("");
    if (!auth) return;
    async function get() {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/exchange", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + data.session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tab, lang: language, params }),
        signal: AbortSignal.timeout(18000),
      });
      if (!r.ok) throw Error();
      const v = await r.json();
      if (n === seq.current) V(v);
    }
    get().catch(() => {
      if (n === seq.current)
        M("Veriler alınamadı. Tarihleri ve bağlantını kontrol et.");
    });
    return () => {
      seq.current++;
    };
  }, [tab, params, language, auth]);
  async function send(form: HTMLFormElement) {
    if (!dialog || busy) return;
    B(true);
    M("");
    const { a, r } = dialog,
      values: Obj = { ...a.preset, id: r.id, rev: r.rev };
    for (const f of a.fields) {
      const el = form.elements.namedItem(f.key) as HTMLInputElement;
      values[f.key] =
        f.type === "check"
          ? el.checked
          : f.type === "number"
            ? el.value.trim().replace(",", ".")
            : el.value.trim();
    }
    try {
      const { error } = await supabase.rpc("halapp_exchange", {
        cmd: a.cmd,
        params: values,
      });
      if (error) throw error;
      D(undefined);
      if (["offer", "reserve"].includes(a.cmd)) {
        T("deals");
        P({});
      } else P({ ...params });
    } catch {
      M(t.retry);
    } finally {
      B(false);
    }
  }
  const buttons = (r: Obj) =>
    (r.actions || []).map((a: Obj) => (
      <button
        key={a.label}
        onClick={() => {
          M("");
          D({ a, r });
        }}
      >
        {a.label}
      </button>
    ));
  return (
    <main className="ex" dir={language === "ar" ? "rtl" : "ltr"}>
      <header>
        <div>
          <small>HALAPP &nbsp; / &nbsp; TRADE</small>
          <h1>{t.hub || "Ticaret merkezi"}</h1>
        </div>
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => {
            L(e.target.value);
            localStorage.setItem("ha-language", e.target.value);
          }}
        >
          {["tr", "en", "ar", "ru"].map((v, i) => (
            <option value={v} key={v}>
              {["Türkçe", "English", "العربية", "Русский"][i]}
            </option>
          ))}
        </select>
      </header>
      {!auth ? (
        <p><HaWord label={"Devam etmek için HalApp hesabına giriş yap."}/></p>
      ) : !view ? (
        <p role="status">
          {msg || "…"}{" "}
          {msg && (
            <button
              onClick={() => {
                T("deals");
                P({});
              }}
            >
              <HaWord label={"Yenile"}/>
            </button>
          )}
        </p>
      ) : (
        <>
          <nav>
            {[
              "deals",
              "items",
              "rooms",
              ...(view.admin ? ["control"] : []),
            ].map((k) => (
              <button
                aria-pressed={k === tab}
                key={k}
                onClick={() => {
                  T(k);
                  P({});
                }}
              >
                {t[k]}
              </button>
            ))}
          </nav>
          {view.banner && <strong>{view.banner}</strong>}
          {tab !== "control" && (
            <form
              className="tools"
              onSubmit={(e) => {
                e.preventDefault();
                P(Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <input
                aria-label={t.search}
                placeholder={t.search}
                name="term"
                maxLength={80}
                defaultValue={params.term}
              />
              {tab === "rooms" && (
                <>
                  <label>
                    {t.start}
                    <input
                      type="date"
                      required
                      name="start"
                      defaultValue={view.start}
                    />
                  </label>
                  <label>
                    {t.end}
                    <input
                      type="date"
                      required
                      name="end"
                      defaultValue={view.end}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      value="true"
                      name="ca"
                      defaultChecked={params.ca === "true"}
                    />{" "}
                    {t.ca}
                  </label>
                </>
              )}
              <button>{t.search}</button>
            </form>
          )}
          <div className="acts">{buttons({ actions: view.buttons })}</div>
          <p>{view.notice}</p>
          <div className="cards">
            {view.cards.map((r: Obj, i: number) => (
              <article key={r.id || i}>
                {tab === "deals" && (
                  <div className="trade-id">
                    <HaWord label={"HalApp ·"}/> {r.id} · {new Date().toLocaleDateString("tr-TR")}
                  </div>
                )}
                {r.tag && <b>{r.tag}</b>}
                <h2>{r.title}</h2>
                {tab === "items" &&
                  (r.tag === t.mine ? <Lot id={r.id} /> : <Trust id={r.id} />)}
                <div className="lines">
                  {r.lines.map((v: string, j: number) => (
                    <div key={j}>{v}</div>
                  ))}
                </div>
                {r.history?.length > 0 && (
                  <details>
                    <summary>{t.history}</summary>
                    {r.history.map((v: string, j: number) => (
                      <p key={j}>{v}</p>
                    ))}
                  </details>
                )}
                <div className="acts">
                  {r.link && (
                    <a href={r.link} target="_blank" rel="noreferrer">
                      {tab === "rooms" ? t.near : t.go} ↗
                    </a>
                  )}
                  {buttons(r)}
                  {tab === "deals" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        const card = e.currentTarget.closest("article");
                        if (!card) return;
                        card.classList.add("trade-print");
                        const detail = card.querySelector("details"),
                          was = detail?.open;
                        if (detail) detail.open = true;
                        window.addEventListener(
                          "afterprint",
                          () => {
                            card.classList.remove("trade-print");
                            if (detail && !was) detail.open = false;
                          },
                          { once: true },
                        );
                        window.print();
                      }}
                    >
                      {t.print}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!view.cards.length && <p>{t.empty}</p>}
          <div className="acts">
            {params.skip > 0 && (
              <button onClick={() => P({ ...params, skip: params.skip - 20 })}>
                {t.back}
              </button>
            )}
            {view.more && (
              <button
                onClick={() => P({ ...params, skip: (params.skip || 0) + 20 })}
              >
                {t.next}
              </button>
            )}
          </div>
          {dialog && (
            <div className="shade">
              <form
                role="dialog"
                aria-modal="true"
                aria-label={dialog.a.label}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !busy) D(undefined);
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(e.currentTarget);
                }}
              >
                <small>{dialog.r.title || t.hub}</small>
                <h2>{dialog.a.label}</h2>
                {dialog.r.lines?.slice(0, 5).map((v: string, i: number) => (
                  <div key={i}>{v}</div>
                ))}
                {dialog.a.cmd === "reserve" && (
                  <p>
                    {view.start} → {view.end}
                  </p>
                )}
                {dialog.a.fields.map((f: Obj) => (
                  <label key={f.key}>
                    {f.label}
                    {f.type === "select" ? (
                      <select name={f.key} required>
                        {f.options.map((v: string) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        name={f.key}
                        type={f.type === "check" ? "checkbox" : "text"}
                        maxLength={300}
                        inputMode={f.type === "number" ? "decimal" : "text"}
                        required={!["optional", "check"].includes(f.type)}
                      />
                    )}
                  </label>
                ))}
                <p>{t.noPay}</p>
                {msg && <p role="alert">{msg}</p>}
                <div className="acts">
                  <button
                    disabled={busy}
                    type="button"
                    onClick={() => D(undefined)}
                  >
                    {t.back}
                  </button>
                  <button disabled={busy}>{t.save}</button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </main>
  );
}
