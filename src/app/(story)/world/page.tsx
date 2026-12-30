import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorldList } from "@/components/world-list";
import { WorldView } from "@/components/world-view";
import { localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { worldSchema } from "@/lib/world";
import { WORLD_READY } from "@/lib/world-ready";

export const metadata: Metadata = { title: "World" };

/** The valley, or the same things as a plain list (`?view=list`). The list never loads any 3D. */
export default async function WorldPage({ searchParams }: PageProps<"/world">) {
  const { view, new: saved, at } = await searchParams, list = view === "list";
  const { supabase, id, timeZone } = await requireUser();
  if (!WORLD_READY) notFound();
  const today = localDate(new Date(), timeZone);
  const data = worldSchema.parse(must(await supabase.rpc("world_data", { today })));
  return list ? <WorldList data={data} today={today} /> : <WorldView userId={id} data={data} today={today} timeZone={timeZone} fresh={data.entries.find((e) => e.id === (saved ?? at))?.id} standing={!saved} />;
}
