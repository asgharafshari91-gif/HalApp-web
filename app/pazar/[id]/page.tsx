import { cache } from "react";
import { supabase } from "@/lib/supabaseClient";
import PazarDetailClient from "./ui/pazar-detail-client";
import { notFound,permanentRedirect } from "next/navigation";
export const dynamic = "force-dynamic";
type Props={params:Promise<{id:string}>};
const previewFor=cache(async(id:string)=>{
  if(!/^HA-[A-F0-9]{14}$/.test(id) && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))notFound();
  const {data,error}=await supabase.from("ha_market_feed").select("public_no,title,product_name,district,city,description")
    .eq(id.startsWith("HA-")?"public_no":"id",id).maybeSingle();
  if(error)throw new Error("İlan bilgileri alınamadı");
  if(!data)notFound();
  if(!data.public_no)notFound();
  if(data.public_no!==id)permanentRedirect("/pazar/"+data.public_no);
  const place=[data.district,data.city].filter(Boolean).join(", ");
  const title=[data.title||data.product_name||"Toptan ilan",place].filter(Boolean).join(" · ").slice(0,100);
  const description=[title,data.description||"İlanın miktar ve fiyat bilgilerini inceleyin, ilan sahibiyle görüşün."].join(" — ").replace(/\s+/g," ").slice(0,160);
  return {title,description};
});
export async function generateMetadata({params}:Props){
  const {id}=await params;
  const preview=await previewFor(id);
  if(!preview)return {title:"İlan",robots:{index:false,follow:true}};
  const url="/pazar/"+id;
  return {...preview,alternates:{canonical:url},openGraph:{...preview,url,images:["/og-image.png"]},twitter:{...preview,card:"summary_large_image" as const,images:["/og-image.png"]}};
}
export default async function PazarDetailPage({params}:Props){
  const {id}=await params;
  return <PazarDetailClient id={id} preview={await previewFor(id)}/>;
}
