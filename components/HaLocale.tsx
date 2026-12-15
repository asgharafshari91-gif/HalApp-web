"use client"
import {createContext,useContext,useEffect,useState,type ReactNode} from "react"
import base from "./haWords.json"
const dictionary:Record<string,string>={...base,
"mesajlaşma":"chat contacts|تواصل|обращений",
"Giriş gerekli":"Sign in required|تسجيل الدخول مطلوب|Требуется вход",
"Pazarda ara":"Search market|ابحث في السوق|Поиск на рынке",
"← Geri":"← Back|رجوع|← Назад",
"Hakkımızda":"About us|من نحن|О нас",
"Premium üyelerden":"From Premium members|من الأعضاء المميزين|От участников Premium",
"Vitrin":"Showcase|واجهة العرض|Витрина",
"Öne çıkanlar":"Promoted listings|إعلانات مروّجة|Продвигаемые объявления",
"Bugün":"Today|اليوم|Сегодня",
"Vitrin Plus":"Showcase Plus|واجهة العرض بلس|Витрина Плюс",
"İhracat":"Export|تصدير|Экспорт",
"Soğuk Zincir":"Cold chain|سلسلة التبريد|Холодовая цепь",
"Nakliye":"Delivery|نقل|Доставка",
"Fiyat sor":"Ask for price|اطلب السعر|Уточнить цену",
"Yeni ilan":"New listing|إعلان جديد|Новое объявление",
"Şimdi":"Now|الآن|Сейчас",
"Detay":"Details|التفاصيل|Подробнее",
"Mesaj":"Chat|رسالة|Написать"
}
const names={tr:"Türkçe",en:"English",ar:"العربية",ru:"Русский"}
type Locale=keyof typeof names
const Lang=createContext<Locale>("tr")
export function useAppLanguage(){return useContext(Lang)}
export function HaWord({label}:{label:string}){
 const lang=useContext(Lang)
 if(lang==="tr")return <>{label}</>
 const text=(dictionary as Record<string,string>)[label]?.split("|")[{en:0,ar:1,ru:2}[lang]]
 return <>{text||label}</>
}
export function HaLocale({children}:{children:ReactNode}){
 const [lang,set]=useState<Locale>("tr")
 useEffect(()=>{
 const read=()=>{try{const l=localStorage.getItem("halapp.lang");set(l&&Object.hasOwn(names,l)?l as Locale:"tr")}catch{}}
 read();window.addEventListener("storage",read);window.addEventListener("pageshow",read)
 return ()=>{window.removeEventListener("storage",read);window.removeEventListener("pageshow",read)}
 },[])
 useEffect(()=>{const root=document.documentElement;root.lang=lang;root.dir=lang==="ar"?"rtl":"ltr"},[lang])
 return <Lang.Provider value={lang}>
 <div className="mx-auto flex max-w-6xl justify-end px-4 py-1">
 <select aria-label="Dil / Language / اللغة / Язык" className="rounded-lg border border-emerald-700/20 bg-white px-3 py-1.5 text-sm font-medium text-emerald-900 dark:bg-zinc-900 dark:text-emerald-100" value={lang} onChange={e=>{const value=e.target.value as Locale;set(value);try{localStorage.setItem("halapp.lang",value)}catch{}}}>
 {Object.entries(names).map(([id,title])=><option key={id} value={id}>{title}</option>)}
 </select></div>{children}</Lang.Provider>
}

export function useHaLabel(){
 const lang=useContext(Lang)
 return (label:string)=>lang==="tr"?label:((dictionary as Record<string,string>)[label]?.split("|")[{en:0,ar:1,ru:2}[lang]]||label)
}
