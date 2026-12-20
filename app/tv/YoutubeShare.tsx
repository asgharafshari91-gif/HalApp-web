"use client";
import { useEffect,useState } from "react";
import { useAppLanguage } from "@/components/HaLocale";
type Row={id:string;body:string;state:string};
const labels={
 tr:{heading:"Kendi hesabınla YouTube’da paylaş",explain:"Yalnızca seçtiğin onaylı yorum, Google izninle mevcut HalApp TV canlı sohbetine gönderilir. YouTube hesabın ve yorumun orada herkese görünebilir. Diğer yorumlar otomatik gönderilmez.",empty:"Paylaşılabilecek onaylı yorum henüz yok (en fazla 200 karakter).",button:"Bu yorumu Google izniyle paylaş",privacy:"YouTube gizlilik ve izin bilgileri",loading:"Yorumlar yükleniyor…",unavailable:"YouTube paylaşımı şu anda kullanılamıyor.",shared:"Yorumun YouTube’a gönderildi.",already:"Bu yorum daha önce gönderildi.",denied:"Google izni verilmedi veya oturum doğrulanamadı.",not_ready:"Yorum veya yayın paylaşım için uygun değil.",not_live:"Şu anda HalApp TV canlı sohbeti açık değil.",rejected:"YouTube yorumu kabul etmedi.",uncertain:"Gönderim sonucu doğrulanamadı; çift paylaşımı önlemek için otomatik tekrar yapılmayacak.",sent:"YouTube’a gönderildi",sending:"Gönderim sonucu bekleniyor",stateRejected:"YouTube tarafından reddedildi"},
 en:{heading:"Share on YouTube with your own account",explain:"Only the selected approved comment is sent to the current HalApp TV live chat, with your Google permission. Your YouTube identity and comment may be public there. Other comments are not forwarded automatically.",empty:"No approved shareable comment yet (200 characters maximum).",button:"Share this comment with Google permission",privacy:"YouTube privacy and permissions",loading:"Loading comments…",unavailable:"YouTube sharing is temporarily unavailable.",shared:"Your comment was sent to YouTube.",already:"This comment has already been sent.",denied:"Google permission was not granted or your session could not be verified.",not_ready:"The comment or broadcast is not eligible.",not_live:"HalApp TV live chat is not currently open.",rejected:"YouTube did not accept the comment.",uncertain:"Delivery could not be confirmed; no automatic retry will be made to avoid duplicates.",sent:"Sent to YouTube",sending:"Delivery confirmation pending",stateRejected:"Rejected by YouTube"},
 ar:{heading:"شارك على يوتيوب بحسابك",explain:"يُرسل التعليق المحدد بعد الموافقة عليه وبإذنك عبر Google إلى دردشة HalApp TV الحالية. يمكن أن يظهر حسابك وتعليقك للجميع هناك. لا تُرسل التعليقات الأخرى تلقائيًا.",empty:"لا توجد تعليقات قابلة للمشاركة (200 حرف كحد أقصى).",button:"شارك هذا التعليق بإذن Google",privacy:"خصوصية يوتيوب والأذونات",loading:"جارٍ التحميل…",unavailable:"المشاركة غير متاحة مؤقتًا.",shared:"تم إرسال التعليق.",already:"تم إرسال التعليق من قبل.",denied:"لم يتم منح الإذن أو التحقق من الجلسة.",not_ready:"التعليق أو البث غير متاح للمشاركة.",not_live:"الدردشة المباشرة غير مفتوحة.",rejected:"رفض يوتيوب التعليق.",uncertain:"تعذر تأكيد الإرسال ولن يعاد تلقائيًا.",sent:"تم الإرسال",sending:"بانتظار التأكيد",stateRejected:"مرفوض"},
 ru:{heading:"Поделиться на YouTube со своего аккаунта",explain:"Только выбранный одобренный комментарий будет отправлен в текущий чат HalApp TV с вашего разрешения Google. Ваш аккаунт YouTube и комментарий могут быть публичными. Остальные комментарии автоматически не отправляются.",empty:"Нет одобренных комментариев (максимум 200 символов).",button:"Поделиться с разрешения Google",privacy:"Конфиденциальность и разрешения YouTube",loading:"Загрузка…",unavailable:"Публикация временно недоступна.",shared:"Комментарий отправлен на YouTube.",already:"Комментарий уже отправлен.",denied:"Нет разрешения Google или сеанс не подтвержден.",not_ready:"Комментарий или трансляция недоступны.",not_live:"Прямой чат HalApp TV закрыт.",rejected:"YouTube отклонил комментарий.",uncertain:"Отправка не подтверждена, автоматического повтора не будет.",sent:"Отправлено",sending:"Ожидает подтверждения",stateRejected:"Отклонено"}
} as const;
export default function YoutubeShare({videoId}:{videoId:string}){
 const lang=useAppLanguage(),t=labels[lang];
 const [items,setItems]=useState<Row[]>([]);
 const [loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[result,setResult]=useState("");
 useEffect(()=>{
  const url=new URL(window.location.href);
  const value=url.searchParams.get("yt_result");
  if(value){setResult(value);url.searchParams.delete("yt_result");window.history.replaceState(window.history.state,"",url);}
 },[]);
 useEffect(()=>{
  let ended=false,controller:AbortController|undefined;
  const refresh=async()=>{
   if(document.hidden)return;
   controller?.abort();const c=new AbortController();controller=c;
   try{const res=await fetch("/api/tv/youtube/mine",{cache:"no-store",signal:c.signal});
    if(!res.ok)throw new Error("unavailable");const json=await res.json();
    if(!ended&&!c.signal.aborted){setItems(json.items);setFailed(false);setLoading(false);}
   }catch{if(!ended&&!c.signal.aborted){setItems([]);setFailed(true);setLoading(false);}}
  };
  void refresh();const timer=window.setInterval(refresh,10000);
  window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{ended=true;controller?.abort();window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
 },[videoId]);
 const notices:Record<string,string>={shared:t.shared,already:t.already,denied:t.denied,not_ready:t.not_ready,not_live:t.not_live,rejected:t.rejected,uncertain:t.uncertain,unavailable:t.unavailable};
 return <div className="space-y-3 border-t border-white/10 p-4">
  <h3 className="font-bold text-[#edcf90]">{t.heading}</h3>
  <p className="text-xs leading-relaxed text-white/75">{t.explain}</p>
  <a className="text-xs underline text-emerald-100" href="/tv/youtube-privacy">{t.privacy}</a>
  {result&&notices[result]&&<p role="status" className="text-sm text-amber-100">{notices[result]}</p>}
  {loading?<p className="text-xs">{t.loading}</p>:failed?<p role="status" className="text-xs">{t.unavailable}</p>:!items.length?<p className="text-xs">{t.empty}</p>:<div className="max-h-72 overflow-y-auto space-y-2">
  {items.map(row=><article key={row.id} className="space-y-2 rounded-xl bg-white/5 p-3">
   <p className="break-words text-sm whitespace-pre-wrap">{row.body}</p>
   {row.state==="ready"?<form action="/api/tv/youtube/authorize" method="post"><input type="hidden" name="messageId" value={row.id}/><button type="submit" className="min-h-11 w-full rounded-lg bg-[#edcf90] px-3 font-bold text-[#123126] text-sm">{t.button}</button></form>:<p className="text-xs text-white/70">{row.state==="sent"?t.sent:row.state==="rejected"?t.stateRejected:row.state==="sending"?t.sending:t.uncertain}</p>}
  </article>)}
  </div>}
 </div>;
}
