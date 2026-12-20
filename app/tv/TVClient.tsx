"use client";

import { useState } from "react";
import TVChat from "./TVChat";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Clock3, Globe2, Mic2, Play, Radio, Sprout, TrendingUp, Tv, Users, Youtube } from "lucide-react";
import { useAppLanguage } from "@/components/HaLocale";
import { OFFICIAL_SOCIAL_PROFILES } from "@/lib/seo";

const CHANNEL = "UCquk0185KqL-5oKUOMyorRQ";
const LIVE_URL = "https://www.youtube.com/channel/" + CHANNEL + "/live";
const ANNOUNCEMENT = "https://www.youtube.com/post/UgkxiyL6E58PQbAMMOJKoiuKvi01eMpJzmZn";
const times = ["07:00", "09:00", "12:00", "14:00", "17:00", "20:00", "22:00", "00:00–07:00"];
const icons = [Sprout, TrendingUp, Radio, Globe2, TrendingUp, Mic2, Clock3, Tv];
const copy = {
 tr: {
  tagline:"Tarımın, piyasanın ve ticaretin ekranı.",
  intro:"Türkiye’den dünya pazarlarına; üreticiler, tüccarlar, ihracatçılar ve ithalatçılar için haberler, analizler ve sektör sohbetleri.",
  open:"Herkese açık · Ücretsiz · Üyeliksiz",
  status:"Yayın hazırlıkları",
  watch:"Oynatıcıyı aç",
  privacy:"Oynatıcıyı açtığınızda YouTube ile bağlantı kurulur. Aktif yayın yoksa video kullanılamayabilir.",
  player:"HalApp TV YouTube oynatıcısı",
  unavailable:"Yayın başlamadıysa YouTube oynatıcısı görüntü vermeyebilir. Resmi kanaldan güncel durumu kontrol edebilirsiniz.",
  channel:"YouTube kanalımız", live:"YouTube’da yayını kontrol et", heading:"Planlanan günlük yayın akışı",
  timezone:"Türkiye saati (UTC+3)", scheduleNote:"Bu saatler hazırlık aşamasındaki yayın planıdır; kesin yayın tarihleri ve konuklar duyurulacaktır. 7/24 yayın hedefleniyor, henüz başlamadı.",
  programs:["Günaydın Tarım","Hal ve Piyasa Gündemi","Tarım Haberleri","Dünya İhracat ve İthalat Gündemi","Canlı Piyasa Analizi","Tarım Masası","Günün Özeti","Haber tekrarları ve piyasa ekranı"],
  summaries:["Güne tarım sektöründeki önemli gelişmelerle başlangıç.","Toptancı halleri, ürün hareketleri ve piyasa gündemi.","Tarım sektöründen haberler ve önemli duyurular.","Uluslararası meyve-sebze ticareti ve gelişmeler.","Piyasa verileri ve uzman değerlendirmeleri.","Sektör uzmanlarıyla görüşmeler ve tartışmalar.","Günün öne çıkan gelişmeleri.","Gece yayın kuşağı."],
  topics:"Ekranda neler olacak?", news:"Tarım haberleri", markets:"Hal ve piyasa", trade:"Küresel ticaret", talk:"Uzman görüşleri",
  announcement:"İlk duyurumuz", announcementBody:"HalApp TV’nin hazırlık çalışmalarını resmi YouTube kanalından takip edin.", viewAnnouncement:"Duyuruyu görüntüle", marketLink:"HalApp pazarı"
 },
 en: {
  tagline:"The home of agriculture, markets and trade.",
  intro:"News, insights and industry conversations for growers, wholesalers, exporters and importers, from Türkiye to global markets.",
  open:"Public · Free · No account needed", status:"Preparing to launch", watch:"Open player",
  privacy:"Opening the player connects to YouTube. If no broadcast is active, the video may be unavailable.", player:"HalApp TV YouTube player",
  unavailable:"The player may be unavailable before broadcasting begins. Check the official channel for the latest status.",
  channel:"Our YouTube channel", live:"Check broadcast on YouTube", heading:"Planned daily schedule", timezone:"Türkiye time (UTC+3)",
  scheduleNote:"These are proposed programme times. Confirmed dates and guests will be announced. 24/7 broadcasting is planned but has not yet begun.",
  programs:["Good Morning Agriculture","Wholesale & Market Agenda","Agriculture News","Global Export & Import Agenda","Live Market Analysis","The Agriculture Roundtable","Day in Review","News replays and market screen"],
  summaries:["Start the day with major agricultural developments.","Wholesale markets, produce activity and market developments.","Agriculture news and important announcements.","International fresh-produce trade and developments.","Market data and expert perspectives.","Interviews and discussions with industry experts.","The day's key developments.","Overnight programming."],
  topics:"What to expect", news:"Agriculture news", markets:"Wholesale markets", trade:"Global trade", talk:"Expert insights",
  announcement:"Our first announcement", announcementBody:"Follow the HalApp TV launch preparations on our official YouTube channel.", viewAnnouncement:"View announcement", marketLink:"HalApp marketplace"
 },
 ar: {
  tagline:"شاشة الزراعة والأسواق والتجارة.",
  intro:"أخبار وتحليلات وحوارات للمنتجين وتجار الجملة والمصدرين والمستوردين من تركيا إلى الأسواق العالمية.",
  open:"متاح للجميع · مجانًا · دون حساب", status:"التحضير للإطلاق", watch:"فتح المشغل",
  privacy:"عند فتح المشغل سيتم الاتصال بيوتيوب. قد لا يتوفر الفيديو إن لم يكن هناك بث.", player:"مشغل HalApp TV على يوتيوب",
  unavailable:"قد لا يعمل المشغل قبل بدء البث. تحقق من القناة الرسمية لمعرفة آخر المستجدات.",
  channel:"قناتنا على يوتيوب", live:"التحقق من البث على يوتيوب", heading:"جدول البرامج اليومي المخطط", timezone:"بتوقيت تركيا (UTC+3)",
  scheduleNote:"هذه مواعيد مقترحة؛ ستُعلن المواعيد المؤكدة والضيوف لاحقًا. البث على مدار الساعة هدف مستقبلي ولم يبدأ بعد.",
  programs:["صباح الزراعة","أجندة أسواق الجملة","أخبار الزراعة","أجندة التصدير والاستيراد العالمية","تحليل السوق المباشر","طاولة الزراعة","ملخص اليوم","إعادة الأخبار وشاشة السوق"],
  summaries:["أبرز التطورات الزراعية في بداية اليوم.","أسواق الجملة وحركة المنتجات.","الأخبار والإعلانات المهمة.","التجارة الدولية للمنتجات الطازجة.","بيانات السوق وآراء الخبراء.","حوارات ومناقشات مع الخبراء.","أبرز أحداث اليوم.","البرامج الليلية."],
  topics:"ماذا ستشاهد؟", news:"أخبار الزراعة", markets:"أسواق الجملة", trade:"التجارة العالمية", talk:"آراء الخبراء",
  announcement:"إعلاننا الأول", announcementBody:"تابع التحضير لإطلاق HalApp TV على قناتنا الرسمية.", viewAnnouncement:"عرض الإعلان", marketLink:"سوق HalApp"
 },
 ru: {
  tagline:"Экран сельского хозяйства, рынков и торговли.",
  intro:"Новости, аналитика и отраслевые беседы для производителей, оптовиков, экспортёров и импортёров — от Турции до мировых рынков.",
  open:"Открыто всем · Бесплатно · Без регистрации", status:"Подготовка к запуску", watch:"Открыть плеер",
  privacy:"При открытии плеера устанавливается соединение с YouTube. Если эфир не начался, видео может быть недоступно.", player:"Плеер HalApp TV на YouTube",
  unavailable:"До начала вещания плеер может быть недоступен. Актуальное состояние проверьте на официальном канале.",
  channel:"Наш канал YouTube", live:"Проверить эфир на YouTube", heading:"Планируемая ежедневная программа", timezone:"Время Турции (UTC+3)",
  scheduleNote:"Это предварительное расписание. Подтверждённые даты и гости будут объявлены позже. Круглосуточное вещание запланировано, но ещё не началось.",
  programs:["Доброе утро, агробизнес","Оптовые рынки","Новости сельского хозяйства","Мировой экспорт и импорт","Анализ рынка в прямом эфире","Аграрный круглый стол","Итоги дня","Повторы новостей и обзор рынка"],
  summaries:["Главные события сельского хозяйства в начале дня.","Оптовая торговля, товары и рынки.","Новости и важные объявления.","Международная торговля свежей продукцией.","Данные рынка и мнения экспертов.","Интервью и дискуссии с экспертами.","Главные события дня.","Ночные программы."],
  topics:"Что будет в эфире", news:"Новости агросектора", markets:"Оптовые рынки", trade:"Мировая торговля", talk:"Мнения экспертов",
  announcement:"Наше первое объявление", announcementBody:"Следите за подготовкой HalApp TV к запуску на официальном канале.", viewAnnouncement:"Посмотреть объявление", marketLink:"Рынок HalApp"
 }
} as const;

export default function TVClient({videoId}: {videoId?:string}) {
 const lang = useAppLanguage();
 const t = copy[lang] || copy.tr;
 const [activated, setActivated] = useState(false);
 const playerUrl = videoId
   ? "https://www.youtube-nocookie.com/embed/" + videoId + "?autoplay=1&rel=0&playsinline=1&controls=1"
   : "https://www.youtube.com/embed/live_stream?channel=" + CHANNEL + "&autoplay=1&rel=0&playsinline=1&controls=1";
 const topics = [[Sprout,t.news],[TrendingUp,t.markets],[Globe2,t.trade],[Users,t.talk]] as const;
 return (
 <div dir={lang==="ar"?"rtl":undefined} className="mx-auto min-w-0 max-w-6xl space-y-5 sm:space-y-9">
  <section className="min-w-0 overflow-hidden rounded-[22px] border border-emerald-900/20 bg-[#0a2521] text-white shadow-[0_18px_50px_-24px_#102f2a90] sm:rounded-[28px]">
   <div className="grid min-w-0 gap-3 px-3.5 pb-3.5 pt-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-7 sm:pb-5 sm:pt-7">
    <div className="min-w-0">
     <p className="flex flex-wrap items-center gap-2 text-xs font-semibold leading-relaxed text-emerald-200"><Tv size={17} className="shrink-0" aria-hidden/> {t.open}</p>
     <h1 className="mt-2 text-[clamp(1.75rem,6.5vw,2.5rem)] font-black leading-tight tracking-tight">HalApp <span className="text-[#eacc8c]">TV</span></h1>
     <p className="mt-1 text-base font-semibold text-emerald-100 sm:text-xl">{t.tagline}</p>
     <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/70 sm:text-base">{t.intro}</p>
    </div>
    {!videoId && <span className="flex w-fit max-w-full items-center gap-2 rounded-full border border-amber-200/30 bg-amber-200/10 px-3 py-1.5 text-xs font-bold text-amber-100"><span className="h-2 w-2 rounded-full bg-amber-200"/>{t.status}</span>}
   </div>
   <div className="grid min-w-0 gap-3 px-2 pb-2 sm:gap-4 sm:px-5 sm:pb-5 lg:grid-cols-[minmax(0,1fr)_minmax(270px,340px)] xl:gap-5">
   <div className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-black">
    <div className="relative mx-auto aspect-video w-full overflow-hidden bg-black" style={{maxWidth:"min(100%, calc(76svh * 1.7777778))"}}>
     {activated ? <iframe title={t.player} src={playerUrl} className="absolute inset-0 h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/> :
     <button
      type="button"
      aria-label={t.watch}
      className="group absolute inset-0 block h-full w-full overflow-hidden text-center focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#edcf90]"
      onClick={()=>setActivated(true)}
     >
      <img src="/tv/halapp-tv-poster.webp" alt="" width={1280} height={720} className="absolute inset-0 h-full w-full object-contain" fetchPriority="high"/>
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"/>
      <span className="absolute inset-x-0 bottom-0 flex justify-center p-2 sm:p-5">
       <span className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-[#edcf90] px-4 py-2 text-sm font-extrabold leading-tight text-[#102d25] shadow-lg group-hover:bg-amber-100 sm:text-base"><Play size={19} fill="currentColor" className="shrink-0" aria-hidden/>{t.watch}</span>
      </span>
     </button>}
    </div>
   <div className="space-y-3 px-3 py-3 sm:px-5 sm:py-4">
    <p className="text-xs leading-relaxed text-white/70">{activated?t.unavailable:t.privacy}</p>
    <div className="grid min-w-0 gap-2 min-[480px]:grid-cols-2 sm:gap-2.5">
     <a href={OFFICIAL_SOCIAL_PROFILES.youtube} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-white/10 px-2.5 py-2.5 text-center text-sm font-bold leading-snug text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#edcf90]"><Youtube size={18} className="shrink-0" aria-hidden/><span className="min-w-0 break-words">{t.channel}</span><ArrowUpRight size={15} className="shrink-0" aria-hidden/></a>
     <a href={LIVE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-white/20 px-2.5 py-2.5 text-center text-sm font-semibold leading-snug text-emerald-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#edcf90]"><span className="min-w-0 break-words">{t.live}</span><ArrowUpRight size={15} className="shrink-0" aria-hidden/></a>
    </div>
   </div>
   </div>
   <TVChat videoId={videoId}/>
   </div>
  </section>
  <section aria-labelledby="schedule-title" className="min-w-0 rounded-[22px] border border-emerald-900/10 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-white/5 sm:rounded-[26px] sm:p-7">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <h2 id="schedule-title" className="flex min-w-0 items-center gap-2 text-xl font-black leading-tight tracking-tight text-emerald-950 dark:text-white sm:text-2xl"><CalendarClock size={25} className="shrink-0 text-emerald-600" aria-hidden/>{t.heading}</h2>
    <span className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100">{t.timezone}</span>
   </div>
   <p className="mt-3 max-w-4xl text-sm leading-relaxed text-zinc-600 dark:text-white/70">{t.scheduleNote}</p>
   <ol className="mt-5 divide-y divide-emerald-900/10 dark:divide-white/10">
    {times.map((time,i)=>{const Icon=icons[i];return <li key={time} className="grid min-w-0 grid-cols-1 gap-1.5 py-3.5 min-[400px]:grid-cols-[82px_minmax(0,1fr)] min-[400px]:gap-3 sm:grid-cols-[115px_42px_minmax(0,1fr)] sm:items-center sm:py-4">
     <span dir="ltr" className="w-fit rounded-lg bg-emerald-50 px-2 py-1 text-xs font-extrabold tabular-nums text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 sm:bg-transparent sm:px-0 sm:text-sm sm:dark:bg-transparent">{time}</span>
     <span className="hidden h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 sm:flex"><Icon size={20} aria-hidden/></span>
     <div className="min-w-0"><h3 className="font-bold text-zinc-950 dark:text-white">{t.programs[i]}</h3><p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-white/65">{t.summaries[i]}</p></div>
    </li>})}
   </ol>
  </section>
  <section aria-labelledby="topics-title">
   <h2 id="topics-title" className="text-2xl font-black tracking-tight">{t.topics}</h2>
   <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:grid-cols-4 sm:gap-3">
    {topics.map(([Icon,label])=><div key={label} className="flex min-h-24 min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-emerald-900/10 bg-white p-3 dark:border-white/10 dark:bg-white/5 sm:min-h-28 sm:p-4"><Icon className="text-emerald-700 dark:text-emerald-300" size={27} aria-hidden/><span className="break-words text-sm font-bold leading-snug sm:text-base">{label}</span></div>)}
   </div>
  </section>
  <section className="flex flex-wrap items-center justify-between gap-5 rounded-[24px] border border-emerald-900/10 bg-emerald-50 p-5 dark:border-white/10 dark:bg-emerald-950/50 sm:p-7">
   <div><h2 className="text-xl font-extrabold">{t.announcement}</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-700 dark:text-white/70">{t.announcementBody}</p></div>
   <div className="flex flex-wrap gap-3"><a href={ANNOUNCEMENT} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700">{t.viewAnnouncement}<ArrowUpRight size={16} aria-hidden/></a><Link href="/pazar" className="inline-flex items-center rounded-xl border border-emerald-700/30 px-4 py-3 text-sm font-bold text-emerald-900 dark:text-emerald-100">{t.marketLink}</Link></div>
  </section>
 </div>
 );
}
