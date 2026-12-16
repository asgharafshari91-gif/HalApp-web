export const metadata = {
  "title": { absolute: "HalApp | Toptan Meyve Sebze Pazarı ve Hal Fiyatları" },
  "description": "HalApp’ta üretici ve tüccarların meyve sebze ilanlarına ulaşın. Şehre göre toptan fiyatları karşılaştırın, alıcı ve satıcılarla doğrudan görüşün.",
  "alternates": {
    "canonical": "/"
  },
  "openGraph": {
    "title": "Toptan Meyve Sebze Pazarı ve Hal Fiyatları",
    "description": "HalApp’ta üretici ve tüccarların meyve sebze ilanlarına ulaşın. Şehre göre toptan fiyatları karşılaştırın, alıcı ve satıcılarla doğrudan görüşün.",
    "url": "/",
    "images": [
      "/og-image.png"
    ],
    "locale": "tr_TR",
    "siteName": "HalApp"
  }
};
import HomeClient from "./ui/home-client";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <HomeClient />;
}
