"use client"
import {useState,useEffect,type ReactNode} from "react"
import {Lightbox,SquareMedia} from "@/app/my-listings/ui/listing-card"
import {createPortal} from "react-dom"
import {Leaf,MapPin,Eye,MessageCircle,ArrowUpRight,Search} from "lucide-react"
import {useAppLanguage,useHaLabel} from "@/components/HaLocale"
import {supabase} from "@/lib/supabaseClient"
import "./market-deck.css"
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Istanbul"})
export const inDate=(x:any)=>!x.expires_at||String(x.expires_at).slice(0,10)>=today()
export const live=(x:any)=>!!x.is_active&&(!x.status||x.status==="active")&&!x.archived_at&&inDate(x)
export const paid=(x:any)=>live(x)&&((x.is_boosted&&(!x.boost_until||Date.parse(x.boost_until)>Date.now()))||(x.is_featured&&(!x.featured_until||Date.parse(x.featured_until)>Date.now()))||[x.showcase_until,x.vitrin_until,x.vitrin_plus_until].some(d=>Date.parse(d)>Date.now()))
export function match(x:any,q:string){
 const norm=(s:string)=>s.replace(/[ıİI]/g,'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 return norm([x.title,x.description,x.public_no,x.product_name,x.product_type,x.city,x.district,x.market_name].join(" ")).includes(norm(q.trim()))
}
export function useViews(items:any[]){
 const [views,set]=useState<Record<string,number>>({})
 useEffect(()=>{let ok=true;const ids=items.map(x=>x.id)
 if(ids.length)void supabase.rpc("get_listing_views",{ids}).then(({data})=>{if(ok&&Array.isArray(data))set(Object.fromEntries(data.map(r=>[r.listing_id,Number(r.views??r.view_count??0)])))})
 return ()=>{ok=false}},[items]);return views
}
export function Banner({title,subtitle,children}:{title:string;subtitle:string;children:ReactNode}){const tr=useHaLabel();return <header className="md-banner"><div><small>HALAPP  /  PAZAR</small><h1>{tr(title)}</h1><p>{tr(subtitle)}</p></div>{children}</header>}
export function Find({q,setQ}:{q:string;setQ:(s:string)=>void}){const l=useAppLanguage(),p={tr:'Ürün, şehir veya ilan no',en:'Product, city or listing number',ar:'المنتج أو المدينة أو رقم الإعلان',ru:'Товар, город или номер'}[l];return <label><Search size={18}/><input type="search" aria-label={p} placeholder={p} value={q} onChange={e=>setQ(e.target.value)}/></label>}
export function Price({x}:{x:any}){
 const tr=useHaLabel(),l=useAppLanguage(),n=(v:any)=>Number(v).toLocaleString(l,{maximumFractionDigits:4})
 const range=[x.min_price,x.max_price].filter(v=>v!=null).map(n).join(" – ")
 const v=x.price_per_unit??x.price
 return <strong className="md-money">{v!=null?n(v)+' ₺':range?(x.min_price==null?'≤ ':x.max_price==null?'≥ ':'')+range+' ₺':tr("Fiyat sor")} <small>{x.price_per_unit!=null&&x.unit?'/ '+x.unit:x.price!=null&&x.price_per_unit==null?tr('Toplam'):''}</small></strong>
}
export function Cover({x}:{x:any}){
 const [photo,set]=useState<{i:number;p:(string|null)[]}>(),tr=useHaLabel()
 const urls:string[]=x.media_urls||[],types:('image'|'video')[]=urls.map((u,i)=>x.media_types?.[i]==='video'||/\.(mp4|mov|webm)(\?|$)/i.test(u)?'video':'image')
 return <><div className="hx-cover">{urls.length?<SquareMedia compact title={x.title||x.product_name} urls={urls} types={types} onOpen={(i,p)=>set({i,p})}/>:<div className="md-leaf"><Leaf size={40}/></div>}<span className={x.post_type==='demand'?'hx-buy':''}>{tr(x.post_type==='demand'?'Alım':'Satılık')}</span></div>
 {photo&&createPortal(<Lightbox open title={x.title||x.product_name} urls={urls} types={types} posters={photo.p} startIndex={photo.i} onClose={()=>set(undefined)}/>,document.body)}</>
}
export function Info({x,views=0}:{x:any;views?:number}){
 const tr=useHaLabel(),lang=useAppLanguage()
 return <><div className="md-town"><MapPin size={14}/>{[x.city,x.district].filter(Boolean).join(" · ")} <span>{live(x)?tr("Yayında"):tr("Kapalı")}</span></div>
 <h2>{x.title||x.product_name}</h2>
 <Price x={x}/>
 <div className="md-code"><bdi>{x.public_no}</bdi>{x.quantity!=null&&<span>{x.quantity} {x.unit}</span>}</div>
 <div className="md-meta"><Eye size={15}/>{Number(x.view_count||0)+views} {tr("görüntüleme")} <MessageCircle size={15}/>{x.message_count??0} {tr("mesajlaşma")}</div>
 {x.expires_at&&<div className="md-code">{tr("Bitiş")} · {new Date(x.expires_at).toLocaleDateString(lang)}</div>}
 {x.description&&<details><summary>{tr("Açıklama")}</summary><p>{x.description}</p></details>}</>
}
export function Detail({x}:{x:any}){const tr=useHaLabel();return live(x)&&x.public_no?<a href={'/pazar/'+x.public_no}>{tr('Detay')} <ArrowUpRight size={16}/></a>:null}

