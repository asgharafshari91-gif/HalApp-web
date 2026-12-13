import {createClient} from "@supabase/supabase-js"
import {createHash} from "node:crypto"
export const maxDuration=60
export const dynamic="force-dynamic"
async function sha(file:Blob){
 return createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex")
}
export async function GET(req:Request){
 const {CRON_SECRET,NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY}=process.env
 if(!CRON_SECRET||req.headers.get("authorization")!=="Bearer "+CRON_SECRET)return new Response(null,{status:401})
 if(!NEXT_PUBLIC_SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY)return new Response(null,{status:503})
 const db=createClient(NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
 const end=Date.now()+43000
 const {data,error}=await db.rpc("ha_media_batch")
 if(error)return new Response(null,{status:503})
 const bucket=db.storage.from("halapp-private-chat")
 let checked=0,failed=0
 for(const x of data||[]){
   if(Date.now()>end)break
   try{
     const origin=await db.storage.from("chat_media").download(x.origin)
     if(!origin.data||origin.data.size>52428800||!origin.data.size){failed++;continue}
     const hash=await sha(origin.data)
     await bucket.upload(x.dest,origin.data,{contentType:origin.data.type,upsert:false})
     const verify=await bucket.download(x.dest)
     if(!verify.data||await sha(verify.data)!==hash){failed++;continue}
     const result=await db.rpc("ha_media_check",{src:x.src,room:x.room,dest:x.dest,hash_value:hash})
     if(result.error)failed++;else checked++
   }catch{failed++}
 }
 return Response.json({checked,failed},{status:failed?503:200})
}
