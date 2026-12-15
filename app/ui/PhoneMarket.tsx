"use client"
import {useEffect,useMemo,useState} from "react"
import {geoMercator,geoPath} from "d3"
import {feature} from "topojson-client"
import {supabase} from "@/lib/supabaseClient"
import {useHaLabel} from "@/components/HaLocale"
import {Eye,MessageCircle,MapPin,Leaf,ArrowUpRight} from "lucide-react"
import {Price,useViews} from "@/components/MarketDeck"
import "./phone-market.css"
import Link from "next/link"

const key=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i").trim()
export default function PhoneMarket({map}:{map:boolean}){
 const tr=useHaLabel()
 const [geo,setGeo]=useState<any>()
 const [city,choose]=useState("")
 const [query,search]=useState("")
 const [rows,setRows]=useState<any[]>([])
 const views=useViews(rows)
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
   let req=supabase.from("ha_market_feed").select("id,district,quantity,tier,post_type,min_price,max_price,view_count,message_count,public_no,city,title,product_name,price_per_unit,price,unit,media_urls,media_types").order("created_at",{ascending:false}).order("id").limit(limit+1)
   if(city)req=req.ilike("city",city)
   const w=query.replace(/[^\p{L}\p{N} -]/gu,"").trim()
   if(w)req=req.or(["city","title","product_name","public_no"].map(k=>k+".ilike.*"+w+"*").join(","))
   const {data,error}=await req
   if(!live)return
   const items=data||[]
   const media=items.length?await supabase.from("listing_media").select("listing_id,url,thumb_url,type,media_type,sort_order").in("listing_id",items.map(x=>x.id)).order("sort_order"):{data:[]}
   if(live){setRows(items.map(x=>({...x,photos:media.data?.filter(m=>m.listing_id===x.id)||[]})));status(error?"İlanlar yüklenemedi":!data?.length?"İlan bulunamadı":"")}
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
 const pics=[...r.photos,...(r.media_urls||[]).map((url:string,i:number)=>({url,type:r.media_types?.[i]}))]
 const video=(m:any)=>/video/i.test(m.media_type||m.type||"")||/\.(mp4|webm|mov)([?#]|$)/i.test(m.url)
 const src=pics.find(m=>!video(m)&&m.url)?.url||pics.find(m=>m.thumb_url)?.thumb_url
 const clip=pics.find(m=>video(m)&&m.url)?.url
 const promoted=r.tier>1
 return <Link href={"/pazar/"+r.public_no} key={r.public_no} className={"mini-lot"+(promoted?" spotlight":"")}>
 <div className="mini-photo"><Leaf size={22}/>{src?<img src={src} alt="" loading="lazy" onError={e=>e.currentTarget.hidden=true}/>:clip?<video muted playsInline preload="metadata" src={clip+"#t=0.1"}/>:null}</div>
 <div className="mini-info"><small>{tr(r.post_type==="demand"?"Alım":"Satılık")}{promoted&&" · ★ "+tr("Öne çıkan")}</small>
 <strong>{r.title||r.product_name}</strong>
 <span><MapPin size={11}/>{[r.city,r.district].filter(Boolean).join(" / ")}</span>
 <Price x={r}/></div>
 <div className="mini-foot"><span title={tr("görüntüleme")}><Eye size={13}/>{(Number(r.view_count||0)+(views[r.id]||0)).toLocaleString("tr-TR")}</span><span title={tr("mesajlaşma")}><MessageCircle size={12}/>{Number(r.message_count||0).toLocaleString("tr-TR")}</span>
 {r.quantity>0&&<b>{Number(r.quantity).toLocaleString("tr-TR")} {r.unit}</b>}<ArrowUpRight size={14}/></div>
 </Link>})}
 {!state&&rows.length>limit&&<button className="p-2 font-bold" onClick={()=>more(limit+12)}>{tr("Daha fazla")}</button>}
 </div>
}
