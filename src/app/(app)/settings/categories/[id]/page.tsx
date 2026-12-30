import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sentence } from "@/components/sentence";
import { PlaceForm } from "@/components/place-form";
import { must } from "@/lib/must";
import { idSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";
import { WORLD_READY } from "@/lib/world-ready";
import { isPlace, type PlaceId } from "@/world/town";

export const metadata: Metadata = { title: "Place in the valley" };

export default async function PlacePage({ params }: PageProps<"/settings/categories/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!WORLD_READY || !idSchema.safeParse(id).success) notFound();
  const all = must(await supabase.from("categories").select("id, name, place, kind, weekly_target").order("sort_order").order("created_at"));
  const mine = all.find((c) => c.id === id);
  if (!mine) notFound();
  const sharedWith: Partial<Record<PlaceId, string[]>> = {};
  for (const c of all) if (c.id !== id && isPlace(c.place)) (sharedWith[c.place] ??= []).push(c.name);
  return (
    <div className="pb-12">
      <Link href="/settings/categories" className="button-quiet">Categories</Link>
      <Sentence as="h1" className="mt-3" text={mine.name} among={1} />
      <PlaceForm id={id} place={isPlace(mine.place) ? mine.place : null} kind={mine.kind} target={mine.weekly_target} sharedWith={sharedWith} />
    </div>
  );
}
