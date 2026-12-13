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
import Storage from "./Storage";
import Regions from "./Regions";
import Fiyat from "./Fiyat";
import SignalExplorerClient from "./SignalExplorerClient";

export const dynamic = "force-dynamic";

export default function SignalsPage() {
  return (
    <>
      <Pulse />
      <Fiyat />
      <Regions />
      <Storage />
      <SignalExplorerClient />
    </>
  );
}
