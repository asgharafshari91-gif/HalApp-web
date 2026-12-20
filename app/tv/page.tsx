import { pageMetadata } from "@/lib/seo";
import { supabaseServer } from "@/lib/admin";
import { oauthConfig } from "@/lib/tv-youtube";
import TVClient from "./TVClient";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
 "HalApp TV – Tarım, Piyasa ve Ticaret",
 "HalApp TV yayınlarını üyelik olmadan izleyin. Tarım haberleri, hal piyasası, ihracat ve ithalat gündemi, uzman programları ve planlanan yayın akışı.",
 "/tv",
);
export default async function TVPage() {
 let id = process.env.HALAPP_TV_VIDEO_ID?.trim();
 try {
  const sb=await supabaseServer();
  const {data,error}=await sb.from("tv_chat_settings").select("youtube_video_id").eq("id",1).maybeSingle();
  if(!error && data) id=data.youtube_video_id || undefined;
 } catch { /* TV remains public during a database interruption */ }
 return <TVClient youtubeEnabled={!!oauthConfig()} videoId={id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined}/>;
}
