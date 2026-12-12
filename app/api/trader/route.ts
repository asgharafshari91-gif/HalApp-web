import { createClient } from "@supabase/supabase-js";
import { trade } from "./analysis";
import { international } from "./sources";
export async function POST(req: Request) {
  const token = req.headers.get("authorization");
  if (!token?.startsWith("Bearer ")) return new Response(null, { status: 401 });
  const x = await req.json().catch(() => null);
  if (
    !x ||
    ![1, 7, 30].includes(x.days) ||
    [x.product, x.city, x.source_filter, x.site ?? ""].some(
      (v) => typeof v !== "string" || v.length > 200,
    )
  )
    return new Response(null, { status: 400 });
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await sb.rpc("halapp_pro", {
    product: x.product,
    city: x.city,
    source_filter: x.source_filter,
    days: x.days,
  });
  if (error || !data?.at) return new Response(null, { status: 403 });
  return Response.json(
    x.world ? await international(data, x.site || "") : { panels: trade(data) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
