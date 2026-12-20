"use client";
import { useCallback,useEffect,useRef,useState } from "react";
import Link from "next/link";
import { Check,EyeOff,RefreshCw,Radio,ShieldCheck,Youtube } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
type Status="pending"|"published"|"hidden";
type Message={id:string;display_name:string;body:string;status:Status;created_at:string};
type Audit={id:number;message_id:string|null;action:string;before_state:string;after_state:string;created_at:string};
const statusLabel={pending:"Onay bekleyen",published:"Yayında",hidden:"Gizlenen"};
const stamp=(v:string)=>new Intl.DateTimeFormat("tr-TR",{dateStyle:"short",timeStyle:"medium",timeZone:"Europe/Istanbul"}).format(new Date(v));
export default function TVModeration(){
 const [filter,setFilter]=useState<Status>("pending");
 const [items,setItems]=useState<Message[]>([]);
 const [counts,setCounts]=useState({pending:0,published:0,hidden:0});
 const [open,setOpen]=useState<boolean|null>(null);
 const [currentVideo,setCurrentVideo]=useState("");
 const [videoDraft,setVideoDraft]=useState("");
 const [videoDirty,setVideoDirty]=useState(false);
 const [audit,setAudit]=useState<Audit[]>([]);
 const [search,setSearch]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [feedback,setFeedback]=useState("");
 const [loaded,setLoaded]=useState(false);
 const seq=useRef(0),mutating=useRef(false);
 const refresh=useCallback(async()=>{
  const run=++seq.current;
  try{
   const states=["pending","published","hidden"] as const;
   const [rows,settings,logs,...totals]=await Promise.all([
     supabase.from("tv_chat_messages").select("id,display_name,body,status,created_at").eq("status",filter).order("created_at",{ascending:filter==="pending"}).limit(100),
     supabase.from("tv_chat_settings").select("chat_open,youtube_video_id").eq("id",1).maybeSingle(),
     supabase.from("tv_chat_moderation_log").select("id,message_id,action,before_state,after_state,created_at").order("created_at",{ascending:false}).limit(12),
     ...states.map(status=>supabase.from("tv_chat_messages").select("id",{count:"exact",head:true}).eq("status",status))
   ]);
   if(run!==seq.current)return;
   if(rows.error||settings.error||!settings.data||logs.error||totals.some(x=>x.error)){setError("Veriler okunamadı. Yetkinizi ve bağlantınızı kontrol edin.");return;}
   setItems((rows.data||[]) as Message[]);setOpen(settings.data.chat_open);setCurrentVideo(settings.data.youtube_video_id||"");
   setCounts({pending:totals[0].count||0,published:totals[1].count||0,hidden:totals[2].count||0});
   setAudit(logs.data||[]);setError("");setLoaded(true);
  }catch{if(run===seq.current)setError("Bağlantı hatası.");}
 },[filter]);
 useEffect(()=>{const update=()=>{if(!document.hidden&&!mutating.current)void refresh();};update();const timer=window.setInterval(update,4000);window.addEventListener("focus",update);document.addEventListener("visibilitychange",update);return()=>{seq.current++;window.clearInterval(timer);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",update);};},[refresh]);
 useEffect(()=>{if(!videoDirty)setVideoDraft(currentVideo);},[currentVideo,videoDirty]);
 async function mutate(operation:()=>PromiseLike<{data:unknown;error:unknown}>,success:string){
  if(mutating.current)return false;mutating.current=true;setBusy(true);setFeedback("");seq.current++;
  try{const result=await operation();if(result.error||!Array.isArray(result.data)||result.data.length!==1){setFeedback("İşlem uygulanamadı; yetki veya güncel durum değişmiş olabilir.");return false;}setFeedback(success);return true;}
  catch{setFeedback("İşlem sırasında bağlantı hatası.");return false;}
  finally{mutating.current=false;setBusy(false);void refresh();}
 }
 const action=(id:string,status:Status)=>mutate(()=>supabase.from("tv_chat_messages").update({status}).eq("id",id).select("id"),status==="published"?"Yorum yayınlandı.":"Yorum gizlendi.");
 const toggle=()=>open!==null&&mutate(()=>supabase.from("tv_chat_settings").update({chat_open:!open}).eq("id",1).select("id"),open?"Yeni yorumlar kapatıldı.":"Yeni yorumlar açıldı.");
 async function saveVideo(e:React.FormEvent){e.preventDefault();const v=videoDraft.trim();if(v&&!/^[A-Za-z0-9_-]{11}$/.test(v)){setFeedback("Geçerli 11 karakterli YouTube video kimliğini girin.");return;}const ok=await mutate(()=>supabase.from("tv_chat_settings").update({youtube_video_id:v||null}).eq("id",1).select("id"),"Oynatıcı bağlantısı güncellendi.");if(ok){setCurrentVideo(v);setVideoDirty(false);}}
 const visible=items.filter(m=>(m.body+" "+m.display_name).toLocaleLowerCase("tr").includes(search.toLocaleLowerCase("tr")));
 return <div className="min-w-0 space-y-4">
  <section className="rounded-3xl bg-[#0b3028] p-5 text-white sm:p-6">
   <h1 className="flex items-center gap-2 text-2xl font-black"><Radio size={25} className="text-emerald-200"/>HalApp TV kontrol merkezi</h1><p className="mt-2 text-sm text-white/75">HalApp sohbeti, yayın bağlantısı ve yorum denetimi. İzleme üyelik gerektirmez; yeni yorumlar önce denetim kuyruğuna alınır.</p>
   <div className="mt-4 flex flex-wrap gap-2"><Link href="/tv" className="rounded-xl bg-white/10 px-4 py-3 text-sm font-bold">TV sayfası</Link><a href="https://studio.youtube.com/channel/UCquk0185KqL-5oKUOMyorRQ/livestreaming" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold"><Youtube size={18}/>YouTube Studio</a><button disabled={busy} onClick={()=>void refresh()} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold"><RefreshCw size={16}/>Yenile</button></div>
  </section>
  <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
   {(["pending","published","hidden"] as const).map(status=><button type="button" key={status} onClick={()=>{setFilter(status);setItems([]);setLoaded(false);}} className={"rounded-2xl border p-4 text-start transition "+(filter===status?"border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-900/50 dark:text-white":"border-black/10 bg-white dark:border-white/10 dark:bg-white/5")} aria-pressed={filter===status}><span className="text-sm font-semibold">{statusLabel[status]}</span><p className="mt-2 text-3xl font-black tabular-nums">{loaded?counts[status]:"—"}</p></button>)}
  </section>
  <section className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-white/5">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold">Sohbet erişimi</h2><p className="mt-1 text-xs opacity-75">Kapatmak yeni yorumları durdurur; onaylanmış yorumları silmez.</p></div><button disabled={busy||open===null} onClick={()=>void toggle()} className="min-h-11 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white disabled:opacity-50">{open===null?"Yükleniyor…":open?"Yorumları kapat":"Yorumları aç"}</button></div>
   <form onSubmit={saveVideo} className="mt-4 space-y-2 border-t border-black/10 pt-4 dark:border-white/10"><label htmlFor="tv-youtube-video" className="font-extrabold">YouTube yayın kimliği</label><p className="text-xs opacity-75">Yalnız resmi HalApp TV kanalındaki yayının 11 karakterli video kimliğini gir. Boş bırakılırsa kanal oynatıcısı kullanılır.</p><div className="flex flex-wrap gap-2"><input id="tv-youtube-video" value={videoDraft} onChange={e=>{setVideoDraft(e.target.value);setVideoDirty(true);}} maxLength={11} placeholder="Video ID" className="min-h-11 min-w-0 flex-1 rounded-xl border border-black/15 bg-transparent px-3 text-base dark:border-white/20" /><button disabled={busy||!videoDirty} type="submit" className="rounded-xl bg-emerald-800 px-4 py-2 font-bold text-white disabled:opacity-50">Kaydet</button></div></form>
   <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"><b>YouTube otomatik eşitlemesi bağlı değil.</b> YouTube yorumları şu anda Studio üzerinden yönetilir; mobilde YouTube sohbeti ayrı açılır. Veri API ve yetkilendirme tamamlanmadan HalApp yorumları YouTube’a gönderilmez veya içeri alınmaz.</p>
  </section>
  <section className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-white/5">
   <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-extrabold"><ShieldCheck size={21}/>{statusLabel[filter]} yorumlar</h2><span className="text-xs opacity-65">4 saniyede yenilenir · En fazla 100 kayıt</span></div>
   <input type="search" aria-label="Yorumlarda ara" placeholder="Görüntülenen yorumlarda ara…" value={search} onChange={e=>setSearch(e.target.value)} className="mt-3 min-h-11 w-full rounded-xl border border-black/15 bg-transparent px-3 text-base dark:border-white/20"/>
   {error&&<p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
   {feedback&&<p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{feedback}</p>}
   <div className="mt-3 space-y-2">{!loaded&&!error?<p className="py-4 text-sm opacity-65">Yükleniyor…</p>:!visible.length?<p className="py-4 text-sm opacity-65">Bu filtrede yorum bulunmuyor.</p>:visible.map(m=><article key={m.id} className="rounded-2xl border border-black/10 p-3 dark:border-white/10"><div className="flex flex-wrap items-center justify-between gap-1 text-xs opacity-75"><b>{m.display_name}</b><time dateTime={m.created_at}>{stamp(m.created_at)}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed" style={{overflowWrap:"anywhere"}}>{m.body}</p><div className="mt-3 flex flex-wrap gap-2">{m.status!=="published"&&<button disabled={busy} onClick={()=>void action(m.id,"published")} className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-emerald-800 px-3 text-sm font-bold text-white disabled:opacity-50"><Check size={16}/>Onayla / yayınla</button>}{m.status!=="hidden"&&<button disabled={busy} onClick={()=>void action(m.id,"hidden")} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-red-500/30 px-3 text-sm font-bold text-red-700 disabled:opacity-50 dark:text-red-300"><EyeOff size={16}/>Gizle</button>}</div></article>)}</div>
  </section>
  <section className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-white/5"><h2 className="text-lg font-extrabold">Son denetim işlemleri</h2>{!audit.length?<p className="mt-3 text-sm opacity-65">Henüz kayıt yok.</p>:<ol className="mt-3 divide-y divide-black/10 dark:divide-white/10">{audit.map(a=><li key={a.id} className="flex flex-wrap justify-between gap-2 py-3 text-xs"><span>{a.action==="message_status"?"Yorum":a.action==="chat_open"?"Sohbet":"Yayın kimliği"}: {a.before_state} → {a.after_state}</span><time dateTime={a.created_at}>{stamp(a.created_at)}</time></li>)}</ol>}</section>
 </div>;
}
