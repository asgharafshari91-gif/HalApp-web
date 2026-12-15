"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import EditListingModel from "./edit-listing-model";
import {Find,useViews,live,inDate,match,paid} from "@/components/MarketDeck";
import {useHaLabel} from "@/components/HaLocale";
import {StockCard} from "@/components/StockCard"
import {Pencil,Plus,Eye,MessageCircle,Star,Layers,CheckCircle2,PauseCircle,Sparkles} from "lucide-react"
type TabType = "listings" | "create";

export default function MyListingsClient({ initialListings }: { initialListings: any[] }) {
  const router = useRouter();

  const [items, setItems] = useState<any[]>(initialListings);
  const [activeTab, setActiveTab] = useState<TabType>("listings");

  const [profileLoading, setProfileLoading] = useState(true);
  const [kycApproved, setKycApproved] = useState(false);

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive" | "boosted">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const views=useViews(items),tr=useHaLabel();
  const [sort,order]=useState("new");
  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    setProfileLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setKycApproved(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.log("profile error:", error.message);
        setKycApproved(false);
        return;
      }

      const approved =
        data?.kyc_status === "approved" ||
        data?.kyc_status === "approved_verified" ||
        data?.kyc_status === "verified" ||
        data?.is_kyc_verified === true ||
        data?.kyc_approved === true ||
        data?.verified_seller === true;

      setKycApproved(Boolean(approved));
    } finally {
      setProfileLoading(false);
    }
  }

  const groups=[["all","Toplam",items.length],["active","Yayında",items.filter(live).length],["inactive","Kapalı",items.filter(x=>!live(x)).length],["boosted","Öne çıkanlar",items.filter(paid).length]] as const
  const filtered=items.filter(x=>match(x,q)&&(filter==="all"||(filter==="active"?live(x):filter==="inactive"?!live(x):paid(x))))
  if(sort==="end")filtered.sort((a,b)=>(Date.parse(a.expires_at)||Infinity)-(Date.parse(b.expires_at)||Infinity))
  if(sort==="interest")filtered.sort((a,b)=>Number(b.view_count||0)+(views[b.id]||0)-Number(a.view_count||0)-(views[a.id]||0))
  function openEdit(row: any) {
    setEditing(row);
    setEditOpen(true);
  }

  function closeEdit() {
    setEditOpen(false);
    setEditing(null);
  }

  async function savePatch(patch: any) {
    setBusyId(patch.id);
    setToast(null);

    try {
      const { error } = await supabase
        .from("listings")
        .update({
          title: patch.title,
          description: patch.description,
          product_type: patch.product_type,
          product_name: patch.product_name,
          city: patch.city,
          district: patch.district,
          neighborhood: patch.neighborhood,
          market_name: patch.market_name,
          price_per_unit: patch.price_per_unit,
          unit: patch.unit,
          min_quantity: patch.min_quantity,
          quantity: patch.quantity,
          price: patch.price,
          min_price: patch.min_price,
          max_price: patch.max_price,
          post_type: patch.post_type,
          is_active: patch.is_active,
          expires_at: patch.expires_at,
          media_urls: patch.media_urls ?? [],
          media_types: patch.media_types ?? [],
          updated_at: new Date().toISOString(),
        })
        .eq("id", patch.id).select("id").single();

      if (error) throw error;

      setItems((prev) => prev.map((it) => (it.id === patch.id ? { ...it, ...patch } : it)));
      setToast({ type: "ok", msg: "İlan kaydedildi." });
    } catch (e: any) {
      setToast({ type: "err", msg: e?.message ? String(e.message) : "Kaydetme hatası" });
      throw e;
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(id: string, value: boolean) {
    setBusyId(id);
    setToast(null);

    try {
      const { error } = await supabase
        .from("listings")
        .update({ is_active: value, updated_at: new Date().toISOString() })
        .eq("id", id).select("id").single();

      if (error) throw error;

      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, is_active: value } : it)));
      setToast({ type: "ok", msg: value ? "İlan yayına alındı." : "İlan yayından kaldırıldı." });
    } catch (e: any) {
      setToast({ type: "err", msg: e?.message ? String(e.message) : "İşlem hatası" });
    } finally {
      setBusyId(null);
    }
  }

  async function republish(id: string) {
    setBusyId(id);
    setToast(null);

    try {
      const expires = new Date();
      expires.setDate(expires.getDate() + 30);
      const expiresAt = expires.toISOString().slice(0, 10);

      const { error } = await supabase
        .from("listings")
        .update({
          is_active: true,
          deleted_at: null,
          expires_at: expiresAt,
          last_renewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id).select("id").single();

      if (error) throw error;

      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? { ...it, is_active: true, deleted_at: null, expires_at: expiresAt }
            : it
        )
      );

      setToast({ type: "ok", msg: "İlan yeniden paylaşıldı." });
    } catch (e: any) {
      setToast({ type: "err", msg: e?.message ? String(e.message) : "Yeniden paylaş hatası" });
    } finally {
      setBusyId(null);
    }
  }

  async function softDelete(id: string) {
    if (!window.confirm("Bu ilan silinsin mi?")) return;

    setBusyId(id);
    setToast(null);

    try {
      const now = new Date().toISOString();

      const { error } = await supabase
        .from("listings")
        .update({ deleted_at: now, is_active: false, updated_at: now })
        .eq("id", id);

      if (error) throw error;

      setItems((prev) => prev.filter((it) => it.id !== id));
      setToast({ type: "ok", msg: "İlan silindi." });
    } catch (e: any) {
      setToast({ type: "err", msg: e?.message ? String(e.message) : "Silme hatası" });
    } finally {
      setBusyId(null);
    }
  }

  function goPayment(item: any, productCode: "boost_24h" | "boost_3d" | "featured_7d") {
    router.push(`/payment?product_code=${productCode}&listing_id=${item.public_no}&source=my_listings`);
  }

  return (
<div className="md-wrap vault">
<header className="vault-head">
<div><small>HALAPP &nbsp; / &nbsp; {tr("Pazar")}</small><h1>{tr("İlanlarım")}</h1></div>
<button onClick={()=>setActiveTab(activeTab==="create"?"listings":"create")}>{activeTab==="create"?"← "+tr("İlanlarım"):<><Plus size={18}/>{tr("Yeni ilan")}</>}</button>
{activeTab==="listings"&&<div className="vault-reach"><span><Eye size={18}/><strong>{items.reduce((n,x)=>n+Number(x.view_count||0)+(views[x.id]||0),0).toLocaleString("tr-TR")}</strong> {tr("görüntüleme")}</span><span><MessageCircle size={17}/><strong>{items.reduce((n,x)=>n+Number(x.message_count||0),0).toLocaleString("tr-TR")}</strong> {tr("mesajlaşma")}</span></div>}</header>
{activeTab==="listings"&&<><div className="vault-tabs">{groups.map(([key,label,count],i)=>{const Icon=[Layers,CheckCircle2,PauseCircle,Star][i];return <button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}><Icon size={16}/>{tr(label)}<strong>{count}</strong></button>})}</div>
<div className="md-tools"><Find q={q} setQ={setQ}/><select aria-label={tr("Sıralama")} value={sort} onChange={e=>order(e.target.value)}><option value="new">{tr("En yeni")}</option><option value="interest">{tr("En çok görüntülenen")}</option><option value="end">{tr("Bitiş tarihi yakın")}</option></select></div></>}
{toast&&<p role="status" className="my-4">{toast.msg}</p>}
{activeTab === "create" ? (
        <div className="mt-6">
          {profileLoading ? (
            <div className="rounded-[28px] border border-black/10 bg-white p-8 text-center dark:border-white/10 dark:bg-zinc-950">
              <div className="text-4xl">⏳</div>
              <div className="mt-3 text-xl font-black">Kontrol ediliyor...</div>
              <div className="mt-2 text-sm text-zinc-500">KYC durumun kontrol ediliyor.</div>
            </div>
          ) : kycApproved ? (
            <div className="overflow-hidden rounded-[28px] border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-white to-green-500/10 p-8 dark:via-zinc-950">
              <div className="text-xs font-black tracking-[0.25em] text-emerald-600">
                KYC ONAYLI
              </div>

              <h2 className="mt-3 text-4xl font-black text-zinc-900 dark:text-zinc-100">
                Yeni ilan verebilirsin
              </h2>

              <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-zinc-600 dark:text-zinc-400">
                Hesabın doğrulanmış. Ürününü yayınlayabilir, sonra istersen öne çıkarma paketiyle daha fazla alıcıya ulaşabilirsin.
              </p>

              <button
                type="button"
                onClick={() => router.push("/create-listing")}
                className="mt-6 rounded-2xl bg-emerald-500 px-7 py-4 text-sm font-black text-white shadow-lg shadow-emerald-500/25 transition hover:scale-[1.01]"
              >
                Yeni İlan Oluştur
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[28px] border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-white to-orange-500/10 p-8 dark:via-zinc-950">
              <div className="text-5xl">🔒</div>

              <h2 className="mt-4 text-4xl font-black text-zinc-900 dark:text-zinc-100">
                KYC onayı gerekli
              </h2>

              <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-zinc-600 dark:text-zinc-400">
                Güvenli ticaret için ilan vermeden önce kimlik doğrulama/KYC onayının tamamlanması gerekiyor.
              </p>

              <button
                type="button"
                onClick={() => router.push("/profile")}
                className="mt-6 rounded-2xl bg-amber-500 px-7 py-4 text-sm font-black text-white shadow-lg shadow-amber-500/25 transition hover:scale-[1.01]"
              >
                Kimlik Doğrulamaya Git →
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
{!filtered.length&&<div className="md-empty">{items.length?<button onClick={()=>{setQ("");setFilter("all")}}>{tr("Sonuç yok. Filtreleri temizle")}</button>:<button onClick={()=>setActiveTab("create")}>{tr("İlk ilanını oluştur")} →</button>}</div>}
<div className="vault-list">{filtered.map(x=><StockCard key={x.id} manage x={x} views={views[x.id]}
actions={<><button disabled={!!busyId} onClick={()=>openEdit(x)}><Pencil size={15}/>{tr("Düzenle")}</button>
{live(x)&&!paid(x)&&<button className="vault-boost" disabled={!!busyId} onClick={()=>goPayment(x,"boost_3d")}><Sparkles size={15}/>{tr("Öne çıkar")}</button>}</>}
extra={<>
{x.boost_until&&x.is_boosted&&Date.parse(x.boost_until)>Date.now()&&<small>{tr("Öne çıkar")} · {new Date(x.boost_until).toLocaleDateString("tr-TR")}</small>}
<fieldset disabled={!!busyId}>
{live(x)&&<><button onClick={()=>goPayment(x,"featured_7d")}>{tr("Vitrin")} · 7 {tr("gün")}</button><button onClick={()=>goPayment(x,"boost_3d")}>{tr("Öne çıkar")} · 3 {tr("gün")}</button></>}
<button onClick={()=>republish(x.id)}>{tr("Yeniden Paylaş")}</button>
{inDate(x)&&<button onClick={()=>toggleActive(x.id,!x.is_active)}>{tr(x.is_active?"Yayından Kaldır":"Yayına Al")}</button>}
<button className="danger" onClick={()=>softDelete(x.id)}>{tr("Sil")}</button></fieldset></>}/> )}</div>
          <EditListingModel open={editOpen} initial={editing} onClose={closeEdit} onSave={savePatch} />
        </>
      )}
    </div>
  );
}