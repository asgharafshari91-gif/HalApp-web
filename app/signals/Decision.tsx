"use client";
import {HaWord} from "@/components/HaLocale";

import {useState,useEffect} from "react"
import {supabase} from "@/lib/supabaseClient"

const fields=["Miktar · ton","Bugün · ₺/kg","Beklenen · ₺/kg","Kira · ₺/ton/gün","Gün","Fire · %","Diğer giderler · ₺"]
const money=(n:number)=>n.toLocaleString("tr-TR",{maximumFractionDigits:2})
export default function Decision({asking,sale}:{asking?:number,sale?:number}){
 const [values,set]=useState(["","","","","30","0","0"])
 const [tons,now,future,fee,days,waste,other]=values.map(x=>/^\d+(?:[.,]\d{1,4})?$/.test(x.trim())?Number(x.replace(",",".")):NaN)
 const kg=tons*1000,netKg=kg*(1-waste/100),cost=fee*tons*days+other,current=now*kg,delta=future*netKg-cost-current
 const valid=tons>0 && now>0 && fee>=0 && days>=1 && Number.isInteger(days) && days<=365 && waste>=0 && waste<100 && other>=0 && Number.isFinite((current+cost)/netKg)
 function change(i:number,v:string){set(prev=>prev.map((x,j)=>j===i?v:x))}
 return <div className="my-5 rounded-3xl bg-emerald-950 p-5 text-white">
 <div className="text-xs font-bold tracking-widest text-lime-200"><HaWord label={"SATIŞ PLANI · TL"}/></div>
 <div className="my-2 text-2xl font-bold"><HaWord label={"Şimdi satarsam, bekletirsem"}/></div>
 <div className="mb-4 text-sm"><HaWord label={"Beklenen fiyatı sen belirle. Günlük kirayı başlangıç tonajı üzerinden hesaplıyoruz."}/></div>
 <div className="mb-3 flex flex-wrap gap-2">{[sale,asking].map((x,i)=>Number(x)>0?<button className="rounded-full bg-white/10 px-3 py-2 text-sm" key={i} onClick={()=>change(1,String(x))}>{i?"İlan":"Satış"} <HaWord label={"medyanını kullan ·"}/> {money(Number(x))} ₺</button>:null)}</div>
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields.map((name,i)=><label className="min-w-0 text-sm" key={name}>{name}<input inputMode="decimal" className="mt-1 block w-full min-w-0 rounded-xl bg-white p-2 text-base text-black" value={values[i]} onChange={e=>change(i,e.target.value)}/></label>)}</div>
 <div className="mt-4 break-words text-lime-200" aria-live="polite">{valid?<><div><HaWord label={"Bugün"}/> {money(current)} <HaWord label={"₺ · Gider"}/> {money(cost)} <HaWord label={"₺ · Kalan"}/> {money(netKg/1000)} <HaWord label={"ton"}/></div><strong><HaWord label={"Başabaş"}/> {money((current+cost)/netKg)} <HaWord label={"₺/kg"}/></strong>{Number.isFinite(delta)&&future>0?<div className="text-xl font-bold"><HaWord label={"Bugüne göre"}/> {delta>0?"+":""}{money(delta)} ₺</div>:" · Karşılaştırmak için beklenen fiyatı gir."}</>:"Miktar, fiyat ve kirayı gir. Süre 1–365 gün, fire %100’den az olmalı."}</div></div>
}

export function Monitor(){
 const [data,set]=useState<Record<string,number|null>|null>(null)
 const [error,fail]=useState(false)
 useEffect(()=>{let live=true;async function read(){
 try{const r=await supabase.rpc("ha_health");if(live){set(r.data);fail(!!r.error)}}catch{if(live)fail(true)}}
 void read();const timer=setInterval(()=>{if(!document.hidden)void read()},60000)
 return ()=>{live=false;clearInterval(timer)}},[])
 return <section className="my-4 rounded-2xl border p-4"><h3><HaWord label={"Operasyon takibi · 60 sn"}/></h3>
 {error&&<p role="alert"><HaWord label={"Veriler yenilenemedi"}/></p>}
 <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(data||{}).map(([k,v])=><div key={k} className={"rounded-xl p-3 "+(Number(v)>0 && /Başarısız|aşan|Açık bağlantılı|İncelenmemiş/.test(k)?"bg-amber-100 text-amber-950":"bg-emerald-50 text-emerald-950")}><div className="text-xs">{k}</div><b>{v==null?"—":money(v)}</b></div>)}</div>
 </section>
}
