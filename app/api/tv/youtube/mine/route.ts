import { NextRequest,NextResponse } from "next/server";
import { ORIGIN,eligibleAccount,oauthConfig,openVideo,secure } from "@/lib/tv-youtube";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>secure(NextResponse.json(body,{status}));
export async function GET(req:NextRequest){
 if(!oauthConfig()||req.nextUrl.origin!==ORIGIN)return reply({items:[]},404);
 try{
  const account=await eligibleAccount();
  if(!account)return reply({items:[]},401);
  const {uid,db}=account;
  if(!await openVideo(db))return reply({items:[]});
  const {data,error}=await db.from("tv_chat_messages").select("id,body").eq("author_id",uid).eq("status","published").order("created_at",{ascending:false}).limit(30);
  if(error)return reply({items:[]},503);
  const rows=(data||[]).filter(row=>typeof row.body==="string"&&row.body.length<=200);
  if(!rows.length)return reply({items:[]});
  const shares=await db.from("tv_chat_youtube_shares").select("message_id,state").in("message_id",rows.map(row=>row.id));
  if(shares.error)return reply({items:[]},503);
  const states=new Map((shares.data||[]).map(row=>[row.message_id,row.state]));
  return reply({items:rows.map(row=>({id:row.id,body:row.body,state:states.get(row.id)||"ready"}))});
 }catch{return reply({items:[]},503);}
}
