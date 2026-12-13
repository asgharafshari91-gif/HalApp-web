import {HaWord,useAppLanguage} from "@/components/HaLocale";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Panels } from "./ProDesk";
import type { Panel, Plus } from "../api/trader/analysis";
type Fields = Record<string, string>;
type Result = {
  panels: Panel[];
  fields: Fields;
  admin: boolean;
  mail: boolean;
  forms?: Record<string, Fields>;
  pref?: { period: number; lang: string };
};
export default function Studio({ d, tab }: { d: Plus; tab: number }) {
  const locale=useAppLanguage();
  const [res, set] = useState<Result>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [result, show] = useState<Panel>(),
    [lang, language] = useState<string>(locale),
    [company, name] = useState(""),
    [brand, logo] = useState(""),
    [period, periodSet] = useState("0");
  useEffect(()=>language(locale),[locale]);
  const seq = useRef(0);
  async function run(format = "json", values: Fields = {}) {
    const id = ++seq.current;
    wait(true);
    say("");
    try {
      const token = (await supabase.auth.getSession()).data.session
        ?.access_token;
      const r = await fetch("/api/research", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          days: d.days,
          product: d.product,
          city: d.city,
          source: d.source,
          lang,
          company,
          brand: format === "pdf" ? brand : "",
          format,
          values,
          question: values.question,
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (id !== seq.current) return;
      if (!r.ok) throw Error();
      if (["pdf", "xlsx"].includes(format)) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(await r.blob());
        link.download = "HalApp-" + lang + "." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        return;
      }
      const x = await r.json();
      if (format === "json") {
        set(x);
        if (x.pref) {
          periodSet(String(x.pref.period));
          language(x.pref.lang);
        }
      } else if (format === "calc") show(x.result);
      else say("Kaydedildi.");
    } catch {
      say(
        "İşlem tamamlanamadı. Bağlantı, değerler, tarih ve mükerrer kayıtları kontrol et.",
      );
    } finally {
      if (id === seq.current) wait(false);
    }
  }
  useEffect(() => {
    run();
    return () => {
      seq.current++;
    };
  }, [d.at]);
  function form(kind: string, fields: Fields, title: string) {
    const admin = ["quote", "cold"].includes(kind);
    return (
      <form
        className="deskfields"
        onChange={() => {
          if (kind === "calc") show(undefined);
          say("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget)) as Fields;
          for (const k of [
            "kg",
            "buy",
            "now",
            "later",
            "days",
            "loss",
            "kwh",
            "rate",
            "other",
            "finance",
            "ship",
            "fee",
            "capacity",
            "low",
            "high",
          ])
            if (v[k]) v[k] = v[k].replace(",", ".");
          run(kind, v);
        }}
      >
        {Object.entries(fields).map(([key, label]) => (
          <label key={key}>
            <HaWord label={String(label)} />
            <input
              name={key}
              required={kind !== "json"}
              maxLength={180}
              type={key === "date" ? "date" : "text"}
              inputMode={kind === "calc" ? "decimal" : "text"}
            />
          </label>
        ))}
        {admin && (
          <label>
            <input type="checkbox" required name="verified" value="true" />{" "} <HaWord label={"Veriyi kaynağından doğruladım."}/> </label>
        )}
        <button disabled={busy}><HaWord label={String(title)} /></button>
      </form>
    );
  }
  return (
    <div className="prodesk" id="reports">
      {busy && <p role="status"> <HaWord label={"Hazırlanıyor…"}/> </p>}
      {res && tab === 6 && (
        <>
          <section>
            <h2> <HaWord label={"Hangi konuya bakalım?"}/> </h2>
            {form(
              "json",
              { question: "Örn. Fiyat farkı hangi şehirlerde?" },
              "İncele",
            )}
          </section>
          <Panels items={res.panels.filter((_, i) => i < 2 || i >= 5)} />
        </>
      )}
      {res && tab === 7 && (
        <>
          <section>
            <h2> <HaWord label={"Bugün satarsam, bekletirsem"}/> </h2>
            <p>
              Partine ait değerleri gir. Olmayan giderler için 0 yaz. Rakamlar
              kaydedilmez.
            </p>
            {form("calc", res.fields, "Sonuçları karşılaştır")}
          </section>
          {result && <Panels items={[result]} />}
          <Panels items={res.panels.slice(2, 5)} />
        </>
      )}
      {res && tab === 8 && (
        <>
          <section>
            <h2> <HaWord label={"Rapor merkezi"}/> </h2>
            <p>
              Üstteki 1, 7 veya 30 günlük seçiminle sabah bülteni, haftalık
              değerlendirme veya sektör raporu oluştur. Ürün isimleri kayıt
              dilinde kalır.
            </p>
            <div className="deskfields">
              <label> <HaWord label={"Rapor dili"}/> <select value={lang} onChange={(e) => language(e.target.value)}>
                  {["tr", "en", "ar", "ru"].map((v, i) => (
                    <option key={v} value={v}>
                      {["Türkçe", "English", "العربية", "Русский"][i]}
                    </option>
                  ))}
                </select>
              </label>
              <label> <HaWord label={"Firma adı"}/> <input
                  maxLength={42}
                  value={company}
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              <label>
                PDF firma logosu
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={async (e) => {
                    logo("");
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      if (f.size > 3000000) throw Error();
                      const im = await createImageBitmap(f);
                      const canvas = document.createElement("canvas");
                      canvas.width = canvas.height = 160;
                      const s = 160 / Math.max(im.width, im.height);
                      canvas
                        .getContext("2d")!
                        .drawImage(
                          im,
                          (160 - s * im.width) / 2,
                          (160 - s * im.height) / 2,
                          s * im.width,
                          s * im.height,
                        );
                      im.close();
                      logo(canvas.toDataURL());
                    } catch {
                      say("En fazla 3 MB PNG veya JPEG seç.");
                    }
                  }}
                />
              </label>
              {brand && <img src={brand} width={64} alt="Firma logosu" />}
              <button disabled={busy} onClick={() => run("pdf")}> <HaWord label={"Markalı PDF"}/> </button>
              <button disabled={busy} onClick={() => run("xlsx")}> <HaWord label={"Excel indir"}/> </button>
            </div>
          </section>
          <section>
            <h2> <HaWord label={"Otomatik e-posta"}/> </h2>
            <p>
              {res.mail
                ? "Hesabının doğrulanmış adresine genel fiyat özeti gönderilir. Saat 07.00 TSİ. Haftalık pazartesi, aylık ayın ilk günü."
                : "Gönderici yapılandırılmadı. Dosyaları yukarıdan indirebilirsin."}
            </p>
            {(res.mail || res.pref) && (
              <>
                <select
                  aria-label="Bülten sıklığı"
                  value={period}
                  onChange={(e) => periodSet(e.target.value)}
                >
                  {[0, 1, 7, 30].map((v, i) => (
                    <option value={v} key={i}>
                      {["Kapalı", "Günlük", "Haftalık", "Aylık"][i]}
                    </option>
                  ))}
                </select>
                <button disabled={busy} onClick={() => run("mail", { period })}> <HaWord label={"Tercihi kaydet"}/> </button>
              </>
            )}
          </section>
          {res.admin &&
            res.forms &&
            Object.entries(res.forms).map(([key, f]) => (
              <section key={key}>
                <details>
                  <summary>
                    Yönetici ·{" "}
                    {key === "cold"
                      ? "Depo bölmesi kaydı"
                      : "Kaynaklı piyasa fiyatı"}
                  </summary>
                  <p>
                    Her gün için tek kayıt. Bölme kodunu değiştirme. Kişisel
                    bilgi girme.
                  </p>
                  {form(key, f, "Doğrulanmış kaydı ekle")}
                </details>
              </section>
            ))}
        </>
      )}
      {msg && <p role="alert">{msg}</p>}
    </div>
  );
}
