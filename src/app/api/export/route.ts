import { getSupabase, getUser } from "@/lib/supabase";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await getUser())) return Response.json({ error: "Signed out" }, { status: 401, headers });
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("export_data");
  if (error || !data) return Response.json({ error: "Export failed" }, { status: 500, headers });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}
