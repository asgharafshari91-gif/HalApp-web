import { createClient } from "@supabase/supabase-js";
import { render } from "./view";
export async function POST(req: Request) {
  const auth = req.headers.get("authorization");
  const fail = (status: number) => new Response(null, { status });
  if (!auth?.startsWith("Bearer ")) return fail(401);
  const q = await req.json().catch(() => null);
  if (
    !q ||
    !["control", "deals", "items", "rooms"].includes(q.tab) ||
    JSON.stringify(q).length > 2000
  )
    return fail(400);
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await sb.rpc("halapp_exchange", {
    cmd: "list",
    params: q.params || {},
  });
  if (error || !data) return fail(error?.code === "42501" ? 403 : 400);
  let admin = null;
  if (q.tab === "control") {
    if (!data.admin) return fail(403);
    admin = (await sb.rpc("halapp_exchange", { cmd: "control" })).data;
    if (!admin) return fail(503);
  }
  const result=render(data,admin,q.tab,q.lang)
  if(q.tab==="items"&&result.cards.length){
    const ids=result.cards.map((c:any)=>c.id)
    const [feed,media,views]=await Promise.all([
      sb.from("ha_market_feed").select("id,public_no,post_type,created_at,description,city,district,product_name,quantity,unit,price_per_unit,price,min_price,max_price,view_count,message_count,media_urls,media_types,tier,expires_at").in("id",ids),
      sb.from("listing_media").select("listing_id,url,type,media_type,sort_order").in("listing_id",ids).order("sort_order"),
      sb.rpc("get_listing_views",{ids})
    ])
    if(feed.error)return fail(503)
    for(const c of result.cards as any[]){
      const x=feed.data?.find(a=>a.id===c.id)
      if(!x){delete c.link;c.actions=[];continue}
      const m=media.data?.filter(a=>a.listing_id===c.id&&a.url)||[]
      const v=views.data?.find((a:any)=>a.listing_id===c.id)
      c.product={...x,title:c.title,media_urls:m.length?m.map(a=>a.url):x.media_urls,media_types:m.length?m.map(a=>a.media_type||a.type):x.media_types,view_count:Number(x.view_count||0)+Number(v?.views??v?.view_count??0)}
      c.link="/pazar/"+x.public_no
    }
  }
  return Response.json(result, {
    headers: { "Cache-Control": "no-store, private" },
  });
}

