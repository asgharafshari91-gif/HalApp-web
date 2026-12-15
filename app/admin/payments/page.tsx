"use client";

import { reconcile } from "./match";
import { useEffect, useRef, useState } from "react";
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
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [checked, check] = useState("");
  const seq = useRef(0);
  async function compare(file: File) {
    const id = ++seq.current;
    setPairs({});
    check("Kontrol ediliyor…");
    try {
      if (file.size > 4000000 || !rows) throw Error();
      const bytes = await file.arrayBuffer();
      if (seq.current !== id) return;
      let content = "";
      try {
        content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        content = new TextDecoder("windows-1254").decode(bytes);
      }
      const hits = reconcile(content, rows.slice(0, 20));
      setPairs(hits);
      check(
        Object.keys(hits).length +
          " olası eşleşme. Onay öncesi banka hareketini doğrulayın.",
      );
    } catch {
      check(
        "Dosya okunamadı. Tek TRY ekstresi veya belirtilen CSV düzenini kullanın.",
      );
    }
  }
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === "SIGNED_OUT" || e === "SIGNED_IN") {
        setRows(null);
        setPairs({});
        check("");
        seq.current++;
        reload((n) => n + 1);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    seq.current++;
    setPairs({});
    check("");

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
  const [saving, lock] = useState(false);
  async function confirmWire(row: Order) {
    if (saving) return;
    const bank_ref = window.prompt(
      "Lister Makina resmî hesabına gelen EFT/havale için bankanın benzersiz işlem referansını gir. Dekont tek başına yeterli değildir.",
      pairs[row.order_id] || "",
    );
    if (!bank_ref) return;
    const amount = window.prompt("Hesaba geçen tutar (TL)");
    if (!amount) return;
    const paid = Number(amount.trim().replace(",", "."));
    if (!Number.isFinite(paid) || paid !== Number(row.amount_due)) {
      setError("Tutar uyuşmuyor.");
      return;
    }
    if (
      !window.confirm(
        row.code +
          " · " +
          paid +
          " TL tahsilatını banka hareketlerinde doğruladım. " + row.title + " paketini onayla.",
      )
    )
      return;
    lock(true);
    try {
      const { error } = await supabase.rpc("halapp_confirm_wire", {
        order_key: row.order_id,
        paid,
        bank_ref,
      });
      if (error) throw error;
      reload((v) => v + 1);
    } catch {
      setError(
        "Onaylanamadı. Sipariş türünü, banka referansını, tutarı ve yetkini kontrol et.",
      );
    } finally {
      lock(false);
    }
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
      {rows?.length ? (
        <details className="rounded-2xl border p-4">
          <summary className="cursor-pointer font-bold">
            Ziraat Bankası · Ekstreyle karşılaştır
          </summary>
          <p className="my-3 text-sm">
            Yalnızca Lister Makina hesabının TRY ekstresini seçin. Dosya bu
            tarayıcıda işlenir. Yalnızca bu sayfadaki bekleyen siparişlerin tam
            kodu ve tutarı karşılaştırılır. Otomatik onay verilmez.
          </p>
          <p className="my-3 text-sm">
            Tek ekstreli MT940 veya noktalı virgülle ayrılmış Türkçe CSV.
            Başlıklar Alacak;Açıklama;Referans;Para Birimi şeklinde olmalı.
            Tutar örneği 7.899,00.
          </p>
          <input
            aria-label="Ziraat ekstresi"
            type="file"
            accept=".csv,.txt,.sta,.mt940,.940"
            className="max-w-full"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void compare(file);
            }}
          />
          <p role="status">{checked}</p>
          {checked && (
            <button
              className="underline"
              onClick={() => {
                seq.current++;
                setPairs({});
                check("");
              }}
            >
              Sonuçları temizle
            </button>
          )}
        </details>
      ) : null}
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
            {pairs[row.order_id] && (
              <b className="text-emerald-600">
                Kod ve tutar eşleşti · Referans sonu{" "}
                {pairs[row.order_id].slice(-4)}
              </b>
            )}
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
          {["pending", "reported"].includes(row.state) &&
            (row.state === "reported" || /market intelligence|piyasa zek/i.test(row.title)) && (
              <button
                disabled={saving}
                onClick={() => confirmWire(row)}
                className="rounded-xl border px-4 py-3 font-semibold"
              >
                Havaleyi doğrula
              </button>
            )}
        </article>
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
