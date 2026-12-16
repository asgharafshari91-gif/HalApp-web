import {permanentRedirect} from "next/navigation"
export default async function LegacyListing({params}:{params:Promise<{id:string}>}){
 permanentRedirect("/pazar/"+encodeURIComponent((await params).id))
}
