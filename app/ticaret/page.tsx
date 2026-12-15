"use client";;
import {StockCard} from "@/components/StockCard"

import {HaWord,useAppLanguage,useHaLabel} from "@/components/HaLocale";

import { Trust, Lot } from "../signals/Pulse";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import "./hub.css";
type Obj = Record<string, any>;
export default function Exchange() {
  const [view, V] = useState<Obj>(),
    language=useAppLanguage(),tr=useHaLabel(),
    [scope,filter]=useState("all"),[preview,estimate]=useState(""),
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
    V(undefined);filter("all");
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
    const say=(tr:string,en:string,ru:string,ar:string)=>({tr,en,ru,ar}[language])
    if(a.cmd==="offer"){
      if(!/^\d{1,11}(?:\.\d{1,3})?$/.test(values.qty)||!/^\d{1,12}(?:\.\d{1,2})?$/.test(values.price)||Number(values.qty)<=0||Number(values.price)<=0){
        M(say("Pozitif miktar ve birim fiyat gir. Binlik ayırıcı kullanma. Miktar en fazla 3, fiyat 2 ondalık basamak olabilir.","Enter positive values without thousands separators. Use up to 3 decimals for quantity and 2 for price.","Введите положительные числа без разделителей тысяч. До 3 знаков для количества и 2 для цены.","أدخل قيماً موجبة دون فواصل آلاف. حتى ٣ منازل للكمية و٢ للسعر."))
        B(false);return
      }
      if(r.product?.quantity>0&&Number(values.qty)>Number(r.product.quantity)){
        M(say("İlan miktarı aşıldı. En fazla","Maximum available","Максимум","الحد الأقصى")+" "+r.product.quantity+" "+(r.product.unit||""))
        B(false);return
      }
    }
    try {
      const { error } = await supabase.rpc("halapp_exchange", {
        cmd: a.cmd,
        params: values,
      });
      if(error){
        if(error.message==="unavailable"||error.code==="P0002")M(say("İlan veya istenen miktar artık uygun değil. İlanı yenileyip kontrol et.","Refresh the listing and check availability.","Обновите объявление и проверьте доступность.","حدّث الإعلان وتحقق من التوفر."))
        else if(error.code==="42501")M(say("İşlem yetkin yok. Oturumunu ve hesap doğrulamanı kontrol et.","Check your session and account verification.","Проверьте вход и подтверждение аккаунта.","تحقق من تسجيل الدخول وتوثيق الحساب."))
        else if(error.message==="limit")M(say("Saatlik işlem sınırına ulaştın.","Hourly limit reached.","Достигнут часовой лимит.","تم بلوغ الحد بالساعة."))
        else if(error.message==="stale")M(say("Teklif değişti. Sayfayı yenile.","Offer changed. Refresh the page.","Обновите страницу.","حدّث الصفحة."))
        else M(say("İşlem doğrulanamadı. Tekrar denemeden önce işlemlerini kontrol et.","Check your deals before retrying.","Проверьте сделки перед повтором.","تحقق من صفقاتك قبل المحاولة مجدداً.")+(/^[A-Z0-9]{5}$/.test(error.code)?" ("+error.code+")":""))
        return
      }
      D(undefined);
      if (["offer", "reserve"].includes(a.cmd)) {
        T("deals");
        P({});
      } else P({ ...params });
    } catch {
      M(say("Bağlantıyı ve işlemlerini kontrol et.","Check your connection and deals.","Проверьте соединение и сделки.","تحقق من الاتصال والصفقات."));
    } finally {
      B(false);
    }
  }
  const cards:Obj[]=view?.cards||[]
  const groups=tab==="items"?[["all",tr("Tümü")],["mine",t.mine],["offer",t.offer]]:tab==="deals"?[["all",tr("Tümü")],["turn",t.yourTurn],["pending",t.pending],["completed",t.completed]]:[]
  const matches=(r:Obj,key:string)=>key==="all"|| (key==="mine"?r.tag===t.mine:key==="offer"?r.actions?.length>0:key==="turn"?r.lines.includes(t.yourTurn):r.tag===t[key])
  const visible=cards.filter(r=>matches(r,scope))
  const buttons = (r: Obj) =>
    (r.actions || []).map((a: Obj) => (
      <button
        key={a.label}
        onClick={() => {
          M("");
          estimate("");D({ a, r });
        }}
      >
        {a.label}
      </button>
    ));
  return (
    <main className="ex" dir={language === "ar" ? "rtl" : "ltr"}>
      <header>
        <div>
          <small>HALAPP &nbsp; / &nbsp; LİSTER</small>
          <h1>{t.hub || tr("Ticaret merkezi")}</h1><p>{tr("İlanları incele, tekliflerini yönet ve anlaşmalarını takip et.")}</p>
        </div>
        <a href={auth?"/my-listings":"/auth?next=/ticaret"}>{tr(auth?"İlanlarım":"Giriş Yap")} ↗</a>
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
          {groups.length>0&&cards.length>0&&<><div className="trade-track">{groups.map(([id,label])=><button key={id} onClick={()=>filter(id)} aria-pressed={scope===id}>{label}<strong>{cards.filter(r=>matches(r,id)).length}</strong></button>)}</div></>}
          {(params.term||params.id)&&<button onClick={()=>P({})}>{tr("Filtreleri temizle")} ×</button>}
          <div className={tab==="items"?"stock-shelf":"cards"}>
            {visible.map((r: Obj, i: number) => tab==="items"?
              <StockCard key={r.id} x={r.product||{title:r.title,city:r.lines[0],post_type:"product"}} tag={r.tag} score={r.lines.find((line:string)=>line.startsWith("★"))}
              actions={r.tag===t.mine?<a href="/my-listings">{tr("İlanlarım")}</a>:buttons(r)}
              extra={r.tag===t.mine?<Lot id={r.id}/>:<Trust id={r.id}/>}/> : (
              <article key={r.id || i} data-tier={r.product?.tier>1}>
                
                {tab === "deals" && (
                  <div className="trade-id">
                    <HaWord label={"HalApp ·"}/> {r.id} · {new Date().toLocaleDateString("tr-TR")}
                  </div>
                )}
                {r.tag && <b>{r.tag}</b>}
                <h2>{r.title}</h2>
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
          {!visible.length && <div className="md-empty">{t.empty} {tab==="deals"&&<button onClick={()=>{T("items");P({})}}>{t.items} →</button>}</div>}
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
                onChange={e=>{
                  if(dialog.a.cmd!=="offer")return
                  const f=new FormData(e.currentTarget),val=(k:string)=>Number(String(f.get(k)).replace(",","."))
                  const total=val("qty")*val("price")
                  estimate(val("qty")>0&&val("price")>0&&Number.isFinite(total)?total.toLocaleString(language,{maximumFractionDigits:2})+" "+f.get("currency"):"")
                }}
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
                {preview&&<div role="status" className="ex-total">{t.total} · {preview}</div>}<p>{t.noPay}</p>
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

