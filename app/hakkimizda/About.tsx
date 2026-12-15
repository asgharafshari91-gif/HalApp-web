"use client"
import Link from "next/link"
import {useAppLanguage,HaWord} from "@/components/HaLocale"
import {PLAY_STORE} from "@/lib/play-store"
import {ArrowUpRight, Sprout, MessagesSquare, BarChart3} from "lucide-react"

const copy={
tr:["Türkiye’nin Dijital Toptancı Hali","Bir kasa elma bahçeden çıktığında üç soru önem kazanır. Kim alıyor? Hangi şehirde? Hangi fiyata?","HalApp’ı kim geliştirdi?","Asghar Afshari, HalApp’ı Lister Makine Endüstri Sanayi ve Ticaret Ltd. Şti. çatısı altında geliştirdi. Soğuk hava depolarında ve meyve ticaretinde edindiğimiz deneyim, üreticiyle alıcının aynı ürün hakkında doğrudan konuşabileceği bir pazar kurma fikrine dönüştü.","Ürününü göster","Çeşit, miktar, konum ve fotoğraflarla ürününü alıcılara tanıt.","Piyasayı takip et","İlan fiyatlarını ve belediyelerin hal fiyatlarını karşılaştır. İlan fiyatı, gerçekleşen satıştan farklı olabilir.","Doğrudan görüş","Kalite, teslim ve ödeme koşullarını ilan sahibiyle netleştir.","Pazarı keşfet"],
en:["Türkiye’s digital wholesale market","When a crate of apples leaves the orchard, three questions matter. Who is buying? In which city? At what price?","Who built HalApp?","Asghar Afshari developed HalApp at Lister Makine Endüstri Sanayi ve Ticaret Ltd. Şti. Our experience in cold storage and fruit trading inspired a market where growers and buyers can talk directly about the same lot.","Show your produce","Share variety, volume, location and photos with buyers.","Follow the market","Compare asking prices and municipal wholesale prices. Actual sale prices may differ.","Talk directly","Discuss quality, delivery and payment with the person who posted the listing.","Explore the market"],
ar:["سوق الجملة الرقمي في تركيا","عندما يخرج صندوق تفاح من البستان، تبرز ثلاثة أسئلة. من يشتري؟ في أي مدينة؟ وبأي سعر؟","من طوّر HalApp؟","طوّر أصغر أفشاري HalApp في شركة Lister Makine Endüstri Sanayi ve Ticaret Ltd. Şti. من خبرتنا في التخزين المبرد وتجارة الفاكهة جاءت فكرة سوق يتواصل فيه المزارعون والمشترون مباشرةً.","اعرض منتجاتك","شارك الصنف والكمية والموقع والصور مع المشترين.","تابع السوق","قارن أسعار الإعلانات بأسعار أسواق الجملة البلدية. قد يختلف سعر البيع الفعلي.","تواصل مباشرةً","ناقش الجودة والتسليم والدفع مع صاحب الإعلان.","اكتشف السوق"],
ru:["Цифровой оптовый рынок Турции","Когда ящик яблок покидает сад, важны три вопроса. Кто покупает? В каком городе? По какой цене?","Кто создал HalApp?","Асгар Афшари разработал HalApp в компании Lister Makine Endüstri Sanayi ve Ticaret Ltd. Şti. Опыт хранения и торговли фруктами вдохновил нас создать площадку для прямого общения производителей и покупателей.","Покажите товар","Укажите сорт, объём, место и добавьте фотографии.","Следите за рынком","Сравните цены объявлений с ценами муниципальных оптовых рынков. Цена сделки может отличаться.","Общайтесь напрямую","Обсудите качество, доставку и оплату с автором объявления.","Перейти на рынок"]
}
export default function About(){
 const t=copy[useAppLanguage()]
 return <article>
 <header className="relative isolate overflow-hidden rounded-[32px] bg-[#062f26] p-7 text-white sm:p-14">
 <Sprout aria-hidden size={460} className="absolute -right-20 -top-20 -z-10 -rotate-12 text-[#cded99]/10"/>
 <div className="flex items-center gap-3 font-bold tracking-widest text-[#eed598]"><img width="48" height="48" className="rounded-xl border border-[#ebca79]" src="/android-chrome-192x192.png" alt="HalApp"/> LİSTER · <HaWord label="Hakkımızda"/></div>
 <h1 className="my-6 max-w-2xl text-4xl font-bold tracking-tight sm:text-6xl">{t[0]}</h1>
 <p className="max-w-lg text-lg leading-relaxed text-emerald-50">{t[1]}</p>
 <Link href="/pazar" className="mt-8 inline-flex items-center gap-3 rounded-full bg-[#daf3aa] px-6 py-3 font-bold text-emerald-950">{t[10]} <ArrowUpRight size={19}/></Link>
 </header>
 <section className="my-12 grid gap-6 px-3 md:grid-cols-3"><h2 className="text-3xl font-bold tracking-tight">{t[2]}</h2><p className="text-lg leading-relaxed md:col-span-2">{t[3]}</p></section>
 <section className="grid gap-4 md:grid-cols-3">{[Sprout,BarChart3,MessagesSquare].map((Icon,i)=><div key={i} className="rounded-3xl border border-emerald-700/20 bg-emerald-500/5 p-6"><Icon className="text-emerald-600"/><h2 className="mb-2 mt-5 text-xl font-bold">{t[4+i*2]}</h2><p>{t[5+i*2]}</p></div>)}</section>
 <div className="mt-8 flex flex-wrap justify-center gap-6 font-bold"><a href={PLAY_STORE}>Google Play ↗</a><Link href="/support"><HaWord label="Destek"/> ↗</Link><a href="https://lister.com.tr">Lister ↗</a></div>
 </article>
}
