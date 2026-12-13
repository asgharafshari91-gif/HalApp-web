"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Order = {
  order_id: string;
  code: string;
  title: string;
  amount_due: number;
  currency_code: string;
  state: string;
  submitted: string;
  files: string[];
};
const labels: Record<string, string> = {
  pending: "Bekliyor",
  reported: "Bildirildi",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};

export default function Payments() {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    setRows(null);
    void supabase
      .rpc("halapp_review_orders", { page_index: page })
      .then(({ data, error }) => {
        if (!active) return;
        if (error)
          setError("Ödemeler alınamadı. Yönetici oturumunu kontrol edin.");
        setRows(error ? [] : (data ?? []));
      });
    return () => {
      active = false;
    };
  }, [page, revision]);
const [saving,lock]=useState(false)
 async function confirmWire(row:Order){
 if(saving)return
 const bank_ref=window.prompt("Lister Makina resmî hesabına gelen EFT/havale için bankanın benzersiz işlem referansını gir. Dekont tek başına yeterli değildir.")
 if(!bank_ref)return
 const amount=window.prompt("Hesaba geçen tutar (TL)")
 if(!amount)return
 const paid=Number(amount.trim().replace(',','.'))
 if(!Number.isFinite(paid)||paid!==Number(row.amount_due)){setError('Tutar uyuşmuyor.');return}
 if(!window.confirm(row.code+' · '+paid+' TL tahsilatını banka hareketlerinde doğruladım. 30 günlük Piyasa Zekâsı erişimini onayla.'))return
 lock(true)
 try{const {error}=await supabase.rpc("halapp_confirm_wire",{order_key:row.order_id,paid,bank_ref})
 if(error)throw error
 reload(v=>v+1)
 }catch{setError('Onaylanamadı. Sipariş türünü, banka referansını, tutarı ve yetkini kontrol et.')}finally{lock(false)}
 }
  async function download(path: string) {
    setError("");
    try {
      const { data, error } = await supabase.storage
        .from("payment_receipts")
        .download(path);
      if (error || !data) throw error;
      const url = URL.createObjectURL(data);
      const el = document.createElement("a");
      el.href = url;
      el.download =
        "dekont." +
        ({
          "image/jpeg": "jpg",
          "image/png": "png",
          "application/pdf": "pdf",
          "image/webp": "webp",
        }[data.type] ?? "bin");
      el.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Dekont indirilemedi. Oturumu ve dosya erişimini kontrol edin.");
    }
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Ödemeler ve dekontlar</h1>
        <button className="p-3 underline" onClick={() => reload((v) => v + 1)}>
          Yenile
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {!rows ? (
        <p>Yükleniyor…</p>
      ) : !rows.length && !error ? (
        <p>Ödeme bulunamadı.</p>
      ) : null}
      {rows?.slice(0, 20).map((row) => (
        <article
          key={row.order_id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-400/30 p-5"
        >
          <div>
            <h2 className="font-bold">
              {row.title} · {row.code}
            </h2>
            <p className="text-sm">
              {new Date(row.submitted).toLocaleString("tr-TR", {
                timeZone: "Europe/Istanbul",
              })}{" "}
              · {labels[row.state] ?? row.state}
            </p>
          </div>
          <strong>
            {Number(row.amount_due).toLocaleString("tr-TR")} {row.currency_code}
          </strong>
          {row.files.length ? (
            row.files.map((path, i) => (
              <button
                className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white"
                key={path}
                onClick={() => download(path)}
              >
                Dekont indir {row.files.length > 1 ? i + 1 : ""}
              </button>
            ))
          ) : (
            <span className="text-sm">Dekont yok</span>
          )}
        {["pending","reported"].includes(row.state)&&/market intelligence|piyasa zek/i.test(row.title)&&<button disabled={saving} onClick={()=>confirmWire(row)} className="rounded-xl border px-4 py-3 font-semibold">Havaleyi doğrula</button>}</article>
      ))}
      <div className="flex justify-between">
        <button
          className="p-3 disabled:opacity-40"
          disabled={!page || !rows}
          onClick={() => setPage(page - 1)}
        >
          ← Önceki
        </button>
        <button
          className="p-3 disabled:opacity-40"
          disabled={!rows || rows.length <= 20}
          onClick={() => setPage(page + 1)}
        >
          Sonraki →
        </button>
      </div>
    </main>
  );
}
