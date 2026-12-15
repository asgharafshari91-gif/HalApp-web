import {redirect} from "next/navigation"
export default async function LegacyListing({params}:{params:Promise<{id:string}>}){
 redirect("/pazar/"+encodeURIComponent((await params).id))
}
