type R = Record<string, any>;
const lex: Record<string, string> = {
  deadline:
    "Son yanıt (İstanbul)|Respond by (Istanbul)|Срок ответа (Стамбул)|آخر موعد (إسطنبول)",
  expired: "Süre doldu|Expired|Срок истёк|انتهت المهلة",
  energy:
    "Dönem tüketimi (kWh)|Period energy (kWh)|Энергия (кВт·ч)|الطاقة (kWh)",
  cost: "Dönem gideri (TL)|Period cost (TRY)|Расходы (TRY)|التكلفة (ليرة)",
  print: "İşlem özeti · PDF|Summary · PDF|Сводка · PDF|ملخص · PDF",
  hub: "Ticaret merkezi|Trade desk|Центр торговли|مركز التجارة",
  items: "İlanlar|Listings|Объявления|الإعلانات",
  rooms: "Depolar|Storage|Склады|المخازن",
  deals: "İşlemlerim|My deals|Мои сделки|صفقاتي",
  control: "Yönetim|Admin|Управление|الإدارة",
  offer: "Teklif ver|Make offer|Предложить цену|قدّم عرضا",
  counter: "Karşı teklif|Counteroffer|Встречная цена|عرض مقابل",
  accept: "Kabul et|Accept|Принять|قبول",
  decline: "Reddet|Decline|Отклонить|رفض",
  cancel: "Geri çek|Withdraw|Отозвать|سحب",
  ready: "Hazır|Ready|Готово|جاهز",
  complete:
    "Teslimi onayla|Confirm receipt|Подтвердить получение|تأكيد الاستلام",
  completed: "Tamamlandı|Completed|Завершено|مكتمل",
  pending: "Yanıt bekleniyor|Pending|Ожидает|قيد الانتظار",
  accepted: "Anlaşıldı|Accepted|Принято|مقبول",
  declined: "Reddedildi|Declined|Отклонено|مرفوض",
  cancelled: "İptal|Cancelled|Отменено|ملغى",
  dispute: "İtiraz|Dispute|Спор|اعتراض",
  rate: "Puanla|Rate|Оценить|تقييم",
  resolve: "Tamamlandı olarak kapat|Close as completed|Завершить|إغلاق كمكتمل",
  void: "İptalle kapat|Close as cancelled|Отменить|إلغاء الصفقة",
  create: "Depo ekle|Add room|Добавить камеру|إضافة مخزن",
  reserve: "Rezervasyon iste|Request booking|Заявка на бронь|طلب حجز",
  measure:
    "Stok ve ölçüm gir|Record stock & readings|Ввести данные|تسجيل المخزون والقياسات",
  toggle: "Yayını değiştir|Toggle visibility|Изменить видимость|تغيير الظهور",
  qty: "Miktar|Quantity|Количество|الكمية",
  price: "Birim fiyatı|Unit price|Цена за единицу|سعر الوحدة",
  note: "Not|Note|Заметка|ملاحظة",
  reason:
    "Gerekçe (en az 5 karakter)|Reason (5+ characters)|Причина (от 5 знаков)|السبب (٥ أحرف على الأقل)",
  currency: "Para birimi|Currency|Валюта|العملة",
  stars: "Puan|Rating|Оценка|التقييم",
  title: "Depo ve oda adı|Facility & room|Склад и камера|المخزن والغرفة",
  city: "Şehir|City|Город|المدينة",
  district: "İlçe|District|Район|المنطقة",
  capacity:
    "Kiralanabilir kapasite (ton)|Rentable capacity (t)|Доступная ёмкость (т)|السعة المتاحة (طن)",
  rentRate: "TL / ton / gün|TRY / t / day|TRY / т / день|ليرة / طن / يوم",
  ca: "Kontrollü atmosfer|Controlled atmosphere|Регулируемая атмосфера|جو متحكم فيه",
  product: "Ürün|Product|Продукт|المنتج",
  temp: "Sıcaklık °C|Temperature °C|Температура °C|الحرارة °C",
  rh: "Nem %|Humidity %|Влажность %|الرطوبة ٪",
  mine: "Benim|Mine|Моё|خاص بي",
  verified:
    "Kimlik doğrulandı|Identity verified|Личность подтверждена|هوية موثقة",
  buyer: "Alıcıyım|Buying|Покупаю|مشتري",
  seller: "Satıcıyım|Selling|Продаю|بائع",
  search: "Ara|Search|Поиск|بحث",
  empty:
    "Bu seçimde kayıt yok.|No matching records.|Нет записей.|لا توجد نتائج.",
  save: "Onayla|Confirm|Подтвердить|تأكيد",
  back: "Geri|Back|Назад|رجوع",
  next: "Sonraki|Next|Далее|التالي",
  start: "Giriş|Start|Начало|البداية",
  end: "Çıkış (hariç)|End (exclusive)|Конец (искл.)|النهاية غير مشمولة",
  closed: "Yayında değil|Hidden|Скрыто|مخفي",
  available: "Uygun|Available|Доступно|متاح",
  history: "Geçmiş|History|История|السجل",
  yourTurn: "Yanıt sırası sende|Your turn|Ваш ответ|دورك",
  noPay:
    "Teklifi onaylamak para transferi yapmaz. HalApp üyelik hesabına ürün veya depo bedeli gönderme.|No funds move here. Never pay for goods or storage to the HalApp subscription account.|Деньги не переводятся. Не оплачивайте товар или склад на счёт подписки HalApp.|لا يتم تحويل أموال. لا تدفع ثمن البضائع أو التخزين لحساب اشتراك HalApp.",
  limited:
    "İşlem için kimlik doğrulaması gerekli.|Verify your identity to transact.|Подтвердите личность для сделок.|وثق هويتك لإجراء المعاملات.",
  retry:
    "İşlem yapılamadı. Tarih, miktar, yetki ve güncel durumu kontrol et.|Check dates, quantity, access and current status.|Проверьте даты, объём, доступ и статус.|تحقق من التواريخ والكمية والصلاحية والحالة.",
  done: "Kaydedildi|Saved|Сохранено|تم الحفظ",
  rentInfo:
    "Görünen kapasiteden yalnız onaylı rezervasyonlar düşülür. Ölçümler özel kayıttır. İşletmeden fiziki boşluğu teyit et.|Availability deducts confirmed bookings only. Readings are private. Confirm physical space with the owner.|Учтена только подтверждённая бронь. Измерения закрыты. Уточните место у владельца.|تخصم الحجوزات المؤكدة فقط. القياسات خاصة. تحقق من المساحة مع المالك.",
  score: "Karşı taraf|Partner|Партнёр|الطرف الآخر",
  near: "Harita|Map|Карта|الخريطة",
  daily: "Günlük|Daily|В день|يومي",
  go: "İlanı aç|Open listing|Открыть|افتح الإعلان",
  total: "Toplam|Total|Итого|المجموع",
  configure: "Ayar|Setting|Настройка|الإعداد",
  wire: "Havale|Transfer|Перевод|حوالة",
};
export function render(x: R, admin: R | null, tab: string, lang: string) {
  const i = Math.max(0, ["tr", "en", "ru", "ar"].indexOf(lang)),
    t = (k: string) => lex[k]?.split("|")[i] || k;
  const field = (
    key: string,
    label = key,
    type = "text",
    options: string[] = [],
  ) => ({ key, label: t(label), type, options });
  const act = (
    cmd: string,
    fields: R[] = [],
    label = t(cmd),
    preset: R = {},
  ) => ({ cmd, label, fields, preset });
  const note = field("note", "note", "optional"),
    reason = field("note", "reason"),
    money = field("price", "price", "number"),
    qty = field("qty", "qty", "number");
  const fmt = (n: number) =>
    Number(n).toLocaleString(["tr-TR", "en-GB", "ru-RU", "ar"][i], {
      maximumFractionDigits: 3,
    });
  const date = (ts: string) =>
    new Date(ts).toLocaleString(["tr-TR", "en-GB", "ru-RU", "ar"][i], {
      timeZone: "Europe/Istanbul",
      dateStyle: "short",
      timeStyle: "short",
    });
  const buttons: R[] = [],
    cards: R[] = [];
  const can = x.verified,
    items = x[tab] || [];
  if (tab === "items")
    for (const r of items)
      cards.push({
        id: r.id,
        title: r.title || "—",
        tag: r.own ? t("mine") : r.verified ? t("verified") : "",
        lines: [
          r.city,
          r.price ? fmt(r.price) + " TRY / " + r.unit : "—",
          r.score ? "★ " + r.score : "",
        ].filter(Boolean),
        link: "/pazar/" + r.id,
        actions:
          can && x.config.offers === "on" && !r.own && r.verified && r.unit
            ? [
                act("offer", [
                  field("qty", t("qty") + " · " + r.unit, "number"),
                  money,
                  field("currency", "currency", "select", [
                    "TRY",
                    "EUR",
                    "USD",
                    "INR",
                    "AED",
                    "GBP",
                    "RUB",
                  ]),
                  note,
                ]),
              ]
            : [],
      });
  if (tab === "rooms") {
    if (can && x.config.rent === "on")
      buttons.push(
        act("create", [
          field("title"),
          field("city"),
          field("district"),
          field("qty", "capacity", "number"),
          field("price", "rentRate", "number"),
          field("ca", "ca", "check"),
        ]),
      );
    for (const r of items)
      cards.push({
        id: r.id,
        title: r.title,
        tag: !r.active ? t("closed") : r.own ? t("mine") : t("verified"),
        lines: [
          r.city + " · " + r.district + (r.ca ? " · " + t("ca") : ""),
          t("available") +
            " · " +
            fmt(r.available) +
            " / " +
            fmt(r.capacity) +
            " t",
          fmt(r.rate) + " " + t("rentRate"),
        ],
        link:
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent([r.title, r.district, r.city].join(" ")),
        history: (r.readings || []).map((v: R) =>
          [
            date(v.ts),
            v.product,
            v.stock + " t",
            v.temp + " °C",
            v.rh + "%",
            v.co2 != null ? "CO₂ " + fmt(v.co2) + "%" : "",
            v.o2 != null ? "O₂ " + fmt(v.o2) + "%" : "",
            v.kwh != null ? fmt(v.kwh) + " kWh" : "",
            v.cost != null ? fmt(v.cost) + " TRY" : "",
            v.cost != null && v.stock > 0
              ? fmt(v.cost / v.stock) + " TRY/t"
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
        actions: !can
          ? []
          : r.own
            ? [
                act("measure", [
                  field("title", "product"),
                  field("qty", t("qty") + " · t", "number"),
                  field("temp", "temp", "number"),
                  field("rh", "rh", "number"),
                  field("co2", "CO₂ %", "optional"),
                  field("o2", "O₂ %", "optional"),
                  field("kwh", "energy", "optional"),
                  field("cost", "cost", "optional"),
                ]),
                act("toggle"),
              ]
            : r.available > 0 && x.config.rent === "on"
              ? [
                  act(
                    "reserve",
                    [field("qty", t("qty") + " · t", "number"), note],
                    t("reserve"),
                    { start: x.start, end: x.end },
                  ),
                ]
              : [],
      });
  }
  if (tab === "deals")
    for (let r of items) {
      if (
        r.state === "pending" &&
        r.deadline &&
        Date.parse(r.deadline) <= Date.now()
      )
        r = { ...r, state: "expired" };
      const actions: R[] = [];
      if (r.state === "pending")
        actions.push(
          ...(r.mine
            ? [act("cancel")]
            : [
                act("accept"),
                act("counter", [
                  field("price", t("price") + " · " + r.currency, "number"),
                  note,
                ]),
                act("decline"),
              ]),
        );
      if (r.state === "accepted" && !r.buying) actions.push(act("ready"));
      if (
        r.state === "ready" &&
        r.buying &&
        (!r.room ||
          new Date().toLocaleDateString("sv-SE", {
            timeZone: "Europe/Istanbul",
          }) >= r.ends)
      )
        actions.push(act("complete"));
      if (["accepted", "ready"].includes(r.state))
        actions.push(act("dispute", [reason]));
      if (r.state === "completed" && !r.stars)
        actions.push(
          act("rate", [
            field("stars", "stars", "select", ["5", "4", "3", "2", "1"]),
          ]),
        );
      cards.push({
        id: r.id,
        rev: r.rev,
        title: r.title,
        tag: t(r.state),
        lines: [
          t(r.buying ? "buyer" : "seller") + " · " + date(r.changed),
          r.room ? r.starts + " → " + r.ends : "",
          fmt(r.qty) +
            " " +
            r.unit +
            " × " +
            fmt(r.price) +
            " " +
            r.currency +
            (r.room ? " · " + t("daily") : ""),
          t("total") + " · " + fmt(r.total) + " " + r.currency,
          r.note,
          r.state === "pending" && r.deadline
            ? t("deadline") + " · " + date(r.deadline)
            : "",
          r.state === "pending" && !r.mine ? t("yourTurn") : "",
          r.score ? t("score") + " ★ " + r.score : "",
          r.stars ? t("mine") + " ★ " + r.stars : "",
        ].filter(Boolean),
        history: (r.events || []).map((v: R) =>
          [
            date(v.ts),
            v.mine ? t("mine") : "",
            t(v.kind),
            v.detail.price,
            v.detail.currency,
            v.detail.note,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
        actions: can ? actions : [],
      });
    }
  if (tab === "control" && admin && x.admin) {
    const labels: R = {
      online: "Son 5 dakikada görülen",
      active: "Açık anlaşma",
      completed: "Tamamlanan",
      disputes: "İtirazlar",
      rooms: "Aktif depo",
      today: "Bugün onaylı TL",
      month: "Bu ay onaylı TL",
      dbmb: "Veritabanı MB",
      failed: "Son 24 saatte başarısız görev",
    };
    cards.push({
      title: "Kontrol merkezi",
      lines: Object.entries(admin.stats).map(
        ([k, v]) => labels[k] + " · " + fmt(Number(v)),
      ),
      actions: ["offers", "rent"]
        .map((k, j) =>
          act(
            "configure",
            [],
            (j ? "Rezervasyon" : "Teklif") +
              (x.config[k] === "on" ? " alımını durdur" : " alımını aç"),
            { key: k, note: x.config[k] === "on" ? "off" : "on" },
          ),
        )
        .concat([
          act("configure", [note], "Pano duyurusu · boşsa kaldır", {
            key: "banner",
          }),
        ]),
    });
    for (const d of admin.cases || [])
      cards.push({
        id: d.id,
        rev: d.rev,
        title: d.title,
        tag: "İtiraz",
        lines: [
          d.reason,
          d.qty + " " + d.unit + " × " + d.price + " " + d.currency,
          date(d.changed),
        ],
        actions: [act("resolve", [reason]), act("void", [reason])],
      });
    cards.push(
      {
        title: "7 günlük ilgi · en az 3 üye",
        lines: (admin.locations || []).map((v: R) =>
          [v.country, v.city, v.n].join(" · "),
        ),
      },
      {
        title: "Tekrarlanan görsel adresleri",
        lines: [
          "Aynı adresi paylaşan ilanları incele. Tekrar tek başına ihlal kanıtı değildir.",
          ...(admin.flags || []).map((v: R) => v.n + " ilan · " + v.sample),
        ],
      },
      {
        title: "Son 40 yönetim ve ticaret işlemi",
        lines: (admin.events || []).map(
          (e: R) =>
            date(e.ts) + " · " + t(e.kind) + " · " + e.actor + " / " + e.ref,
        ),
      },
    );
  }
  return {
    cards,
    buttons,
    labels: Object.fromEntries(Object.keys(lex).map((k) => [k, t(k)])),
    start: x.start,
    end: x.end,
    admin: x.admin,
    banner: x.config.banner,
    notice: !can ? t("limited") : tab === "rooms" ? t("rentInfo") : t("noPay"),
    more: items.length === 20,
  };
}
