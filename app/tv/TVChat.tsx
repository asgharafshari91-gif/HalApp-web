"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import YoutubeShare from "./YoutubeShare";
import { ArrowUpRight, MessageCircle, Send, Youtube } from "lucide-react";
import { useAppLanguage } from "@/components/HaLocale";
import { supabase } from "@/lib/supabaseClient";
import { useMe } from "@/lib/me";

type Message={id:string;display_name:string;body:string;created_at:string;status:string};
const labels={
 tr:{title:"Yayın sohbeti",halapp:"HalApp",youtube:"YouTube",open:"Yorumlar açık",closed:"Yorumlar kapalı",loading:"Yorumlar yükleniyor…",unavailable:"Sohbet şu anda yüklenemedi.",empty:"Henüz onaylanmış yorum yok.",login:"İzlemek için hesap gerekmez. Yorum yazmak için giriş yap.",signIn:"Giriş yap",rules:"Yorumlar moderatör onayından sonra herkese görünür. Kimlik bilgisi, telefon veya özel veri paylaşma.",placeholder:"Yorumunu yaz…",send:"Gönder",sent:"Yorumun denetim kuyruğuna alındı.",slow:"Biraz bekleyip tekrar dene.",limit:"Saatlik yorum sınırına ulaştın.",blocked:"Yorum şu anda gönderilemedi. Hesap ve sohbet durumunu kontrol et.",ytExplain:"YouTube sohbeti kendi Google hesabınla çalışır. HalApp yorumları henüz YouTube ile eşitlenmiyor.",ytLoad:"YouTube sohbetini aç",ytLink:"YouTube’da sohbet et",ytWaiting:"Yayın başladığında YouTube sohbeti kullanılabilir.",ytMobile:"Telefon ve tabletlerde YouTube sohbetini YouTube üzerinden açabilirsin.",prelive:"Yayın öncesi sohbet"},
 en:{title:"Broadcast chat",halapp:"HalApp",youtube:"YouTube",open:"Chat open",closed:"Chat closed",loading:"Loading comments…",unavailable:"Chat is temporarily unavailable.",empty:"No approved comments yet.",login:"Watching requires no account. Sign in to comment.",signIn:"Sign in",rules:"Comments become public after moderation. Do not share identification, phone numbers or private data.",placeholder:"Write a comment…",send:"Send",sent:"Your comment is awaiting moderation.",slow:"Please wait before trying again.",limit:"You have reached the hourly comment limit.",blocked:"Unable to send. Check your account and chat status.",ytExplain:"YouTube chat uses your own Google account. HalApp comments are not yet synced with YouTube.",ytLoad:"Open YouTube chat",ytLink:"Chat on YouTube",ytWaiting:"YouTube chat will be available when broadcasting starts.",ytMobile:"On phones and tablets, open YouTube chat on YouTube.",prelive:"Pre-broadcast chat"},
 ar:{title:"دردشة البث",halapp:"HalApp",youtube:"YouTube",open:"الدردشة مفتوحة",closed:"الدردشة مغلقة",loading:"جارٍ تحميل التعليقات…",unavailable:"الدردشة غير متاحة مؤقتًا.",empty:"لا توجد تعليقات تمت الموافقة عليها بعد.",login:"المشاهدة دون حساب. سجل الدخول للتعليق.",signIn:"تسجيل الدخول",rules:"تظهر التعليقات للجميع بعد الموافقة. لا تشارك معلومات الهوية أو الهاتف أو البيانات الخاصة.",placeholder:"اكتب تعليقًا…",send:"إرسال",sent:"تعليقك قيد المراجعة.",slow:"انتظر قليلًا قبل المحاولة.",limit:"بلغت الحد الأقصى للتعليقات في الساعة.",blocked:"تعذر الإرسال. تحقق من الحساب والدردشة.",ytExplain:"تستخدم دردشة يوتيوب حساب Google الخاص بك. لم تتم مزامنة تعليقات HalApp مع يوتيوب بعد.",ytLoad:"فتح دردشة يوتيوب",ytLink:"الدردشة على يوتيوب",ytWaiting:"تتوفر دردشة يوتيوب عند بدء البث.",ytMobile:"على الهاتف والجهاز اللوحي افتح الدردشة في يوتيوب.",prelive:"دردشة ما قبل البث"},
 ru:{title:"Чат трансляции",halapp:"HalApp",youtube:"YouTube",open:"Чат открыт",closed:"Чат закрыт",loading:"Загрузка комментариев…",unavailable:"Чат временно недоступен.",empty:"Одобренных комментариев пока нет.",login:"Для просмотра аккаунт не нужен. Войдите, чтобы написать.",signIn:"Войти",rules:"Комментарии публикуются после модерации. Не сообщайте личные данные и номера телефонов.",placeholder:"Напишите комментарий…",send:"Отправить",sent:"Ваш комментарий ожидает модерации.",slow:"Подождите немного перед повторной попыткой.",limit:"Достигнут часовой лимит комментариев.",blocked:"Отправка не удалась. Проверьте аккаунт и состояние чата.",ytExplain:"Чат YouTube требует вашего аккаунта Google. Комментарии HalApp пока не синхронизируются с YouTube.",ytLoad:"Открыть чат YouTube",ytLink:"Чат на YouTube",ytWaiting:"Чат YouTube станет доступен после начала трансляции.",ytMobile:"На телефонах и планшетах открывайте чат в YouTube.",prelive:"Чат до трансляции"}
} as const;
export default function TVChat({videoId,youtubeEnabled}:{videoId?:string;youtubeEnabled?:boolean}){
 const lang=useAppLanguage(), t=labels[lang];
 const me=useMe();
 const [tab,setTab]=useState<"halapp"|"youtube">("halapp");
 const [items,setItems]=useState<Message[]>([]);
 const [open,setOpen]=useState<boolean|null>(null);
 const [loadError,setLoadError]=useState(false);
 const [draft,setDraft]=useState("");
 const [sending,setSending]=useState(false);
 const [feedback,setFeedback]=useState("");
 const [youtube,setYoutube]=useState(false);
 const [desktop,setDesktop]=useState(false);
 const [domain,setDomain]=useState("");
 const seq=useRef(0), sendLock=useRef(false);
 const refresh=useCallback(async()=>{
  const run=++seq.current;
  try{
   const [messages,settings]=await Promise.all([
    supabase.from("tv_chat_messages").select("id,display_name,body,status,created_at").eq("status","published").order("created_at",{ascending:false}).order("id",{ascending:false}).limit(60),
    supabase.from("tv_chat_settings").select("chat_open").eq("id",1).maybeSingle()
   ]);
   if(run!==seq.current)return;
   if(messages.error||settings.error||!settings.data){setLoadError(true);setOpen(null);return;}
   setItems((messages.data||[]).slice().reverse());setOpen(settings.data.chat_open);setLoadError(false);
  }catch{if(run===seq.current){setLoadError(true);setOpen(null);}}
 },[]);
 useEffect(()=>{
  const update=()=>{if(!document.hidden)void refresh();};update();
  const timer=window.setInterval(update,5000);
  window.addEventListener("focus",update);document.addEventListener("visibilitychange",update);
  return()=>{seq.current++;window.clearInterval(timer);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",update);};
 },[refresh,me.userId]);
 useEffect(()=>{
  const query=window.matchMedia("(min-width: 1024px) and (pointer: fine)");
  const read=()=>{setDesktop(query.matches);setDomain(window.location.hostname);};
  read();query.addEventListener("change",read);
  return()=>query.removeEventListener("change",read);
 },[]);
 async function send(e:React.FormEvent){
  e.preventDefault();const body=draft.trim();
  if(sendLock.current||!me.authed||open!==true||!body||body.length>400)return;
  sendLock.current=true;setSending(true);setFeedback("");
  try{
   const {error}=await supabase.from("tv_chat_messages").insert({body});
   if(error){setFeedback(error.message.includes("tv_slow_mode")?t.slow:error.message.includes("tv_hourly_limit")?t.limit:t.blocked);}
   else{setDraft("");setFeedback(t.sent);void refresh();}
  }catch{setFeedback(t.blocked);}finally{sendLock.current=false;setSending(false);}
 }
 const ytUrl=videoId?"https://www.youtube.com/watch?v="+videoId:"https://www.youtube.com/channel/UCquk0185KqL-5oKUOMyorRQ/live";
 const format=(v:string)=>new Intl.DateTimeFormat(lang==="tr"?"tr-TR":lang,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Istanbul"}).format(new Date(v));
 return <section className="flex min-w-0 flex-col rounded-2xl border border-white/15 bg-[#102f2a] text-white">
  <header className="flex items-center justify-between gap-2 px-4 pt-4">
   <h2 className="flex min-w-0 items-center gap-2 text-base font-extrabold"><MessageCircle size={19} className="shrink-0 text-[#edcf90]" aria-hidden/>{t.title}</h2>
   {open!==null&&<span className={"shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold "+(open?"bg-emerald-200/15 text-emerald-200":"bg-white/10 text-white/70")}>{open?t.open:t.closed}</span>}
  </header>
  {!videoId&&<p className="px-4 pt-2 text-xs text-white/65">{t.prelive}</p>}
  <div className="mx-3 mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-1" role="group" aria-label={t.title}>
   <button type="button" aria-pressed={tab==="halapp"} onClick={()=>setTab("halapp")} className={"min-h-10 rounded-lg text-sm font-bold "+(tab==="halapp"?"bg-[#edcf90] text-[#123126]":"text-white/75")}>{t.halapp}</button>
   <button type="button" aria-pressed={tab==="youtube"} onClick={()=>setTab("youtube")} className={"min-h-10 rounded-lg text-sm font-bold "+(tab==="youtube"?"bg-[#edcf90] text-[#123126]":"text-white/75")}>{t.youtube}</button>
  </div>
  {tab==="halapp"?<>
   <div className="min-h-[150px] max-h-[clamp(180px,32svh,330px)] flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 lg:min-h-[220px] lg:max-h-[350px]" role="log" aria-live="polite" aria-relevant="additions">
    {loadError?<p role="status" className="text-sm text-amber-100">{t.unavailable}</p>:open===null?<p className="text-sm text-white/65">{t.loading}</p>:!items.length?<p className="text-sm text-white/65">{t.empty}</p>:items.map(item=><article key={item.id} className="min-w-0 rounded-xl bg-white/5 p-2.5"><div className="flex flex-wrap justify-between gap-1 text-[11px]"><b className="text-emerald-200">{item.display_name}</b><time dateTime={item.created_at} className="text-white/55">{format(item.created_at)}</time></div><p className="mt-1 break-words whitespace-pre-wrap text-sm leading-relaxed text-white/95" style={{overflowWrap:"anywhere"}}>{item.body}</p></article>)}
   </div>
   <div className="border-t border-white/10 p-3.5 sm:p-4">
    {open===true&&(!me.loading&&!me.authed?<div className="space-y-2"><p className="text-xs leading-relaxed text-white/75">{t.login}</p><Link href="/auth?next=%2Ftv" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#edcf90] px-3 text-sm font-bold text-[#123126]">{t.signIn}</Link></div>:me.authed?<form onSubmit={send} className="space-y-2"><p className="text-xs leading-relaxed text-white/70">{t.rules}</p><label className="sr-only" htmlFor="tv-comment">{t.placeholder}</label><textarea id="tv-comment" value={draft} onChange={e=>setDraft(e.target.value.replace(/[\r\n\t]/g," "))} maxLength={400} rows={2} className="w-full resize-none rounded-xl border border-white/15 bg-black/25 px-3 py-2.5 text-base text-white placeholder:text-white/50 focus:outline focus:outline-2 focus:outline-emerald-300" placeholder={t.placeholder}/><div className="flex items-center justify-between gap-2"><span className="text-xs text-white/60">{draft.length}/400</span><button type="submit" disabled={sending||!draft.trim()} className="flex min-h-11 items-center gap-2 rounded-xl bg-[#edcf90] px-4 text-sm font-extrabold text-[#123126] disabled:opacity-45"><Send size={16} aria-hidden/>{t.send}</button></div></form>:null)}
    {feedback&&<p role="status" className="mt-2 text-xs font-semibold text-amber-100">{feedback}</p>}
   </div>
  </>:<div className="flex min-h-[180px] flex-1 flex-col gap-3 p-4 text-sm">
   <p className="leading-relaxed text-white/75">{youtubeEnabled?t.ytExplain.split(/(?<=\.)\s+/)[0]:t.ytExplain}</p>
   {!videoId?<p className="text-white/65">{t.ytWaiting}</p>:desktop&&domain?(youtube?<iframe title={t.youtube+" "+t.title} src={"https://www.youtube.com/live_chat?v="+videoId+"&embed_domain="+encodeURIComponent(domain)} className="min-h-[300px] w-full flex-1 rounded-xl bg-white" referrerPolicy="strict-origin-when-cross-origin"/>:<button type="button" onClick={()=>setYoutube(true)} className="min-h-11 rounded-xl bg-white/10 px-3 py-2 font-bold">{t.ytLoad}</button>):<p className="text-xs text-white/75">{t.ytMobile}</p>}
   <a href={ytUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 px-3 font-bold"><Youtube size={18} aria-hidden/>{t.ytLink}<ArrowUpRight size={15} aria-hidden/></a>
  </div>}
  {youtubeEnabled&&videoId&&me.authed&&me.userId&&open===true&&<YoutubeShare key={me.userId+":"+videoId} videoId={videoId}/>}
 </section>;
}
