"use client"
import {useState,type ReactNode} from "react"
import {MapPin,Eye,MessageCircle,CalendarDays,ChevronDown,Star,Package,ArrowUpRight,Phone} from "lucide-react"
import {Cover,Price,live,paid,inDate} from "./MarketDeck"
import {useHaLabel,useAppLanguage} from "./HaLocale"
import "./stock.css"

type Row=Record<string,any>
export function StockCard({x,manage=false,views=0,actions,extra,tag,score}:{x:Row;manage?:boolean;views?:number;actions:ReactNode;extra:ReactNode;tag?:string;score?:string}){
 const tr=useHaLabel(),l=useAppLanguage(),[show,toggle]=useState(false)
 const active=!manage||live(x),featured=manage?paid(x):x.tier>1
 const date=(s:string)=>new Date(s).toLocaleDateString(l,{day:"numeric",month:"short",year:"numeric",timeZone:"Europe/Istanbul"})
 const title=x.title||x.product_name||tr("İlan"),link=active&&x.public_no?"/pazar/"+x.public_no:null
 const chips=[[Eye,Number(x.view_count||0)+views,"görüntüleme"],[MessageCircle,x.message_count??0,"mesajlaşma"],...(manage?[[Phone,x.call_count??0,"arama"] as const]:[])] as const
 return <article className={manage?"stock-unit stock-owned":"stock-unit"} data-gold={featured}>
 <div className="stock-photo"><Cover x={x}/></div>
 <div className="stock-title">
 <div className="stock-state">{manage?<span data-off={!active}>{tr(active?"Yayında":!inDate(x)?"Süresi doldu":"Kapalı")}</span>:tag&&<span>{tag}</span>}{featured&&<em><Star size={12} fill="currentColor"/>{tr("Öne çıkanlar")}</em>}{score&&<strong>{score}</strong>}</div>
 <h2 title={title}>{link?<a href={link}>{title}</a>:title}</h2>
 <div className="stock-place"><MapPin size={14}/>{[x.city,x.district].filter(Boolean).join(" / ")||"—"}</div>
 <div className="stock-value"><Price x={x}/>{x.quantity!=null&&Number(x.quantity)>0&&<span><Package size={14}/>{Number(x.quantity).toLocaleString(l)} {x.unit}</span>}</div>
 </div>
 <div className="stock-data">
 <div className="stock-signals">{chips.map(([Icon,n,name])=><span key={name} title={tr(name)}><Icon size={15}/><strong>{Number(n).toLocaleString(l)}</strong><small>{tr(name)}</small></span>)}</div>
 {manage&&<div className="stock-time"><CalendarDays size={14}/>{x.expires_at?tr("Bitiş")+" · "+date(x.expires_at):x.created_at?date(x.created_at):"—"}</div>}
 </div>
 <div className="stock-buttons">{link&&<a href={link}>{tr("Detay")}<ArrowUpRight size={15}/></a>}{actions}
 <button type="button" className="stock-open" aria-expanded={show} onClick={()=>toggle(!show)} aria-label={tr(manage?"Yayın ve paketler":"İlan bilgileri")} title={tr(manage?"Yayın ve paketler":"İlan bilgileri")}><ChevronDown size={17}/></button></div>
 {show&&<div className="stock-extra">
 <div className="stock-ref"><bdi>{x.public_no}</bdi>{x.created_at&&<span>{date(x.created_at)}</span>}</div>
 {x.description&&<p>{x.description}</p>}
 {extra}</div>}
 </article>
}
