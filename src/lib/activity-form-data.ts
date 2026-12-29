import { must } from "./must";
import type { PastActivity } from "./suggest";
import type { getSupabase } from "./supabase";

type Supabase = Awaited<ReturnType<typeof getSupabase>>;

/** Visible categories and active goals, plus whichever ones this activity already uses. */
export async function getActivityChoices(supabase: Supabase, current?: { category_id: string; goal_id: string | null }) {
  const [categories, goals] = await Promise.all([
    supabase.from("categories").select("id, name, hidden").order("sort_order").order("created_at").then(must),
    supabase.from("goals").select("id, name, status").order("created_at").then(must),
  ]);
  return {
    categories: categories.filter((c) => !c.hidden || c.id === current?.category_id).map(({ id, name }) => ({ id: id as string, name: name as string })),
    goals: goals.filter((g) => g.status === "active" || g.id === current?.goal_id).map(({ id, name }) => ({ id: id as string, name: name as string })),
  };
}

export async function getPastActivities(supabase: Supabase): Promise<PastActivity[]> {
  return must(await supabase.rpc("past_activities")) as PastActivity[];
}
