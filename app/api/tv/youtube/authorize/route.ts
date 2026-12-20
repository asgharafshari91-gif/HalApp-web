import { NextRequest,NextResponse } from "next/server";
import { CALLBACK, COOKIE, ORIGIN, SCOPE, cookieOptions, eligibleAccount, oauthConfig, openVideo, ownMessage, result, secure } from "@/lib/tv-youtube";
import { digest,newIntent,signIntent } from "@/lib/tv-youtube-state";
export const runtime="nodejs";
export async function POST(req:NextRequest){
 const config=oauthConfig();
 if(!config||req.nextUrl.origin!==ORIGIN||req.headers.get("origin")!==ORIGIN)return result("unavailable");
 try{
  const {uid,db}=await eligibleAccount()||{};
  if(!uid||!db)return result("denied");
  const form=await req.formData();
  const messageId=form.get("messageId");
  if(typeof messageId!=="string")return result("denied");
  const [message,videoId]=await Promise.all([ownMessage(db,uid,messageId),openVideo(db)]);
  if(!message||!videoId)return result("not_ready");
  const {data,error}=await db.from("tv_chat_youtube_shares").select("state").eq("message_id",message.id).maybeSingle();
  if(error)return result("unavailable");
  if(data)return result(data.state==="sent"?"already":"uncertain");
  const intent=newIntent(uid,message.id,videoId,message.body);
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:CALLBACK,response_type:"code",scope:SCOPE,state:intent.state,code_challenge:digest(intent.verifier),code_challenge_method:"S256",access_type:"online",prompt:"consent select_account"}).toString();
  const response=secure(NextResponse.redirect(url,303));
  response.cookies.set(COOKIE,signIntent(intent,config.stateSecret),cookieOptions);
  return response;
 }catch{return result("unavailable");}
}
