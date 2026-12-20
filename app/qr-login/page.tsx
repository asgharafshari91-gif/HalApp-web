"use client";

import Image from "next/image";
import QRCode from "qrcode";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";


type QrStatus =
  | "loading"
  | "pending"
  | "sms"
  | "approved"
  | "expired"
  | "cancelled"
  | "error";

function clsx(...a: (string | false | null | undefined)[]) {
  return a.filter(Boolean).join(" ");
}

function safeNext(raw: string | null) {
  const v = (raw ?? "").trim();
  if (!v) return "/";
  if (v.startsWith("http://") || v.startsWith("https://")) return "/";
  if (v.startsWith("//")) return "/";
  if (!v.startsWith("/") || v.includes("\\") || /[\x00-\x1f]/.test(v)) return "/";
  return v;
}

function QrLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => safeNext(searchParams.get("next")), [searchParams]);
  const [qrUrl, setQrUrl] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<QrStatus>("loading");
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [message, setMessage] = useState("QR oturumu hazırlanıyor...");
  const [smsSent, setSmsSent] = useState(false);
  const [smsCode, setSmsCode] = useState("");
  const [smsBusy, setSmsBusy] = useState(false);
  const [smsError, setSmsError] = useState("");
  const tokenRef = useRef("");
  const deadlineRef = useRef(0);
  const totalRef = useRef(120);
  const smsInFlight = useRef(false);
  const finished = useRef(false);

  function smsMessage(error: string) {
    switch (error) {
      case "wrong_sms": return "SMS kodu yanlış veya süresi dolmuş. Tekrar kontrol et.";
      case "sms_rate_limited": return "SMS gönderim sınırına ulaşıldı. Bir süre bekleyip yeni QR oluştur.";
      case "sms_send_failed": return "SMS gönderilemedi. Yeni QR oluştur veya normal giriş yap.";
      case "sms_sending": return "SMS isteği işleniyor. Biraz bekle.";
      case "expired": return "QR süresi doldu veya deneme sınırına ulaşıldı. Yeni QR oluştur.";
      default: return "İşlem tamamlanamadı. Tekrar dene veya normal giriş yap.";
    }
  }

  async function smsAction(action: "send_sms" | "verify_sms") {
    if (smsInFlight.current || !tokenRef.current || Date.now() >= deadlineRef.current) return;
    if (action === "verify_sms" && !/^\d{6}$/.test(smsCode)) return;
    smsInFlight.current = true; setSmsBusy(true); setSmsError("");
    try {
      const res = await fetch("/api/auth/qr-complete", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({token:tokenRef.current,action,...(action==="verify_sms"?{otp:smsCode}:{})}),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        finished.current=true; setStatus("approved"); setMessage("Giriş tamamlandı."); window.location.replace(next); return;
      }
      if (res.ok && data.smsSent) {
        deadlineRef.current = Date.now() + data.expiresIn * 1000;
        totalRef.current = 180; setSecondsLeft(data.expiresIn);
        setSmsSent(true); setSmsCode(""); setStatus("sms"); setMessage("Telefonuna gönderilen 6 haneli SMS kodunu bu ekrana gir."); return;
      }
      setSmsError(smsMessage(data.error));
      if (data.error === "wrong_sms") setSmsCode("");
      if (["expired","sms_send_failed","login_failed"].includes(data.error)) setStatus("expired");
    } catch {
      setSmsError("Bağlantı kurulamadı. Tekrar dene.");
    } finally { smsInFlight.current=false; setSmsBusy(false); }
  }

  useEffect(() => {
    let alive = true, busy = false, smsPhase = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let clock: ReturnType<typeof setInterval> | undefined;
    const abort = new AbortController();
    async function boot() {
      try {
        const res = await fetch("/api/auth/qr-start", { method: "POST", signal: abort.signal });
        const j = await res.json();
        if (!res.ok || !j.token || !j.code) throw new Error("start");
        const qr = await QRCode.toDataURL(`https://halapp.app/qr-login?v=2&token=${j.token}`, { margin: 2, width: 340 });
        if (!alive) return;
        tokenRef.current=j.token; totalRef.current=j.expiresIn;
        deadlineRef.current=Date.now()+j.expiresIn*1000;
        setQrUrl(qr); setCode(j.code); setStatus("pending"); setSecondsLeft(j.expiresIn);
        setMessage("Telefonundaki QR ile Web Girişi bölümünden okut ve bu ekrandaki kodu telefona gir.");
        clock = setInterval(() => {
          const left=Math.max(0,Math.ceil((deadlineRef.current-Date.now())/1000));
          setSecondsLeft(left);
          if (!left && !smsInFlight.current && !finished.current) { clearInterval(clock); clearInterval(timer); setStatus(s=>s==="approved"?s:"expired"); setMessage("QR süresi doldu. Yeni QR oluştur."); }
        }, 500);
        timer = setInterval(async () => {
          if (!alive || finished.current || busy || smsInFlight.current || Date.now() >= deadlineRef.current) return;
          busy = true;
          try {
            const result = await fetch("/api/auth/qr-complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({token:j.token}), signal:abort.signal });
            if (!alive || finished.current || result.status === 202 || smsInFlight.current) return;
            const data = await result.json();
            if (!alive || finished.current || smsInFlight.current) return;
            if (result.ok && data.ok) {
              finished.current=true; clearInterval(timer); clearInterval(clock);
              setStatus("approved"); setMessage("Giriş tamamlandı."); window.location.replace(next);
            } else if (result.ok && data.smsRequired) {
              // QR approval is not a login. Keep polling so a lost SMS-send
              // response can be recovered without sending a second message.
              if (!smsPhase) { smsPhase=true; setStatus("sms"); setMessage("Mobil onay alındı. Güvenli giriş için SMS doğrulaması yap."); }
              if (data.smsSent) {
                deadlineRef.current=Date.now()+data.expiresIn*1000; totalRef.current=180;
                setSmsSent(true); setMessage("Telefonuna gönderilen 6 haneli SMS kodunu bu ekrana gir.");
              }
            } else if (result.status !== 503) {
              clearInterval(timer); clearInterval(clock);
              setStatus("error"); setMessage("Giriş tamamlanamadı. Yeni QR oluştur veya normal giriş yap.");
            }
          } catch { /* transient connection; retry within TTL */ }
          finally { busy = false; }
        }, 1500);
      } catch {
        if (alive) { setStatus("error"); setMessage("QR oluşturulamadı. Lütfen tekrar dene."); }
      }
    }
    boot();
    return () => { alive = false; abort.abort(); clearInterval(timer); clearInterval(clock); };
  }, [next]);
  const progress = Math.max(0, Math.min(100, (secondsLeft / totalRef.current) * 100));

  const statusText =
    status === "loading"
      ? "Hazırlanıyor"
      : status === "pending"
        ? "Bekleniyor"
        : status === "sms"
          ? "SMS doğrulaması"
          : status === "approved"
          ? "Onaylandı"
          : status === "cancelled"
            ? "İptal edildi"
            : status === "expired"
              ? "Süresi doldu"
              : "Hata";

  const statusColor =
    status === "approved"
      ? "text-emerald-700 bg-emerald-500/12 border-emerald-500/25"
      : status === "expired" || status === "cancelled" || status === "error"
        ? "text-red-700 bg-red-500/10 border-red-500/20"
        : "text-emerald-700 bg-emerald-500/10 border-emerald-500/20";

  return (
    <main className="fixed inset-0 z-[9999] overflow-y-auto bg-[#F4F8F5] px-4 py-10 text-slate-950">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-150px] top-[-150px] h-[420px] w-[420px] rounded-full bg-emerald-300/35 blur-3xl" />
        <div className="absolute bottom-[-160px] right-[-160px] h-[420px] w-[420px] rounded-full bg-cyan-200/40 blur-3xl" />
        <div className="absolute left-[20%] top-[12%] h-56 w-56 rounded-full bg-lime-200/30 blur-3xl" />
      </div>

      <section className="relative mx-auto flex min-h-[calc(100vh-80px)] w-full max-w-md items-center justify-center">
        <div className="w-full overflow-hidden rounded-[38px] border border-white/80 bg-white/90 shadow-[0_28px_120px_rgba(15,23,42,.13)] backdrop-blur-2xl">
          <div className="relative p-6 sm:p-7">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_40px_rgba(34,197,94,.16)]">
                  <Image
                    src="/halapp-logo.png"
                    alt="HalApp"
                    width={34}
                    height={34}
                    priority
                  />
                </div>

                <div>
                  <div className="text-sm font-black text-slate-950">
                    HalApp Web
                  </div>
                  <div className="text-xs font-bold text-slate-500">
                    QR güvenli giriş
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => router.push("/auth")}
                className="rounded-full bg-slate-100 px-4 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-200"
              >
                Geri
              </button>
            </div>

            <div className="mb-5">
              <div
                className={clsx(
                  "mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-black",
                  statusColor
                )}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_14px_rgba(34,197,94,.9)]" />
                {statusText}
              </div>

              <h1 className="text-3xl font-black tracking-tight text-slate-950">
                QR ile Giriş
              </h1>

              <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-500">
                Mobil uygulamada hesabın açıksa QR kodu okutarak HalApp Web’e
                hızlı ve güvenli giriş yap.
              </p>
            </div>

            {status !== "sms" && <div className="relative mb-5 rounded-[32px] border border-slate-200 bg-white p-4 shadow-[0_20px_70px_rgba(15,23,42,.09)]">
              <div className="relative flex items-center justify-center rounded-[26px] bg-white p-4 ring-1 ring-slate-100">
                {qrUrl ? (
                  <Image
                    src={qrUrl}
                    alt="HalApp QR Login"
                    width={340}
                    height={340}
                    unoptimized
                    className={clsx(
                      "h-[285px] w-[285px] rounded-2xl object-contain",
                      status !== "pending" && status !== "loading"
                        ? "opacity-45 grayscale"
                        : "opacity-100"
                    )}
                  />
                ) : (
                  <div className="flex h-[285px] w-[285px] items-center justify-center rounded-2xl bg-slate-50 text-sm font-black text-slate-500">
                    QR hazırlanıyor...
                  </div>
                )}
              </div>
            </div>

            }
            {status === "sms" && (
              <div className="mb-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">Mobil onay alındı</div>
                <h2 className="mt-2 text-xl font-black text-slate-950">SMS ile doğrula</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">Kod yalnızca HalApp hesabında doğrulanmış telefon numarana gönderilir. Kodunu kimseyle paylaşma.</p>
                {smsSent ? <form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault(); void smsAction("verify_sms");}}>
                  <label htmlFor="sms-code" className="text-sm font-bold text-slate-800">6 haneli SMS kodu</label>
                  <input id="sms-code" value={smsCode} onChange={e=>setSmsCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} autoComplete="one-time-code" inputMode="numeric" maxLength={6} placeholder="000000" className="h-14 w-full rounded-2xl border border-emerald-200 bg-white px-4 text-center text-2xl font-black tracking-[.35em] text-slate-950 outline-none focus:ring-2 focus:ring-emerald-500" />
                  <button disabled={smsBusy || smsCode.length!==6} className="h-12 w-full rounded-2xl bg-emerald-700 text-sm font-black text-white disabled:opacity-45">{smsBusy?"Doğrulanıyor…":"Doğrula ve giriş yap"}</button>
                </form> : <button type="button" disabled={smsBusy} onClick={()=>void smsAction("send_sms")} className="mt-4 h-12 w-full rounded-2xl bg-emerald-700 text-sm font-black text-white disabled:opacity-45">{smsBusy?"Gönderiliyor…":"SMS kodu gönder"}</button>}
                {smsError && <p role="alert" className="mt-3 rounded-xl bg-white p-3 text-sm font-semibold text-red-700">{smsError}</p>}
              </div>
            )}
            {status !== "sms" && smsError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{smsError}</p>}
            {code && status === "pending" && <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center"><div className="text-xs font-semibold text-emerald-800">Bu kodu telefonuna gir</div><div className="mt-1 text-2xl font-black tracking-[.22em] text-emerald-950">{code}</div></div>}
            <div className="mb-5 rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-700">
                  ✓
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-slate-900">
                    {message}
                  </div>

                  <div className="mt-1 text-xs font-semibold text-slate-500">
                    {status === "sms" ? "SMS kodunu HalApp Web dışında bir yerde kullanma." : "Mobil: Profil → QR ile Web Girişi → Web QR Kodunu Okut."}
                  </div>
                </div>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] font-black text-slate-400">
                <span>Güvenli oturum</span>
                <span>{secondsLeft} sn</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => router.push("/auth")}
                className="h-12 rounded-2xl border border-slate-200 bg-white text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                Başka yöntemle giriş
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-12 rounded-2xl bg-emerald-500 text-sm font-black text-black shadow-[0_18px_50px_rgba(34,197,94,.24)] transition hover:bg-emerald-400"
              >
                Yeni QR Oluştur
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function QrLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#F4F8F5] text-slate-950">
          <div className="text-sm font-black text-slate-600">
            QR hazırlanıyor...
          </div>
        </main>
      }
    >
      <QrLoginContent />
    </Suspense>
  );
}