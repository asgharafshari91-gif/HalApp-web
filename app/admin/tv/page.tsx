import { mustBeAdmin } from "@/lib/admin";
import TVModeration from "./TVModeration";
export const dynamic="force-dynamic";
export default async function AdminTVPage(){await mustBeAdmin("/admin/tv");return <TVModeration/>;}
