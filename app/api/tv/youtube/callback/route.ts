import { NextRequest } from "next/server";
import { CALLBACK, CHANNEL, COOKIE, ORIGIN, SCOPE, eligibleAccount, googleFetch, oauthConfig, openVideo, ownMessage, result } from "@/lib/tv-youtube";
import { digest,readIntent } from "@/lib/tv-youtube-state";
export const runtime="nodejs";
export const maxDuration=45;
export async function GET(req:NextRequest){
 const config=oauthConfig();
 if(!config||req.nextUrl.origin!==ORIGIN)return result("unavailable");
 try{
  const intent=readIntent(req.cookies.get(COOKIE)?.value,req.nextUrl.searchParams.get("state"),config.stateSecret);
  const code=req.nextUrl.searchParams.get("code");
  if(!intent||req.nextUrl.searchParams.has("error")||!code||code.length>2048)return result("denied");
  const account=await eligibleAccount();
  if(!account||account.uid!==intent.uid)return result("denied");
  const {uid,db}=account;
  const [message,videoId]=await Promise.all([ownMessage(db,uid,intent.messageId),openVideo(db)]);
  if(!message||videoId!==intent.videoId||digest(message.body)!==intent.bodyHash)return result("not_ready");
  const tokenResponse=await googleFetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:CALLBACK,grant_type:"authorization_code",code_verifier:intent.verifier})});
  if(!tokenResponse.ok)return result("denied");
  const token=await tokenResponse.json();
  if(typeof token.access_token!=="string"||typeof token.scope!=="string"||!token.scope.split(/\s+/).includes(SCOPE))return result("denied");
  const headers={Authorization:"Bearer "+token.access_token};
  const lookup=new URL("https://youtube.googleapis.com/youtube/v3/videos");
  lookup.search=new URLSearchParams({part:"snippet,liveStreamingDetails,status",id:videoId}).toString();
  const videoResponse=await googleFetch(lookup.toString(),{headers});
  if(!videoResponse.ok)return result("unavailable");
  const video=(await videoResponse.json()).items?.[0];
  const live=video?.liveStreamingDetails;
  if(video?.id!==videoId||video?.snippet?.channelId!==CHANNEL||video?.status?.madeForKids||!live?.actualStartTime||live?.actualEndTime||typeof live?.activeLiveChatId!=="string"||!live.activeLiveChatId)return result("not_live");
  const latestAccount=await eligibleAccount();
  if(!latestAccount||latestAccount.uid!==uid||await openVideo(db)!==videoId)return result("not_ready");
  const latest=await ownMessage(db,uid,message.id);
  if(!latest||digest(latest.body)!==intent.bodyHash)return result("not_ready");
  // The unique key is claimed before any write to YouTube. A timeout is never retried.
  const claim=await db.from("tv_chat_youtube_shares").insert({message_id:message.id,video_id:videoId,state:"sending"});
  if(claim.error)return result(claim.error.code==="23505"?"uncertain":"unavailable");
  let status:"sent"|"rejected"|"uncertain"="uncertain";
  try{
   const sent=await googleFetch("https://youtube.googleapis.com/youtube/v3/liveChat/messages?part=snippet,id",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({snippet:{liveChatId:live.activeLiveChatId,type:"textMessageEvent",textMessageDetails:{messageText:latest.body}}})});
   if(sent.ok){const confirmation=await sent.json();if(typeof confirmation.id==="string"&&confirmation.id)status="sent";}
   else if(sent.status>=400&&sent.status<500)status="rejected";
  }catch{/* Unknown external outcome: do not retry. */}
  const updated=await db.from("tv_chat_youtube_shares").update({state:status,updated_at:new Date().toISOString()}).eq("message_id",message.id).eq("state","sending");
  if(updated.error)return result("uncertain");
  return result(status==="sent"?"shared":status==="rejected"?"rejected":"uncertain");
 }catch{return result("unavailable");}
}
