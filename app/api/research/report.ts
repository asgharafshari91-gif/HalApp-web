import { jsPDF } from "jspdf";
import { zipSync, strToU8 } from "fflate";
import { font } from "./font";
import { logo } from "../market-report/assets";
import type { Plus } from "../trader/analysis";
import { confidence, type Research } from "./desk";
const labels = {
  tr: "Piyasa raporu|Sabah bülteni|Haftalık değerlendirme|30 günlük sektör raporu|Ürün|Birim|Medyan TRY|İlan|Kapsam /100|Talep|Satış|İhracata hazır|Şehir|Stok kg|Doluluk %|Elektrik TRY|Diğer TRY|Ülke|Görüntüleme|Önceki|Kaynak|Gün|Fiyatlar aktif ilanlardan alınmıştır. Satış fiyatı değildir.|Veri yok|Tümü|Haftalık fark kg|Dönem sonu|İlgi|En düşük|En yüksek|Bölge|Yalnızca üye görüntülemeleri. Stok ve fiyatlar güncel kesittir.",
  en: "Market report|Morning bulletin|Weekly review|30-day sector report|Product|Unit|Median TRY|Listings|Coverage /100|Demand|Supply|Export ready|City|Stock kg|Occupancy %|Power TRY|Other TRY|Country|Views|Previous|Source|Day|Active asking prices. No confirmed transactions.|No data|All|Weekly change kg|Period end|Interest|Low|High|Region|Member views only. Inventory and prices are current snapshots.",
  ru: "Обзор рынка|Утренний бюллетень|Обзор недели|Обзор за 30 дней|Продукт|Единица|Медиана TRY|Объявления|Охват /100|Спрос|Предложение|На экспорт|Город|Запас кг|Загрузка %|Энергия TRY|Прочее TRY|Страна|Просмотры|Ранее|Источник|День|Цены объявлений. Сделки не подтверждены.|Нет данных|Все|Изменение кг за неделю|Конец периода|Интерес|Мин.|Макс.|Регион|Только просмотры участников. Цены и запасы на текущий момент.",
  ar: "تقرير السوق|نشرة الصباح|المراجعة الأسبوعية|تقرير القطاع لآخر 30 يوما|المنتج|الوحدة|الوسيط بالليرة|الإعلانات|التغطية من مئة|الطلب|العرض|جاهز للتصدير|المدينة|المخزون كغ|الإشغال ٪|الكهرباء بالليرة|أخرى بالليرة|البلد|المشاهدات|السابق|المصدر|اليوم|الأسعار المعروضة لا تمثل صفقات مؤكدة|لا توجد بيانات|الكل|التغير الأسبوعي كغ|نهاية الفترة|الاهتمام|الأدنى|الأعلى|المنطقة|مشاهدات الأعضاء فقط والأسعار والمخزون حاليا",
};
export function words(lang: string) {
  return (
    Object.hasOwn(labels, lang)
      ? labels[lang as keyof typeof labels]
      : labels.tr
  ).split("|");
}
type Cell = string | number;
export function table(d: Plus, a: Research, lang: string, company: string) {
  const t = words(lang),
    rows: Cell[][] = [
      [company || "HalApp", t[0], t[d.days === 1 ? 1 : d.days === 7 ? 2 : 3]],
      [t[26], d.at.slice(0, 16) + " UTC", d.product || t[24]],
      [t[12], d.city || t[24], d.source || t[24]],
      [t[22]],
      [t[31]],
      [t[18], d.total, t[19], d.previous],
    ];
  function group(keys: number[], items?: Cell[][]) {
    rows.push(
      [],
      keys.map((i) => t[i]),
      ...(items?.length ? items : [[t[23]]]),
    );
  }
  group(
    [4, 5, 6, 7, 8],
    d.prices?.map((p) => [
      p.prod,
      p.unit,
      p.med,
      p.n,
      confidence(
        a.quality?.find((q) => q.prod === p.prod && q.unit === p.unit)
          ?.sellers || 0,
      ),
    ]),
  );
  group(
    [4, 9, 10, 11],
    d.supply?.map((x) => [x.prod, x.requests, x.offers, x.exports]),
  );
  group(
    [4, 27, 19],
    d.products?.map((x) => [x.label, x.n, x.prev]),
  );
  group(
    [17, 18],
    d.countries?.map((x) => [x.label, x.n]),
  );
  group(
    [12, 4, 13, 14, 15, 16],
    a.cold?.map((x) => [
      x.city,
      x.prod,
      x.kg,
      x.fill,
      +x.energy.toFixed(2),
      x.other,
    ]),
  );
  group(
    [12, 4, 25],
    a.mov?.map((x) => [x.city, x.prod, x.delta]),
  );
  group(
    [21, 30, 4, 5, 28, 29],
    a.quotes?.map((x) => [
      x.day,
      x.region,
      x.prod,
      x.currency + "/" + x.unit,
      x.low,
      x.high,
    ]),
  );
  if (a.quotes?.length)
    group(
      [30, 20],
      a.quotes.map((x) => [x.region, x.ref]),
    );
  if (d.product)
    group(
      [21, 4, 5, 6, 7],
      d.history
        ?.filter(
          (x) => Date.parse(d.at) - Date.parse(x.day) <= d.days * 86400000,
        )
        .map((x) => [x.day, x.prod, x.unit, x.med, x.n]),
    );
  return rows;
}
const xml = (x: string) =>
  x
    .replace(/[\u0000-\u001f]/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export function excel(rows: Cell[][], rtl: boolean) {
  const ns = "http://schemas.openxmlformats.org/",
    r = ns + "officeDocument/2006/relationships",
    s = ns + "spreadsheetml/2006/main",
    ct = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const rel = (kind: string, path: string) =>
    '<Relationships xmlns="' +
    ns +
    'package/2006/relationships"><Relationship Id="rId1" Type="' +
    r +
    "/" +
    kind +
    '" Target="' +
    path +
    '"/></Relationships>';
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="' +
        ns +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
        ct +
        'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
        ct +
        'worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(rel("officeDocument", "xl/workbook.xml")),
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="' +
        s +
        '" xmlns:r="' +
        r +
        '"><sheets><sheet name="HalApp" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      rel("worksheet", "worksheets/sheet1.xml"),
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<worksheet xmlns="' +
        s +
        '"><sheetViews><sheetView workbookViewId="0" rightToLeft="' +
        Number(rtl) +
        '"/></sheetViews><cols><col min="1" max="6" width="26" customWidth="1"/></cols><sheetData>' +
        rows
          .map(
            (row) =>
              "<row>" +
              row
                .map((x) =>
                  typeof x === "number"
                    ? "<c><v>" + x + "</v></c>"
                    : '<c t="inlineStr"><is><t>' + xml(x) + "</t></is></c>",
                )
                .join("") +
              "</row>",
          )
          .join("") +
        "</sheetData></worksheet>",
    ),
  });
}
export function pdf(rows: Cell[][], brand: string, rtl: boolean) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("World.ttf", font);
  doc.addFont("World.ttf", "World", "normal");
  doc.setFont("World");
  let y = 0,
    header: Cell[] = [];
  function page() {
    if (y) doc.addPage();
    doc.setFillColor("#0a3935");
    doc.rect(0, 0, 596, 88, "F");
    doc.addImage("data:image/png;base64," + logo, "PNG", 28, 21, 44, 44);
    if (brand) doc.addImage(brand, "PNG", 510, 22, 44, 44);
    doc.setTextColor("#d5fb9f");
    doc.setFontSize(12);
    doc.text("HalApp   /   " + rows[0][0], 86, 34);
    doc.setTextColor("#ffffff");
    doc.setFontSize(17);
    doc.text(String(rows[0][2]), 86, 60);
    doc.setTextColor("#55746a");
    doc.setFontSize(9);
    doc.text(
      "HalApp   •   halapp.app     /     " + doc.getNumberOfPages(),
      30,
      814,
    );
    y = 106;
  }
  function line(row: Cell[], head = false) {
    if (!row.length) {
      header = [];
      y += 12;
      return;
    }
    const cells = rtl ? [...row].reverse() : row,
      w = 535 / cells.length;
    doc.setFontSize(10);
    const parts = cells.map(
      (x) => doc.splitTextToSize(String(x).slice(0, 220), w - 12) as string[],
    );
    const height = 12 * Math.max(...parts.map((x) => x.length)) + 12;
    if (y + height + (head ? 32 : 0) > 791) {
      page();
      if (!head && header.length) line(header, true);
    }
    if (head) {
      header = row;
      doc.setFillColor("#def3e6");
      doc.rect(30, y, 535, height, "F");
    }
    doc.setTextColor("#123d34");
    doc.setFontSize(10);
    parts.forEach((v, i) =>
      doc.text(v, rtl ? 559 - (cells.length - 1 - i) * w : 36 + i * w, y + 15, {
        align: rtl ? "right" : "left",
      }),
    );
    y += height;
    doc.setDrawColor("#e2ede7");
    doc.line(30, y, 565, y);
  }
  page();
  rows.slice(1).forEach((r, i) => line(r, rows[i].length === 0));
  return new Uint8Array(doc.output("arraybuffer"));
}
