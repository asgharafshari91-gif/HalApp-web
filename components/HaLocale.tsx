"use client"
import {createContext,useContext,useEffect,useState,type ReactNode} from "react"
import base from "./haWords.json"
const dictionary:Record<string,string>={...base,
"Tarım haberleri, piyasa analizi ve yayın akışı":"Agriculture news, market analysis and programme schedule|أخبار الزراعة وتحليل السوق وجدول البرامج|Новости сельского хозяйства, анализ рынка и программа передач",
"HalApp TV’yi aç":"Open HalApp TV|افتح HalApp TV|Открыть HalApp TV",
"Piyasa Zekâsı ve Belediye Hal Fiyatları":"Market Intelligence and Municipal Wholesale Prices|ذكاء السوق وأسعار الجملة البلدية|Аналитика рынка и муниципальные оптовые цены",
"Ürün ve şehir bazında ilan eğilimlerini, mevcut belediye hal bültenlerini ve toptan fiyatları inceleyin. Karşılaştırma yaparken ürün çeşidini, ölçü birimini ve verinin tarihini dikkate alın; ilan fiyatları gerçekleşen satış fiyatı değildir.":"Explore listing trends, available municipal bulletins and wholesale prices by product and city. Compare the variety, unit and date; asking prices are not completed sale prices.|اطّلع على اتجاهات الإعلانات والنشرات البلدية المتاحة وأسعار الجملة حسب المنتج والمدينة. راعِ الصنف والوحدة والتاريخ عند المقارنة؛ أسعار الإعلانات ليست أسعار صفقات مكتملة.|Изучайте объявления, доступные муниципальные бюллетени и оптовые цены по товарам и городам. Учитывайте сорт, единицу и дату: цены в объявлениях отличаются от цен заключённых сделок.",
"Hal Fiyatları":"Wholesale prices|أسعار الجملة|Оптовые цены",
"Akademi":"Guides|الأدلة|Руководства",
"ÖZEL LİSTEN":"YOUR SHORTLIST|قائمتك الخاصة|ВАША ПОДБОРКА",
"Yayında değil":"Not live|غير منشور|Не опубликовано",
"Tüm şehirler":"All cities|كل المدن|Все города",
"İlan bilgileri":"Listing information|معلومات الإعلان|Об объявлении",
"Takip ettiğin ilanlar, tek bir yerde.":"The listings you follow, all in one place.|الإعلانات التي تتابعها، في مكان واحد.|Все объявления, за которыми вы следите, в одном месте.",
"kayıtlı ilan":"saved listings|إعلانات محفوظة|сохранённых объявлений",
"yayında":"live|نشط|активных",
"Yayında":"Live|منشور|Опубликовано",
"şehir":"cities|مدن|городов",
"Favorileri filtrele":"Filter favourites|تصفية المفضلة|Фильтры избранного",
"Favorilerde ara":"Search favourites|البحث في المفضلة|Поиск в избранном",
"Ürün, şehir veya ilan no":"Product, city or listing number|المنتج أو المدينة أو رقم الإعلان|Товар, город или номер объявления",
"Aramayı temizle":"Clear search|مسح البحث|Очистить поиск",
"İlan türü":"Listing type|نوع الإعلان|Тип объявления",
"Sıralama":"Sort order|الترتيب|Сортировка",
"Son kaydedilen":"Recently saved|المحفوظة مؤخراً|Недавно сохранённые",
"En yeni ilanlar":"Newest listings|أحدث الإعلانات|Новые объявления",
"İlan karşılaştırması":"Listing comparison|مقارنة الإعلانات|Сравнение объявлений",
"KARŞILAŞTIR":"COMPARE|قارن|СРАВНЕНИЕ",
"Yan yana, daha net.":"A clearer view, side by side.|رؤية أوضح، جنباً إلى جنب.|Наглядное сравнение рядом.",
"Karşılaştırmayı kapat":"Close comparison|إغلاق المقارنة|Закрыть сравнение",
"SENİN SEÇİMLERİN":"YOUR PICKS|اختياراتك|ВАШ ВЫБОР",
"Kaydettiğin ilanlar":"Your saved listings|إعلاناتك المحفوظة|Сохранённые объявления",
"En fazla 3 ilanı karşılaştır":"Compare up to 3 listings|قارن حتى ٣ إعلانات|Сравните до 3 объявлений",
"İlanı incele":"View listing|عرض الإعلان|Смотреть объявление",
"İlan sahibi":"Listing owner|صاحب الإعلان|Автор объявления",
"Seçildi":"Selected|تم الاختيار|Выбрано",
"Karşılaştırılacak ilanlar":"Selected listings|الإعلانات المحددة|Выбранные объявления",
"Karşılaştırmadan çıkar":"Remove from comparison|إزالة من المقارنة|Убрать из сравнения",
"Seçimi temizle":"Clear selection|مسح الاختيار|Очистить выбор",
"Favorilerin seni bekliyor":"Your favourites are waiting|مفضلتك بانتظارك|Ваше избранное ждёт вас",
"Kaydettiğin ilanları görmek için hesabına giriş yap.":"Sign in to see your saved listings.|سجّل الدخول لرؤية إعلاناتك المحفوظة.|Войдите, чтобы увидеть сохранённые объявления.",
"Bu filtrede ilan bulunamadı":"No listings match these filters|لا إعلانات تطابق هذه الفلاتر|Нет объявлений с такими фильтрами",
"Farklı bir ürün veya şehir deneyebilir, filtreleri temizleyebilirsin.":"Try another product or city, or clear the filters.|جرّب منتجاً أو مدينة أخرى، أو امسح الفلاتر.|Попробуйте другой товар или город либо сбросьте фильтры.",
"Beğendiğin ilanları burada biriktir":"Keep your favourite listings here|اجمع إعلاناتك المفضلة هنا|Сохраняйте понравившиеся объявления здесь",
"Pazarda ilgini çeken ilanların kalbine dokun. Daha sonra buradan kolayca ulaş.":"Tap the heart on listings you like. Find them here whenever you need them.|اضغط على القلب في الإعلانات التي تعجبك، واعثر عليها هنا لاحقاً.|Нажмите на сердечко у понравившегося объявления, чтобы легко найти его здесь.",
"Bağlantını kontrol edip yeniden deneyebilirsin.":"Check your connection and try again.|تحقق من الاتصال وحاول مجدداً.|Проверьте соединение и попробуйте снова.",
"İşlem tamamlanamadı. Tekrar dene.":"Could not complete the action. Try again.|تعذر إتمام العملية. حاول مجدداً.|Не удалось выполнить действие. Попробуйте снова.",
"Yayın durumunu, ilgiyi ve kalan süreyi takip et.":"Track visibility, interest and expiry dates.|تابع النشر والاهتمام وتواريخ الانتهاء.|Следите за публикациями, интересом и сроками.",
"Fiyat, miktar ve konumu karşılaştırmak için en fazla üç ilan seç.":"Select up to three listings to compare price, quantity and location.|اختر حتى ثلاثة إعلانات لمقارنة السعر والكمية والموقع.|Сравните цену, объём и местоположение до трёх объявлений.",
"İlanları incele, tekliflerini yönet ve anlaşmalarını takip et.":"Browse listings, manage offers and track deals.|تصفح الإعلانات وأدر العروض وتابع الصفقات.|Смотрите объявления, управляйте предложениями и следите за сделками.",
"Yayın ve paketler":"Publishing and packages|النشر والباقات|Публикация и пакеты",
"Bu sayfada":"On this page|في هذه الصفحة|На этой странице",
"İlk ilanını oluştur":"Create your first listing|أنشئ إعلانك الأول|Создать первое объявление",
"Sonuç yok. Filtreleri temizle":"No results. Clear filters|لا نتائج. مسح الفلاتر|Нет результатов. Сбросить фильтры",
"En çok görüntülenen":"Most viewed|الأكثر مشاهدة|По просмотрам",
"Bitiş tarihi yakın":"Expiring soon|الأقرب للانتهاء|Скоро истекают",
"Karşılaştır":"Compare|قارن|Сравнить",
"Çıkar":"Remove|إزالة|Убрать",
"Ticaret merkezi":"Trade centre|مركز التجارة|Торговый центр",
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
