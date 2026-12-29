import type { Metadata } from "next";
import { WorldList } from "@/components/world-list";
import { WorldView } from "@/components/world-view";
import { localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { townOf, worldSchema } from "@/lib/world";

export const metadata: Metadata = { title: "World" };

/** The valley, or the same things as a plain list (`?view=list`). The list never loads any 3D. */
export default async function WorldPage({ searchParams }: PageProps<"/world">) {
  const list = (await searchParams).view === "list";
  const { supabase, timeZone } = await requireUser();
  const today = localDate(new Date(), timeZone);
  const data = worldSchema.parse(must(await supabase.rpc("world_data", { today })));
  const town = townOf(data, today);
  return list ? <WorldList town={town} fog={data.fog} /> : <WorldView town={town} />;
}
