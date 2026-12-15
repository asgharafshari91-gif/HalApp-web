"use client"
import {useState} from "react"
import {useRouter} from "next/navigation"
import {supabase} from "@/lib/supabaseClient"
import {MessagesSquare} from "lucide-react"
import {HaWord} from "@/components/HaLocale"
export default function ListingChat({seller,id,code}:{seller:string|null,id:string,code:string}){
 const [busy,set]=useState(false)
 const router=useRouter()
 async function open(){
  if(!seller||busy)return
  set(true)
  try{
   const {data:{user}}=await supabase.auth.getUser()
   if(!user){router.push("/auth?next="+encodeURIComponent("/pazar/"+code));return}
   if(user.id===seller){router.push("/my-listings");return}
   const {data,error}=await supabase.rpc("get_or_create_listing_conversation",{p_listing_id:id,p_seller_id:seller})
   if(error||!data){alert(error?.message.includes("kyc_required")?"Mesaj için kimlik doğrulaması gerekli.":"Sohbet açılamadı. Lütfen tekrar dene.");return}
   const key="ha-contact:"+user.id+":"+code
   try{if(!sessionStorage.getItem(key)){
    const result=await supabase.rpc("increment_listing_message_count",{p_listing_id:id})
    if(!result.error)sessionStorage.setItem(key,"1")
   }}catch{}
   router.push("/chat/user/"+seller+"?thread="+encodeURIComponent(data))
  }finally{set(false)}
 }
 return <button disabled={!seller||busy} onClick={open} className="ha-contact"><MessagesSquare size={16}/>{busy?"…":<HaWord label="Mesaj"/>}</button>
}
