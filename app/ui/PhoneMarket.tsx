"use client"
import {useEffect,useMemo,useState} from "react"
import {geoMercator,geoPath} from "d3"
import {feature} from "topojson-client"
import {supabase} from "@/lib/supabaseClient"
import {useHaLabel} from "@/components/HaLocale"
import Link from "next/link"

const key=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i").trim()
export default function PhoneMarket({map}:{map:boolean}){
 const tr=useHaLabel()
 const [geo,setGeo]=useState<any>()
 const [city,choose]=useState("")
 const [query,search]=useState("")
 const [rows,setRows]=useState<any[]>([])
 const [limit,more]=useState(12)
 const [state,status]=useState("Yükleniyor…")
 useEffect(()=>{
  if(!map)return
  fetch("/maps/turkey-provinces.json").then(r=>r.json()).then(j=>setGeo(j.type==="Topology"?feature(j,j.objects[Object.keys(j.objects)[0]]):j)).catch(()=>setGeo(null))
 },[map])
 const shapes=useMemo(()=>{
  if(!geo?.features)return []
  const path=geoPath(geoMercator().fitExtent([[3,4],[245,116]],geo))
  return geo.features.map((f:any)=>{
   const p=f.properties||{}
   return {name:String(p.name||p.NAME_1||p.province||p.il||p.adm1_tr||p.shapeName||p.Name||""),d:path(f)||""}
  }) as {name:string,d:string}[]
 },[geo])
 useEffect(()=>{
  let live=true
  status("Yükleniyor…")
  const timer=setTimeout(async()=>{
   let req=supabase.from("ha_market_feed").select("public_no,city,title,product_name,price_per_unit,price,unit,media_urls,media_types").order("created_at",{ascending:false}).order("id").limit(limit+1)
   if(city)req=req.ilike("city",city)
   const w=query.replace(/[^\p{L}\p{N} -]/gu,"").trim()
   if(w)req=req.or(["city","title","product_name","public_no"].map(k=>k+".ilike.*"+w+"*").join(","))
   const {data,error}=await req
   if(live){setRows(data||[]);status(error?"İlanlar yüklenemedi":!data?.length?"İlan bulunamadı":"")}
  },180)
  return ()=>{live=false;clearTimeout(timer)}
 },[city,query,limit])
 function pick(s:string){choose(s);search("");more(12)}
 return <div className="phone-browser">
 {map?<><svg viewBox="0 0 248 120" aria-label={tr("Harita")} className="w-full rounded-xl bg-emerald-50">
 {shapes.map(({d,name},i)=><path key={i} d={d} stroke="white" strokeWidth=".55" fill={city&&key(city)===key(name)?"#e6a530":"#258568"} className="cursor-pointer hover:fill-amber-400" onClick={()=>pick(name)}><title>{name}</title></path>)}
 </svg>
 <select aria-label={tr("Şehir")} value={city} onChange={e=>pick(e.target.value)}><option value="">{tr("Tüm şehirler")}</option>{shapes.map(s=>s.name).sort((a,b)=>a.localeCompare(b,"tr")).map((v,i)=><option key={i}>{v}</option>)}</select></>:null}
 <input type="search" aria-label={tr("Pazarda ara")} placeholder={tr("Ürün veya şehir ara")} value={query} onChange={e=>{search(e.target.value);more(12)}}/>
 {state?<p role="status" className="p-3">{tr(state)}</p>:rows.slice(0,limit).map(r=>{
 const src=r.media_urls?.find((_:string,i:number)=>r.media_types?.[i]!=="video")
 const price=r.price_per_unit??r.price
 return <Link href={"/pazar/"+r.public_no} key={r.public_no} className="flex gap-2 rounded-xl border border-black/5 p-2">
 {src&&<img src={src} alt="" loading="lazy" className="size-14 rounded-lg object-cover"/>}
 <div className="min-w-0"><strong className="block truncate">{r.title||r.product_name}</strong><span>{r.city}</span><b className="block text-emerald-800">{price==null?tr("Fiyat sor"):Number(price).toLocaleString("tr-TR")+" ₺"+(r.price_per_unit!=null&&r.unit?" / "+r.unit:"")}</b></div>
 </Link>})}
 {!state&&rows.length>limit&&<button className="p-2 font-bold" onClick={()=>more(limit+12)}>{tr("Daha fazla")}</button>}
 </div>
}
