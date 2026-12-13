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
  return Response.json(render(data, admin, q.tab, q.lang), {
    headers: { "Cache-Control": "no-store, private" },
  });
}
