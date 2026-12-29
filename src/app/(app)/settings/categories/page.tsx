import type { Metadata } from "next";
import Link from "next/link";
import { AddCategory, CategoryRow } from "@/components/category-controls";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { isPlace, PLACES } from "@/world/town";

export const metadata: Metadata = { title: "Categories" };

const placeText = (place: string | null, kind: string) => (isPlace(place) ? PLACES[place].name : kind === "less" ? "Fog" : "No place yet");

export default async function CategoriesPage() {
  const { supabase, worldOn } = await requireUser();
  const [categories, counts] = await Promise.all([
    supabase.from("categories").select("id, name, hidden, place, kind").order("sort_order").order("created_at").then(must),
    supabase.from("category_counts").select("category_id, activity_count").then(must),
  ]);
  const count = new Map(counts.map((c) => [c.category_id, c.activity_count as number]));
  return (
    <div className="pb-8">
      <Link href="/settings" className="button-quiet">Settings</Link>
      <h1 className="mt-1">Categories</h1>
      <p className="hint">Hiding or renaming keeps everything you&apos;ve logged.</p>
      <ul className="mt-5 divide-y divide-lichen border-y border-lichen">
        {categories.map((c) => (
          <CategoryRow key={c.id} id={c.id} name={c.name} hidden={c.hidden} activityCount={count.get(c.id) ?? 0} world={worldOn ? placeText(c.place, c.kind) : null} />
        ))}
      </ul>
      <AddCategory />
    </div>
  );
}
