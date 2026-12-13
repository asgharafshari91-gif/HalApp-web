import { Operations } from "../signals/Pulse";
// app/admin/page.tsx
import Link from "next/link";
import { redirect } from "next/navigation";

import {
  requireAdminOrRedirect,
  adminServerClient,
  supabaseServer,
} from "@/lib/admin";

import DashboardClient from "./ui/dashboard-client";

import AdminCharts from "./ui/admin-charts";
import AdminLiveActivity from "./ui/admin-live-activity";
import AdminSystemHealth from "./ui/admin-system-health";
import AdminRevenueCenter from "./ui/admin-revenue-center";

export const dynamic = "force-dynamic";

type KPI = {
  label: string;
  value: number;
  hint?: string;
  href?: string;
  tone?: "emerald" | "amber" | "rose" | "sky" | "indigo";
};

function toNum(x: any) {
  const n = Number(x ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function startOfTodayIso() {
  return startOfDaysAgoIso(0);
}
function startOfDaysAgoIso(days: number) {
  const date = new Date(Date.now() + 10800000 - days * 86400000)
    .toISOString()
    .slice(0, 10);
  return new Date(date + "T00:00:00+03:00").toISOString();
}
function dayKey(dt: string | null | undefined) {
  return dt
    ? new Date(Date.parse(dt) + 10800000).toISOString().slice(0, 10)
    : "";
}
function lastNDays(n: number) {
  return Array.from({ length: n }, (_, i) =>
    dayKey(startOfDaysAgoIso(n - 1 - i)),
  );
}
export default async function AdminDashboardPage() {
  const gate = await requireAdminOrRedirect("/admin");

  if (!gate.ok) {
    redirect(gate.redirectTo);
  }

  const sb = await adminServerClient();
  const { data: pulse } = await (
    await supabaseServer()
  ).rpc("halapp_pulse", { mode_key: "ops" });

  const { data: summary } = await (
    await supabaseServer()
  ).rpc("halapp_control");
  const { data: desk } = await (
    await supabaseServer()
  ).rpc("halapp_desk_admin");
  const names: Record<string, string> = {
    summary: "Özet",
    price: "Fiyatlar",
    city: "Şehir akışı",
    trade: "Ticaret",
    world: "Dünya",
    watch: "Takip",
    pdf: "PDF",
  };
  const nowIso = new Date().toISOString();
  const todayIso = startOfTodayIso();
  const since30Iso = startOfDaysAgoIso(29);

  const [
    usersCountRes,
    premiumCountRes,
    bannedCountRes,
    supportOpenRes,
    kycPendingRes,
    todayUsersRes,
    recentUsersRes,
    recentSupportRes,
    recentKycRes,
    chartUsersRes,
    chartPremiumRes,
  ] = await Promise.all([
    sb.from("profiles").select("id", { count: "exact", head: true }),

    sb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_premium", true),

    sb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gt("banned_until", nowIso),

    sb
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),

    sb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("kyc_status", "pending"),

    sb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayIso),

    sb
      .from("profiles")
      .select(
        [
          "id",
          "full_name",
          "company_name",
          "email",
          "phone",
          "avatar_url",
          "is_admin",
          "is_premium",
          "banned_until",
          "created_at",
        ].join(","),
      )
      .order("created_at", { ascending: false })
      .limit(8),

    sb
      .from("support_tickets")
      .select(
        [
          "id",
          "user_id",
          "status",
          "subject",
          "message",
          "body",
          "created_at",
        ].join(","),
      )
      .order("created_at", { ascending: false })
      .limit(8),

    sb
      .from("profiles")
      .select(
        [
          "id",
          "full_name",
          "company_name",
          "phone",
          "email",
          "avatar_url",
          "account_type",
          "user_role",
          "role",
          "kyc_status",
          "verified",
          "kyc_submitted_at",
          "created_at",
        ].join(","),
      )
      .eq("kyc_status", "pending")
      .order("kyc_submitted_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(8),

    sb
      .from("profiles")
      .select("id,created_at")
      .gte("created_at", since30Iso)
      .order("created_at", { ascending: true })
      .limit(5000),

    sb
      .from("profiles")
      .select("id,created_at,premium_until,is_premium")
      .gte("created_at", since30Iso)
      .eq("is_premium", true)
      .order("created_at", { ascending: true })
      .limit(5000),
  ]);

  const totalUsers = summary?.users ?? toNum(usersCountRes.count);
  const premiumUsers = toNum(premiumCountRes.count);
  const bannedUsers = toNum(bannedCountRes.count);
  const supportOpen = toNum(supportOpenRes.count);
  const kycPending = toNum(kycPendingRes.count);
  const todayUsers = toNum(todayUsersRes.count);

  const recentKyc = (recentKycRes.data ?? []).map((row: any) => ({
    id: row.id,
    user_id: row.id,
    status: row.kyc_status ?? "pending",
    kyc_status: row.kyc_status ?? "pending",
    account_type: row.account_type ?? "individual",
    submitted_at: row.kyc_submitted_at ?? row.created_at ?? null,
    created_at: row.created_at ?? null,
    verified: row.verified ?? false,
    profiles: {
      id: row.id,
      full_name: row.full_name,
      company_name: row.company_name,
      phone: row.phone,
      email: row.email,
      avatar_url: row.avatar_url,
      role: row.user_role ?? row.role,
      kyc_status: row.kyc_status,
      verified: row.verified,
    },
  }));

  const days = lastNDays(30);
  const registrationsByDay: Record<string, number> = {};
  const premiumByDay: Record<string, number> = {};

  for (const d of days) {
    registrationsByDay[d] = 0;
    premiumByDay[d] = 0;
  }

  for (const row of chartUsersRes.data ?? []) {
    const d = dayKey((row as any).created_at);
    if (d && d in registrationsByDay) registrationsByDay[d] += 1;
  }

  for (const row of chartPremiumRes.data ?? []) {
    const d = dayKey((row as any).created_at);
    if (d && d in premiumByDay) premiumByDay[d] += 1;
  }

  const chartSeries = days.map((d) => {
    const registrations = registrationsByDay[d] ?? 0;
    const premiumRegistrations = premiumByDay[d] ?? 0;

    return {
      day: d,
      registrations,
      premium_registrations: premiumRegistrations,
      premium_rate:
        registrations > 0
          ? Math.round((premiumRegistrations / registrations) * 10000) / 100
          : 0,
    };
  });

  const kpis: KPI[] = [
    {
      label: "Toplam Kullanıcı",
      value: totalUsers,
      hint: "Kayıtlı hesaplar",
      href: "/admin/users",
      tone: "sky",
    },
    {
      label: "Premium",
      value: premiumUsers,
      hint: "Aktif premium hesaplar",
      href: "/admin/users",
      tone: "emerald",
    },
    {
      label: "Bugün Kayıt",
      value: todayUsers,
      hint: "Bugünkü yeni kullanıcılar",
      href: "/admin/users",
      tone: "indigo",
    },
    {
      label: "Açık Destek",
      value: supportOpen,
      hint: "Yanıt bekleyen talepler",
      href: "/admin/support?status=open",
      tone: "amber",
    },
    {
      label: "Bekleyen KYC",
      value: kycPending,
      hint: "Kimlik doğrulama",
      href: "/admin/kyc?status=pending",
      tone: "rose",
    },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-[#092c24] to-[#075942] p-5 text-white sm:p-7">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-emerald-200">
              HALAPP / OPERASYON
            </p>
            <h1 className="mt-2 text-3xl font-bold">Kontrol merkezi</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/signals">Piyasa Zekası ↗</Link>
            <a href="/admin" className="rounded-xl bg-white/15 px-4 py-3">
              Yenile
            </a>
          </div>
        </div>
        <p className="my-4 text-sm text-emerald-100">
          İşlem bekleyenler ·{" "}
          {new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}{" "}
          TSİ
        </p>
        {!summary ? (
          <p role="alert">
            İşlem sayıları alınamadı. Yetkini ve bağlantını kontrol et.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              [
                "Ödeme bildirimi",
                summary.pending + summary.reported,
                "/admin/payments",
              ],
              ["Kimlik doğrulama", summary.kyc, "/admin/kyc?status=pending"],
              ["Açık destek", summary.tickets, "/admin/support"],
            ].map(([label, n, url]) => (
              <Link
                href={url}
                key={url}
                className="rounded-2xl bg-white/10 p-4 hover:bg-white/20"
              >
                <span className="float-right text-xl">↗</span>
                <p className="text-sm">{label}</p>
                <strong className="text-3xl">{n}</strong>
              </Link>
            ))}
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-5 text-sm">
          {summary && <span>{summary.listings} aktif ilan</span>}
          <span>{bannedUsers} süreli engel</span>
          <Link href="/admin/audit">İşlem geçmişi →</Link>
          <Link href="/admin/consents">İzin kayıtları →</Link>
        </div>
      </section>

      <details className="my-5 rounded-2xl border p-5">
        <summary className="cursor-pointer font-semibold">
          Piyasa zekâsı · Üyeler ve gelir
        </summary>
        <a className="underline" href="/signals#reports">
          Depo ve piyasa kaydı ekle
        </a>
        {desk ? (
          <>
            <div className="my-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {Object.entries({
                Ücretli: desk.paid,
                Deneme: desk.trial,
                Premium: desk.premium,
                "7 günde bitecek": desk.ending,
                "Bu ay · TL": desk.month,
                "Bu yıl · TL": desk.year,
                "Takip kullanan": desk.watchers,
                "PDF · 30 gün": desk.pdf,
              }).map(([k, v]) => (
                <div className="rounded-xl border p-3" key={k}>
                  {k}
                  <strong className="block text-lg">
                    {Number(v).toLocaleString("tr-TR")}
                  </strong>
                </div>
              ))}
            </div>
            <p className="text-sm">
              Yalnızca onaylanmış Piyasa Zekâsı ödemeleri. Takvim ayı ve yılı,
              İstanbul saati.
            </p>
            <div className="my-4 grid gap-3 md:grid-cols-2">
              <div>
                <b>Kullanım · 30 gün</b>
                {desk.features?.map(
                  (f: { feature: string; n: number; people: number }) => (
                    <p key={f.feature}>
                      {names[f.feature]} · {f.n} işlem · {f.people} üye
                    </p>
                  ),
                ) ?? <p>Kayıt yok</p>}
              </div>
              <div>
                <b>En çok incelenenler · 30 gün</b>
                {desk.top?.map((t: { prod: string; n: number }) => (
                  <p key={t.prod}>
                    {t.prod} · {t.n}
                  </p>
                )) ?? <p>Kayıt yok</p>}
              </div>
            </div>
            <b>Ücretli ve deneme üyelikleri · bitişe göre ilk 100</b>
            <div className="max-h-72 overflow-auto">
              {desk.members?.map(
                (
                  m: { label: string; tier: string; ends: string },
                  i: number,
                ) => (
                  <p key={i} className="border-b py-2">
                    {m.label} · {m.tier === "paid" ? "Ücretli" : "Deneme"} ·{" "}
                    {m.ends
                      ? new Date(m.ends).toLocaleDateString("tr-TR", {
                          timeZone: "Europe/Istanbul",
                        })
                      : "Süresiz"}
                  </p>
                ),
              ) ?? "Kayıt yok"}
            </div>
          </>
        ) : (
          <p>Analiz yüklenemedi.</p>
        )}
      </details>
      <a
        className="my-4 inline-block rounded-xl bg-emerald-800 p-3 text-white"
        href="/ticaret?tab=control"
      >
        Ticaret, depo ve itiraz yönetimi
      </a>
      <DashboardClient
        kpis={kpis}
        recentUsers={(recentUsersRes.data ?? []) as any}
        recentSupport={(recentSupportRes.data ?? []) as any}
        recentKyc={recentKyc as any}
      />

      <AdminCharts
        initial={{
          totalUsers,
          premiumUsers,
          series: chartSeries,
        }}
      />

      {pulse && <Operations d={pulse} />}
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <AdminLiveActivity />

        <div className="space-y-5">
          <AdminSystemHealth />
          <AdminRevenueCenter />
        </div>
      </div>
    </div>
  );
}
