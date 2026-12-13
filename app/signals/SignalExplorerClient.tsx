"use client";;
import {HaWord} from "@/components/HaLocale";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import Studio from "./Studio";
import ProDesk from "./ProDesk";
import type { Plus as Brief } from "../api/trader/analysis";
import { Rank, change, stamp, insight, number } from "./brief";
import { Download, RefreshCw, ChartNoAxesCombined } from "lucide-react";
import "./desk.css";
import dynamic from "next/dynamic";
const CityMap = dynamic(() => import("./CityMap"), { ssr: false });
const MONTHLY_PRICE = 7899;
type PaymentOrder = {
  id: string;
  order_code: string | null;
  product_code: string | null;
  product_type: string | null;
  status: string | null;
  amount: number | null;
  currency: string | null;
  created_at: string | null;
  reported_at: string | null;
};

type BankAccount = {
  id: string;
  bank_name: string | null;
  account_holder: string | null;
  iban: string | null;
  branch_name?: string | null;
  account_no?: string | null;
  note?: string | null;
  is_active?: boolean | null;
};

function fmt(n: number) {
  return Number(n || 0).toLocaleString("tr-TR");
}

function LoginGate() {
  return (
    <main className="min-h-screen bg-[#f6f8fb] p-4 text-zinc-950 dark:bg-[#050816] dark:text-white sm:p-6">
      <div className="mx-auto flex min-h-[80vh] max-w-4xl items-center justify-center">
        <div className="w-full rounded-[40px] border border-zinc-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#0b1021]">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[28px] bg-emerald-500 text-4xl text-white">
            🌿
          </div>
          <h1 className="mt-6 text-4xl font-black tracking-tight">
            <HaWord label={"HalApp Piyasa Zekası"}/>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-zinc-500 dark:text-white/50">
            Ürünlere hangi şehirlerden ilgi geldiğini gör, ilan fiyatlarını
            karşılaştır ve HalApp raporunu PDF olarak indir. Üyeliğini kontrol
            etmek için giriş yap.
          </p>
          <a
            href="/auth?next=/signals"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-500 px-8 text-sm font-black text-white hover:bg-emerald-600"
          >
            <HaWord label={"Giriş Yap →"}/>
          </a>
        </div>
      </div>
    </main>
  );
}

function KycGate() {
  return (
    <main className="min-h-screen bg-[#f6f8fb] p-4 text-zinc-950 dark:bg-[#050816] dark:text-white sm:p-6">
      <div className="mx-auto flex min-h-[80vh] max-w-4xl items-center justify-center">
        <div className="w-full rounded-[40px] border border-zinc-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#0b1021]">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[28px] bg-yellow-500 text-4xl text-white">
            🛡️
          </div>
          <h1 className="mt-6 text-4xl font-black tracking-tight">
            <HaWord label={"KYC Onayı Gerekli"}/>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-zinc-500 dark:text-white/50">
            Market Intelligence verilerini görebilmek için hesabınızı
            doğrulamanız gerekir. KYC onaylandıktan sonra 7 günlük ücretsiz
            deneme süreniz aktif olur.
          </p>
          <a
            href="/profile?kyc=required&next=/signals"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-500 px-8 text-sm font-black text-white hover:bg-emerald-600"
          >
            <HaWord label={"KYC Başvurusu Yap →"}/>
          </a>
        </div>
      </div>
    </main>
  );
}
function PaywallGate({
  user,
  bankAccounts,
  pendingPayment,
  onPaymentNotify,
  paymentLoading,
  paymentMessage,
}: {
  user: User;
  bankAccounts: BankAccount[];
  pendingPayment: PaymentOrder | null;
  onPaymentNotify: () => void;
  paymentLoading: boolean;
  paymentMessage: string;
}) {
  const paymentCode = `MARKET-${user.id.slice(0, 8)}`;

  return (
    <main className="min-h-screen bg-[#f6f8fb] p-4 text-zinc-950 dark:bg-[#050816] dark:text-white sm:p-6">
      <div className="mx-auto flex min-h-[80vh] max-w-6xl items-center justify-center">
        <div className="w-full overflow-hidden rounded-[42px] border border-zinc-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0b1021]">
          <div className="border-b border-zinc-200 p-8 dark:border-white/10">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <div className="text-xs font-black uppercase tracking-[0.22em] text-orange-600 dark:text-orange-300">
                  <HaWord label={"Ücretsiz Deneme Sona Erdi"}/>
                </div>

                <h1 className="mt-3 text-4xl font-black tracking-tight">
                  <HaWord label={"Market Intelligence Aylık Üyelik"}/>
                </h1>

                <p className="mt-3 max-w-3xl text-sm font-semibold leading-relaxed text-zinc-500 dark:text-white/50">
                  7 günlük ücretsiz deneme süreniz bitti. Şehir bazında ilgi,
                  ürün trendleri, güncel ilan fiyatları ve PDF raporlarına
                  erişmeye devam etmek için aylık üyelik gerekir.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-4">
                <div className="text-xs font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  <HaWord label={"Aylık Paket"}/>
                </div>

                <div className="mt-1 text-3xl font-black text-zinc-950 dark:text-white">
                  ₺{fmt(MONTHLY_PRICE)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-8 xl:grid-cols-[1fr_440px]">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["🚚", "Ticaret Rotaları", "İlan ve ziyaretçi şehirleri"],
                ["🚨", "İlgi değişimi", "Önceki dönemle karşılaştırma"],
                ["📊", "PDF Rapor", "HalApp logolu indirilebilir raporlar"],
                [
                  "🧠",
                  "Güncel fiyatlar",
                  "Birim bazında fiyat aralığı ve medyan",
                ],
              ].map(([icon, title, desc]) => (
                <div
                  key={title}
                  className="rounded-[28px] border border-zinc-200 bg-zinc-50 p-5 dark:border-white/10 dark:bg-white/[0.035]"
                >
                  <div className="text-4xl">{icon}</div>

                  <div className="mt-4 text-lg font-black text-zinc-950 dark:text-white">
                    {title}
                  </div>

                  <p className="mt-2 text-sm font-semibold leading-relaxed text-zinc-500 dark:text-white/50">
                    {desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-[32px] border border-emerald-500/20 bg-emerald-500/10 p-6">
              <div className="text-xs font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                <HaWord label={"Ödeme Sayfası"}/>
              </div>

              <div className="mt-3 text-5xl font-black text-zinc-950 dark:text-white">
                ₺{fmt(MONTHLY_PRICE)}
              </div>

              <div className="mt-2 text-sm font-semibold text-zinc-500 dark:text-white/55">
                <HaWord label={"Aylık Market Intelligence üyeliği"}/>
              </div>

              <div className="mt-5 rounded-2xl bg-white/70 p-4 dark:bg-white/[0.06]">
                <div className="text-xs font-black uppercase tracking-wide text-zinc-400 dark:text-white/35">
                  <HaWord label={"Havale / EFT Açıklaması"}/>
                </div>

                <div className="mt-2 rounded-xl bg-zinc-950 px-4 py-3 font-mono text-sm font-black text-white dark:bg-white dark:text-zinc-950">
                  {paymentCode}
                </div>

                <div className="mt-2 text-xs font-semibold leading-relaxed text-zinc-500 dark:text-white/45">
                  Dekont açıklamasına bu kodu yaz. Admin bu kodla ödemeyi
                  eşleştirir.
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {bankAccounts.length ? (
                  bankAccounts.map((bank) => (
                    <div
                      key={bank.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.06]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-zinc-950 dark:text-white">
                            {bank.bank_name || "Banka"}
                          </div>

                          <div className="mt-1 text-xs font-semibold leading-relaxed text-zinc-500 dark:text-white/45">
                            {bank.account_holder || "Hesap Sahibi"}
                          </div>
                        </div>

                        <div className="shrink-0 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
                          TRY
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl bg-zinc-50 p-3 font-mono text-xs font-black text-zinc-700 dark:bg-black/20 dark:text-white">
                        {bank.iban || "IBAN bilgisi yok"}
                      </div>

                      {bank.branch_name || bank.account_no || bank.note ? (
                        <div className="mt-3 grid gap-2 text-xs font-semibold text-zinc-500 dark:text-white/45">
                          {bank.branch_name ? (
                            <div><HaWord label={"Şube:"}/> {bank.branch_name}</div>
                          ) : null}

                          {bank.account_no ? (
                            <div><HaWord label={"Hesap No:"}/> {bank.account_no}</div>
                          ) : null}

                          {bank.note ? <div><HaWord label={"Not:"}/> {bank.note}</div> : null}
                        </div>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-orange-500/20 bg-orange-500/10 p-4 text-sm font-bold text-orange-700 dark:text-orange-300">
                    Aktif banka hesabı bulunamadı. Supabase `bank_accounts`
                    tablosuna aktif IBAN ekle.
                  </div>
                )}
              </div>

              {pendingPayment ? (
                <div className="mt-5 rounded-2xl border border-yellow-500/20 bg-yellow-500/10 p-4">
                  <div className="text-xs font-black uppercase tracking-wide text-yellow-700 dark:text-yellow-300">
                    <HaWord label={"Ödeme Bekleniyor"}/>
                  </div>

                  <div className="mt-2 text-sm font-black text-zinc-950 dark:text-white">
                    <HaWord label={"Bildirim alındı, admin onayı bekleniyor."}/>
                  </div>

                  <div className="mt-2 text-xs font-semibold text-zinc-500 dark:text-white/50">
                    <HaWord label={"Sipariş kodu:"}/> {pendingPayment.order_code || "Beklemede"}
                  </div>

                  <div className="mt-1 text-xs font-semibold text-zinc-500 dark:text-white/50">
                    <HaWord label={"Durum:"}/> {pendingPayment.status || "pending"}
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                disabled={
                  !bankAccounts.length ||
                  paymentLoading ||
                  Boolean(pendingPayment)
                }
                onClick={onPaymentNotify}
                className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-emerald-500 text-sm font-black text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingPayment
                  ? "Ödeme Bildirimi Beklemede"
                  : paymentLoading
                    ? "Bildirim oluşturuluyor..."
                    : "Ödeme Yaptım / Bildir"}
              </button>

              {paymentMessage ? (
                <div className="mt-4 rounded-2xl bg-white/70 p-3 text-xs font-black text-emerald-700 dark:bg-white/[0.06] dark:text-emerald-300">
                  {paymentMessage}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function SignalExplorerClient() {
  const [user, setUser] = useState<User | null | undefined>();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) =>
      setUser(s?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return user === undefined ? (
    <p className="p-10"><HaWord label={"Oturum kontrol ediliyor…"}/></p>
  ) : user ? (
    <Desk key={user.id} user={user} />
  ) : (
    <LoginGate />
  );
}
function Desk({ user }: { user: User }) {
  const [d, setD] = useState<Brief | null>(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState(() =>
      typeof window !== "undefined" && window.location.hash === "#reports"
        ? 8
        : 0,
    ),
    [pdf, setPdf] = useState(false),
    [pdfError, setPdfError] = useState("");
  const initial = { product: "", city: "", source_filter: "", days: 7 };
  const [q, setQ] = useState(() => ({
      ...initial,
      product:
        new URLSearchParams(window.location.search)
          .get("product")
          ?.trim()
          .slice(0, 120) || "",
    })),
    [tick, setTick] = useState(0);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [pendingPayment, setPendingPayment] = useState<PaymentOrder | null>(
    null,
  );

  async function loadBankAccounts() {
    const { data, error } = await supabase
      .from("bank_accounts")
      .select(
        "id, bank_name, account_holder, iban, branch_name, account_no, note, is_active",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.log("bank_accounts error:", error.message);
      return;
    }

    setBankAccounts((data ?? []) as BankAccount[]);
  }

  async function checkAccess(user: User) {
    const { data } = await supabase
      .from("payment_orders")
      .select("id,order_code,status")
      .eq("user_id", user.id)
      .in("status", ["pending", "reported"])
      .or(
        "product_code.eq.market_intelligence,product_code.eq.market_intelligence_monthly,product_type.eq.market_intelligence",
      )
      .order("created_at", { ascending: false })
      .limit(1);
    setPendingPayment((data?.[0] as PaymentOrder) ?? null);
  }
  async function createPaymentNotification() {
    if (!user) return;

    setPaymentLoading(true);
    setPaymentMessage("");

    const activeBank = bankAccounts[0] ?? null;
    const paymentCode = `MARKET-${user.id.slice(0, 8)}`;

    const orderCode =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `MARKET-${crypto.randomUUID().slice(0, 8)}`
        : `MARKET-${Date.now()}`;

    const { error } = await supabase.from("payment_orders").insert({
      user_id: user.id,
      order_code: orderCode,
      product_code: "market_intelligence",
      product_type: "subscription",
      product_title: "HalApp Market Intelligence Aylık Üyelik",
      amount: MONTHLY_PRICE,
      currency: "TRY",
      payment_method: "bank_transfer",
      status: "pending",
      bank_account_id: activeBank?.id ?? null,
      payer_note: paymentCode,
      transfer_reference: paymentCode,
      reported_at: new Date().toISOString(),
      deleted_by_user: false,
      meta: {
        source: "web",
        module: "market_intelligence",
        plan: "monthly",
        price: MONTHLY_PRICE,
      },
    });

    if (error) {
      console.log("PAYMENT ORDER ERROR:", error);
      setPaymentMessage(
        "Bildirim kaydedilemedi. Ödemelerim sayfasını kontrol edin.",
      );
      setPaymentLoading(false);
      return;
    }

    setPaymentMessage(
      "Ödeme bildirimi oluşturuldu. Admin onayından sonra Market Intelligence erişimin açılacak.",
    );

    await checkAccess(user);
    setPaymentLoading(false);
  }
  useEffect(() => {
    let active = true;
    setBusy(true);
    setErr("");
    setPdfError("");
    async function run() {
      try {
        const { data, error } = await supabase.rpc("halapp_pro", q);
        if (!active) return;
        if (error || !data) throw Error();
        if (
          q.product &&
          data.productOptions &&
          !data.productOptions.includes(q.product)
        ) {
          const found = data.productOptions.find(
            (p: string) =>
              p.localeCompare(q.product, "tr", { sensitivity: "base" }) === 0,
          );
          if (found) {
            setQ({ ...q, product: found });
            return;
          }
        }
        setD(data);
        if (data.access === "pay") {
          void checkAccess(user);
          void loadBankAccounts();
        }
      } catch {
        if (active) {
          setD(null);
          setErr(
            "Veriler alınamadı. Bağlantınızı kontrol edip tekrar deneyin.",
          );
        }
      } finally {
        if (active) setBusy(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [q, tick, user.id]);
  useEffect(() => {
    const id = setInterval(() => {
      if (tab < 5 && !document.hidden) setTick((x) => x + 1);
    }, 180000);
    return () => clearInterval(id);
  }, [tab]);
  const item = d?.at ? d.product : null;
  useEffect(() => {
    if (tab < 6 && item !== null)
      void supabase
        .rpc("halapp_usage", {
          feature_name: ["summary", "price", "city", "trade", "world", "watch"][
            tab
          ],
          item,
        })
        .then(() => {});
  }, [tab, item]);
  async function download() {
    if (!d) return;
    setPdf(true);
    setPdfError("");
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/market-report", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + data.session?.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...q, source: d.source, at: d.at }),
      });
      if (!r.ok || !r.headers.get("content-type")?.includes("application/pdf"))
        throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = "HalApp-" + d.at.slice(0, 10) + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch {
      setPdfError("Rapor alınamadı. Verileri yenileyip tekrar deneyin.");
    } finally {
      setPdf(false);
    }
  }
  if (err)
    return (
      <main className="p-10">
        {err}{" "}
        <button className="underline" onClick={() => setTick(tick + 1)}>
          <HaWord label={"Tekrar dene"}/>
        </button>
      </main>
    );
  if (!d) return <p className="p-10"><HaWord label={"Piyasa özeti hazırlanıyor…"}/></p>;
  if (d.access === "kyc") return <KycGate />;
  if (d.access === "pay")
    return (
      <PaywallGate
        {...{
          user,
          bankAccounts,
          pendingPayment,
          onPaymentNotify: createPaymentNotification,
          paymentLoading,
          paymentMessage,
        }}
      />
    );
  if (!d.at)
    return (
      <p className="p-10">
        <HaWord label={"Bu hesapla erişim sağlanamıyor."}/> <a href="/support"><HaWord label={"Destek"}/></a>
      </p>
    );
  const peak = Math.max(1, ...d.series.map((x) => x.n));
  function ranking(
    title: string,
    rows: Rank[] | null,
    key: "city" | "product",
  ) {
    return (
      <section>
        <h2>{title}</h2>
        <small><HaWord label={"Seçerek filtrele · en fazla 20 sonuç"}/></small>
        {!rows?.length ? (
          <p><HaWord label={"Kayıt yok"}/></p>
        ) : (
          rows.map((r) => (
            <button
              key={r.label}
              className="mi-rank"
              onClick={() => setQ({ ...q, [key]: r.label })}
            >
              <span>
                {r.label}
                <i
                  style={{ width: (100 * r.n) / Math.max(1, rows[0].n) + "%" }}
                />
              </span>
              <b>{number(r.n)}</b>
              <small>
                <HaWord label={"Önce"}/> {number(r.prev)} · {change(r.n, r.prev)}
              </small>
            </button>
          ))
        )}
      </section>
    );
  }
  return (
    <main className="mi" aria-busy={busy}>
      <header>
        <div>
          <div className="mi-mark">
            <ChartNoAxesCombined size={18} /> HALAPP &nbsp; / &nbsp; MARKET
            INTELLIGENCE
          </div>
          <h1><HaWord label={"Piyasa Zekası"}/></h1>
          <p>
            {stamp(d.at)} <HaWord label={"TSİ ·"}/>{" "}
            {d.access === "trial" ? "Deneme erişimi" : "Üye raporu"}
          </p>
        </div>
        <div className="mi-actions">
          <button
            aria-label="Verileri yenile"
            disabled={busy}
            onClick={() => setTick(tick + 1)}
          >
            <RefreshCw size={18} />
          </button>
          <button onClick={download} disabled={busy || pdf}>
            <Download size={17} />
            {pdf ? "Hazırlanıyor…" : "PDF indir"}
          </button>
        </div>
      </header>
      {pdfError && <p role="alert">{pdfError}</p>}
      <div className="mi-filter">
        <div>
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={n === q.days}
              onClick={() => setQ({ ...q, days: n })}
            >
              {n === 1 ? "24 saat" : n + " gün"}
            </button>
          ))}
        </div>
        <select
          aria-label="Ürün"
          value={q.product}
          onChange={(e) => setQ({ ...q, product: e.target.value })}
        >
          <option value="">Tüm ürünler</option>
          {[...new Set([q.product, ...(d.productOptions || [])])]
            .filter(Boolean)
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        <select
          aria-label="Ziyaretçi şehri"
          value={q.city}
          onChange={(e) => setQ({ ...q, city: e.target.value })}
        >
          <option value="">Tüm ziyaretçi şehirleri</option>
          {[...new Set([q.city, ...(d.cityOptions || [])])]
            .filter(Boolean)
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        <select
          aria-label="Konum kaynağı"
          value={q.source_filter}
          onChange={(e) => setQ({ ...q, source_filter: e.target.value })}
        >
          <option value="">Tüm kaynaklar</option>
          <option value="gps">GPS</option>
          <option value="ip">IP · yaklaşık</option>
        </select>
        <button onClick={() => setQ(initial)}><HaWord label={"Sıfırla"}/></button>
      </div>
      {busy &&
      (d.product !== q.product ||
        d.city !== q.city ||
        d.days !== q.days ||
        d.source !== q.source_filter) ? (
        <p role="status"><HaWord label={"Veriler güncelleniyor…"}/></p>
      ) : (
        <>
          <div className="mi-tabs">
            {[
              "Genel bakış",
              "İlan fiyatları",
              "Şehir akışı",
              "Ticaret",
              "Dünya",
              "Takip",
              "Analist",
              "Depo",
              "Raporlar",
            ].map((name, i) => (
              <button
                key={name}
                aria-pressed={i === tab}
                onClick={() => setTab(i)}
              >
                <HaWord label={String(name)} />
              </button>
            ))}
          </div>
          {tab >= 6 ? (
            <Studio
              key={[tab, d.product, d.city, d.source, d.days].join("|")}
              tab={tab}
              d={d}
            />
          ) : tab >= 3 ? (
            <ProDesk
              key={[tab, d.product, d.city, d.source, d.days].join("|")}
              d={d}
              tab={tab}
              select={(product) => setQ({ ...q, product })}
              reload={() => setTick(tick + 1)}
            />
          ) : tab === 0 ? (
            <>
              <section className="mi-lead">
                <h2>{insight(d)}</h2>
                <p>
                  Bu sayılar ilan görüntülemelerini gösterir. Aynı kişi birden
                  çok kez bakabilir. Satış veya kesin sipariş bilgisi içermez.
                </p>
              </section>
              <div className="mi-stats">
                {[
                  ["Görüntüleme", number(d.total)],
                  ["Önceki dönem", number(d.previous)],
                  ["İlgi değişimi", change(d.total, d.previous)],
                  ["Farklı üye", number(d.accounts)],
                ].map(([a, b]) => (
                  <section key={a}>
                    <small>{a}</small>
                    <strong>{b}</strong>
                  </section>
                ))}
              </div>
              <section>
                <h2>{q.days === 1 ? "Saatlik ilgi" : "Günlük ilgi"}</h2>
                <small>
                  {d.gps} <HaWord label={"GPS kaydı ·"}/>{" "}
                  {d.last
                    ? "Son görüntüleme " + stamp(d.last)
                    : "Bu dönemde kayıt yok"}
                </small>
                <div className="mi-graph">
                  {d.series.map((r, i) => (
                    <div
                      key={i}
                      tabIndex={0}
                      aria-label={stamp(r.a) + " " + r.n + " görüntüleme"}
                      style={{ height: Math.max(2, (r.n / peak) * 100) + "%" }}
                    >
                      <b>{r.n || ""}</b>
                      <span>
                        {stamp(r.a)} · {r.n}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mi-range">
                  <small>{stamp(d.series[0].a)}</small>
                  <small>{stamp(d.at)} <HaWord label={"TSİ"}/></small>
                </div>
              </section>
              <div className="mi-pair">
                {ranking("Ürünlere ilgi", d.products, "product")}
                {ranking("Ziyaretçi şehirleri", d.cities, "city")}
              </div>
            </>
          ) : tab === 1 ? (
            <section>
              <h2><HaWord label={"Aktif satış ilanları · TL"}/></h2>
              <p>
                Yalnızca ürün filtresi geçerli. Tüm şehirlerdeki güncel ilan
                fiyatlarıdır. Medyan, sıralı fiyatların ortasındaki değerdir. En
                fazla 30 grup gösterilir.
              </p>
              {!d.prices?.length ? (
                <p><HaWord label={"Bu ürün için fiyatı ve birimi belirtilmiş aktif ilan yok."}/></p>
              ) : (
                d.prices.map((p) => (
                  <div className="mi-price" key={p.prod + p.unit}>
                    <b>
                      <a
                        className="underline underline-offset-4"
                        href={"/pazar?q=" + encodeURIComponent(p.prod)}
                      >
                        {p.prod} ↗
                      </a>{" "}
                      / {p.unit}
                      <small>
                        {p.n} <HaWord label={"ilan"}/> {p.n < 3 ? "· Az veri" : ""}
                      </small>
                    </b>
                    <span>
                      <small><HaWord label={"En düşük"}/></small>
                      {number(p.lo)}
                    </span>
                    <b>
                      <small><HaWord label={"Medyan"}/></small>
                      {number(p.med)}
                    </b>
                    <span>
                      <small><HaWord label={"En yüksek"}/></small>
                      {number(p.hi)}
                    </span>
                  </div>
                ))
              )}
            </section>
          ) : (
            <section>
              <h2><HaWord label={"İlan nereden görüntülendi?"}/></h2>
              <CityMap
                rows={d.cities || []}
                choose={(city) => setQ({ ...q, city })}
              />
              <p>
                İlan şehrinden ziyaretçi şehrine göre en yoğun 12 eşleşme. IP
                konumu yaklaşık olabilir.
              </p>
              {!d.routes?.length ? (
                <p><HaWord label={"Şehir bilgisi olan kayıt yok."}/></p>
              ) : (
                d.routes.map((r, i) => (
                  <div className="mi-rank" key={i}>
                    <b>{r.prod}</b>
                    <span>
                      {r.origin} → {r.place}
                    </span>
                    <small>{r.n} <HaWord label={"görüntüleme"}/></small>
                  </div>
                ))
              )}
            </section>
          )}
          <details>
            <summary><HaWord label={"Veriler nasıl hesaplanıyor?"}/></summary>
            <p>
              HalApp, seçili süreyi hemen önceki eşit süreyle karşılaştırır.
              Önceki sayı 5 altındaysa yüzde gösterilmez. Farklı üyeler, giriş
              yapmış tekil izleyicilerdir. Aynı üyenin aynı ilana 30 dakikalık
              zaman diliminde yaptığı ziyaretler bir kez sayılır. Anonim
              ziyaretler, silinmiş ilanlar ve ilan sahibi görüntülemeleri
              hariçtir. Veriler sayfa açıkken üç dakikada bir yenilenir.
            </p>
          </details>
        </>
      )}
    </main>
  );
}
