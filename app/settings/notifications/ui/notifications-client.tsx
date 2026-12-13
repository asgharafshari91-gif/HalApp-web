"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {supabase} from "@/lib/supabaseClient";
import {useHaLabel} from "@/components/HaLocale";

const switches = {
 push_enabled:"Push Bildirimler", message_enabled:"Mesaj Bildirimleri",
 listing_enabled:"İlan Bildirimleri",payment_enabled:"Ödeme Bildirimleri",
 system_enabled:"Sistem Bildirimleri",marketing_enabled:"Kampanya / Pazarlama"
};
type Key=keyof typeof switches;
const keys=Object.keys(switches) as Key[];
type Prefs=Record<Key,boolean>;
export default function NotificationsClient(){
 const t=useHaLabel(),router=useRouter();
 const [prefs,set]=useState<Prefs>(),[uid,user]=useState(""),[dirty,change]=useState<Partial<Prefs>>({});
 const [message,notify]=useState(""),[busy,lock]=useState(false),[attempt,retry]=useState(0);
 useEffect(()=>{
  let live=true;
  async function load(){
   const {data,error}=await supabase.auth.getUser();
   if(!live)return;
   if(error||!data.user){router.replace("/auth?next=/settings/notifications");return}
   const id=data.user.id;
   const r=await supabase.from("notification_settings").select("*").eq("user_id",id).maybeSingle();
   if(r.error) throw r.error;
   if(live){user(id);set(Object.fromEntries(keys.map(k=>[k,r.data?.[k]??(k!=="marketing_enabled")])) as Prefs)}
  }
  load().catch(()=>{if(live)notify("Yüklenemedi")});
  return ()=>{live=false}
 },[attempt,router]);
 async function save(){
  if(!uid||busy||!prefs)return;
  lock(true);notify("");
  try{
   const {data,error}=await supabase.from("notification_settings").upsert({user_id:uid,...dirty,updated_at:new Date().toISOString()},{onConflict:"user_id",defaultToNull:false}).select("*").single();
   if(error||!data)throw Error();
   set(Object.fromEntries(keys.map(k=>[k,data[k]??prefs[k]])) as Prefs);
   change({});notify("Kaydedildi")
  }catch{notify("Kaydedilemedi")}finally{lock(false)}
 }
 return <main className="mx-auto max-w-2xl px-4 py-6">
 <Link href="/settings" className="font-semibold text-emerald-700 dark:text-emerald-300">‹ {t("Ayarlar")}</Link>
 <header className="mt-4 rounded-3xl bg-gradient-to-br from-emerald-950 to-teal-800 p-6 text-white">
 <h1 className="text-2xl font-bold">{t("Bildirim Ayarları")}</h1>
 <p className="mt-2 text-sm text-emerald-50">{t("Bildirim tercihlerin web ve mobilde ortaktır.")}</p></header>
 {!prefs?message?<button className="p-4" onClick={()=>{notify("");retry(n=>n+1)}}>{t("Tekrar dene")}</button>:<p>{t("Yükleniyor…")}</p>:
 <section className="my-4 divide-y divide-zinc-500/10 rounded-3xl border border-zinc-500/15 bg-white p-4 dark:bg-zinc-900">
 {keys.map(k=>{
 const value=dirty[k]??prefs[k],disabled=busy||(k!=="push_enabled"&&!(dirty.push_enabled??prefs.push_enabled));
 return <button type="button" key={k} role="switch" aria-checked={value} disabled={disabled}
 onClick={()=>{notify("");change(old=>({...old,[k]:!value}))}}
 className="flex min-h-16 w-full items-center justify-between gap-4 px-1 py-3 text-start font-semibold disabled:opacity-50">
 {t(switches[k])}<span dir="ltr" aria-hidden className={"flex h-7 w-12 shrink-0 items-center rounded-full p-1 "+(value?"justify-end bg-emerald-600":"bg-zinc-400")}><span className="h-5 w-5 rounded-full bg-white shadow"/></span></button>})}
 </section>}
 <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-500/10 bg-white p-3 shadow-lg dark:bg-zinc-900">
 <span role="status">{message?t(message):""}</span>
 <button className="rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white disabled:opacity-50" disabled={busy||!Object.keys(dirty).length} onClick={save}>{t(busy?"Kaydediliyor…":"Kaydet")}</button></div>
 </main>
}
