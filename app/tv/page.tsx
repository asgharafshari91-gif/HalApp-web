import { pageMetadata } from "@/lib/seo";
import TVClient from "./TVClient";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "HalApp TV – Tarım, Piyasa ve Ticaret",
  "HalApp TV yayınlarını üyelik olmadan izleyin. Tarım haberleri, hal piyasası, ihracat ve ithalat gündemi, uzman programları ve planlanan yayın akışı.",
  "/tv",
);

export default function TVPage() {
  const id = process.env.HALAPP_TV_VIDEO_ID?.trim();
  return <TVClient videoId={id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined} />;
}
