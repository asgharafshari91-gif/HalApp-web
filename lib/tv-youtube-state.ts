import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const videoPattern = /^[A-Za-z0-9_-]{11}$/;
const random = () => randomBytes(32).toString("base64url");
export const digest = (input: string) => createHash("sha256").update(input).digest("base64url");
const noncePattern = /^[A-Za-z0-9_-]{43}$/;
export type ShareIntent = { uid:string; messageId:string; videoId:string; bodyHash:string; state:string; verifier:string; expiry:number };
export function newIntent(uid:string,messageId:string,videoId:string,body:string):ShareIntent {
 return {uid,messageId,videoId,bodyHash:digest(body),state:random(),verifier:random(),expiry:Date.now()+600000};
}
function mac(payload:string,key:string){return createHmac("sha256",key).update("halapp-tv-oauth-v1:"+payload).digest("base64url");}
export function signIntent(intent:ShareIntent,key:string){
 const payload=Buffer.from(JSON.stringify(intent)).toString("base64url");
 return payload+"."+mac(payload,key);
}
export function readIntent(cookie:string|undefined,state:string|null,key:string):ShareIntent|null {
 try{
  if(!cookie||cookie.length>2048||!state||!noncePattern.test(state))return null;
  const parts=cookie.split(".");
  if(parts.length!==2||!noncePattern.test(parts[1]))return null;
  const expected=mac(parts[0],key);
  if(!timingSafeEqual(Buffer.from(parts[1]),Buffer.from(expected)))return null;
  const p=JSON.parse(Buffer.from(parts[0],"base64url").toString("utf8")) as ShareIntent;
  if(!uuid.test(p.uid)||!uuid.test(p.messageId)||!videoPattern.test(p.videoId)||!noncePattern.test(p.bodyHash)||!noncePattern.test(p.verifier)||!noncePattern.test(p.state)||!Number.isFinite(p.expiry)||p.expiry<=Date.now()||p.expiry>Date.now()+600000)return null;
  return timingSafeEqual(Buffer.from(p.state),Buffer.from(state))?p:null;
 }catch{return null;}
}
