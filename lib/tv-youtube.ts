import "server-only";
import { NextResponse } from "next/server";
import { serviceRoleClient, supabaseServer } from "@/lib/admin";
import { uuid, videoPattern } from "@/lib/tv-youtube-state";

export const ORIGIN="https://halapp.app";
export const CALLBACK=ORIGIN+"/api/tv/youtube/callback";
export const SCOPE="https://www.googleapis.com/auth/youtube.force-ssl";
export const CHANNEL="UCquk0185KqL-5oKUOMyorRQ";
export const COOKIE="__Host-halapp-tv-oauth";
export const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/",maxAge:600};
export function oauthConfig(){
 const clientId=process.env.HALAPP_TV_GOOGLE_CLIENT_ID?.trim();
 const clientSecret=process.env.HALAPP_TV_GOOGLE_CLIENT_SECRET?.trim();
 const stateSecret=process.env.HALAPP_TV_OAUTH_STATE_SECRET?.trim();
 return process.env.HALAPP_TV_GOOGLE_OAUTH_ENABLED==="true" && process.env.VERCEL_ENV==="production" && clientId && clientSecret && stateSecret && stateSecret.length>=43
  ?{clientId,clientSecret,stateSecret}:null;
}
export function secure<T extends NextResponse>(r:T):T {r.headers.set("Cache-Control","private, no-store");r.headers.set("Referrer-Policy","no-referrer");return r;}
export function result(code:string){
 const u=new URL("/tv",ORIGIN);u.searchParams.set("yt_result",code);
 const r=secure(NextResponse.redirect(u,303));
 r.cookies.set(COOKIE,"",{...cookieOptions,maxAge:0});
 return r;
}
export async function eligibleAccount(){
 const sb=await supabaseServer();
 const {data,error}=await sb.auth.getUser();
 if(error||!data.user||data.user.is_anonymous)return null;
 const db=serviceRoleClient();
 const {data:p,error:pe}=await db.from("profiles").select("id,is_banned,deleted_at,banned_until").eq("id",data.user.id).maybeSingle();
 if(pe||!p||p.deleted_at||p.is_banned===true||(p.banned_until&&!(Date.parse(p.banned_until)<=Date.now())))return null;
 return {uid:data.user.id,db};
}
export async function openVideo(db:ReturnType<typeof serviceRoleClient>){
 const {data,error}=await db.from("tv_chat_settings").select("chat_open,youtube_video_id").eq("id",1).maybeSingle();
 return !error&&data?.chat_open===true&&videoPattern.test(data.youtube_video_id||"")?String(data.youtube_video_id):null;
}
export async function ownMessage(db:ReturnType<typeof serviceRoleClient>,uid:string,messageId:string){
 if(!uuid.test(messageId))return null;
 const {data,error}=await db.from("tv_chat_messages").select("id,body").eq("id",messageId).eq("author_id",uid).eq("status","published").maybeSingle();
 return !error&&data&&typeof data.body==="string"&&data.body.trim()&&data.body.length<=200?{id:String(data.id),body:String(data.body)}:null;
}
export function googleFetch(url:string,options:RequestInit={}){
 return fetch(url,{...options,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
}
