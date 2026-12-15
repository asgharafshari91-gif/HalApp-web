"use client"
import {useRef,useState} from "react"
import {supabase} from "@/lib/supabaseClient"
import {useToast} from "@/components/ui/toast"
import {Flag} from "lucide-react"

type Action="report"|"clear"|"block"
export default function ChatTools({uid,peer,threads,message,blocked,changed}:{uid:string,peer:string,threads:string[],message?:number,blocked?:boolean,changed?:(action:Action)=>void}){
 const modal=useRef<HTMLDialogElement>(null)
 const [action,set]=useState<Action>("report")
 const [reason,choose]=useState("Spam")
 const [note,write]=useState("")
 const [busy,wait]=useState(false)
 const [error,fail]=useState("")
 const {toast}=useToast()
 function open(a:Action){set(a);fail("");write("");modal.current?.showModal()}
 const titles={report:"Şikâyet et",clear:"Sohbeti benden sil",block:blocked?"Engeli kaldır":"Engelle"}
 async function confirm(){
  if(busy)return
  wait(true);fail("")
  try{
   if(action==="report"){
    const {error}=await supabase.from("reports").insert({reporter_id:uid,reported_user_id:peer,conversation_id:threads[0],reason,details:((message?"Mesaj #"+message+" · ":"")+note.trim())||null})
    if(error)throw error
   }else if(action==="clear"){
    const {error}=await supabase.rpc("ha_hide_chat",{p_threads:threads})
    if(error)throw error
   }else{
    const db=supabase.from("user_blocks")
    const {error}=blocked?await db.delete().eq("blocker_id",uid).eq("blocked_id",peer):await db.insert({blocker_id:uid,blocked_id:peer})
    if(error&&error.code!=="23505")throw error
   }
   modal.current?.close()
   toast({variant:"success",title:action==="clear"?"Sohbet senden silindi":action==="report"?"Şikâyetin alındı":blocked?"Engel kaldırıldı":"Kullanıcı engellendi",message:""})
   if(action!=="report"){window.dispatchEvent(new Event("ha-inbox"));changed?.(action)}
  }catch{fail("İşlem tamamlanamadı. Tekrar dene.")}finally{wait(false)}
 }
 return <>
 {message?<button type="button" onClick={()=>open("report")} aria-label="Mesajı şikâyet et" className="p-2"><Flag size={14}/></button>:
 <div className="ha-chat-tools">{(["report","block","clear"] as const).map(a=><button key={a} onClick={()=>open(a)}>{titles[a]}</button>)}</div>}
 <dialog className="ha-guide" ref={modal} aria-label={titles[action]} onCancel={e=>{if(busy)e.preventDefault()}}>
 <form className="grid gap-4 p-5" onSubmit={e=>{e.preventDefault();void confirm()}}>
 <h2 className="text-xl font-bold">{titles[action]}</h2>
 {action==="clear"?<p>Bu işlem {threads.length>1?threads.length+" görüşmenin":"bu görüşmenin"} geçmişini yalnızca senin ekranından kaldırır. Karşı tarafın mesajları korunur.</p>:action==="block"?<p>{blocked?"Bu kişi sana yeniden mesaj gönderebilecek.":"Bu kişi sana doğrudan mesaj gönderemeyecek."}</p>:<>
 <select aria-label="Şikâyet nedeni" value={reason} onChange={e=>choose(e.target.value)}>{["Spam","Taciz veya tehdit","Dolandırıcılık şüphesi","Uygunsuz içerik","Diğer"].map(r=><option key={r}>{r}</option>)}</select>
 <textarea aria-label="Açıklama" placeholder="Açıklama (isteğe bağlı)" maxLength={1000} value={note} onChange={e=>write(e.target.value)}/>
 </>}
 {error&&<p role="alert">{error}</p>}
 <div className="flex flex-wrap gap-2"><button disabled={busy} type="button" onClick={()=>modal.current?.close()}>Vazgeç</button><button disabled={busy} type="submit">{busy?"…":titles[action]}</button></div>
 </form></dialog></>
}
