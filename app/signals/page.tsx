export const metadata = {
  "title": "Piyasa Zekâsı ve Belediye Hal Fiyatları",
  "description": "Belediye bültenlerini, bölgesel fiyatları ve ilan eğilimlerini ürün bazında inceleyin.",
  "alternates": {
    "canonical": "/signals"
  },
  "openGraph": {
    "title": "Piyasa Zekâsı ve Belediye Hal Fiyatları",
    "description": "Belediye bültenlerini, bölgesel fiyatları ve ilan eğilimlerini ürün bazında inceleyin.",
    "url": "/signals",
    "images": [
      "/og-image.png"
    ],
    "locale": "tr_TR",
    "siteName": "HalApp"
  }
};
import Pulse from "./Pulse";
import { HaWord } from "@/components/HaLocale";
import Storage from "./Storage";
import Regions from "./Regions";
import Fiyat from "./Fiyat";
import SignalExplorerClient from "./SignalExplorerClient";

export const dynamic = "force-dynamic";

export default function SignalsPage() {
  return (
    <>
      <header className="mb-7 rounded-3xl border border-emerald-700/15 bg-emerald-500/5 px-6 py-7">
        <h1 className="text-3xl font-bold tracking-tight"><HaWord label="Piyasa Zekâsı ve Belediye Hal Fiyatları"/></h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-black/65 dark:text-white/70"><HaWord label="Ürün ve şehir bazında ilan eğilimlerini, mevcut belediye hal bültenlerini ve toptan fiyatları inceleyin. Karşılaştırma yaparken ürün çeşidini, ölçü birimini ve verinin tarihini dikkate alın; ilan fiyatları gerçekleşen satış fiyatı değildir."/></p>
      </header>
      <Pulse />
      <Fiyat />
      <Regions />
      <Storage />
      <SignalExplorerClient />
    </>
  );
}
