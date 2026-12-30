// Which entry belongs to which goal, for lighting them up in the World. The totals come from the same database view as the goal page.
import type { SupabaseClient } from "@supabase/supabase-js";
import { countActivities, shortMinutes } from "./minutes";
import { must } from "./must";
import type { WorldData } from "./world";

export type WorldGoal = { id: string; name: string; /** "42h 10m · 61 activities" */ text: string };
const PAGE = 1000; // the most the database hands over at once

export function goalText(t: { total_minutes: number; activity_count: number; without_minutes: number }) {
  const without = t.without_minutes ? `, ${t.without_minutes} without minutes` : "";
  return `${t.total_minutes > 0 ? `${shortMinutes(t.total_minutes)} · ` : ""}${countActivities(t.activity_count)}${t.total_minutes > 0 ? without : ""}`;
}

export async function goalsInWorld(supabase: SupabaseClient, data: WorldData): Promise<{ data: WorldData; goals: WorldGoal[] }> {
  const belongs = async () => {
    const of = new Map<string, string>();
    for (let from = 0; ; from += PAGE) {
      const rows = must(await supabase.from("activities").select("id, goal_id").not("goal_id", "is", null).order("id").range(from, from + PAGE - 1)) as { id: string; goal_id: string }[];
      for (const r of rows) of.set(r.id, r.goal_id);
      if (rows.length < PAGE) return of;
    }
  };
  const [of, goals, totals] = await Promise.all([
    belongs(),
    supabase.from("goals").select("id, name, status").order("created_at").then(must) as unknown as Promise<{ id: string; name: string; status: string }[]>,
    supabase.from("goal_totals").select("*").then(must) as unknown as Promise<{ goal_id: string; total_minutes: number; activity_count: number; without_minutes: number }[]>,
  ]);
  const total = new Map(totals.map((t) => [t.goal_id, t]));
  return {
    data: { ...data, entries: data.entries.map((e) => ({ ...e, goalId: of.get(e.id) ?? null })) },
    // Active goals first. A goal with nothing logged has nothing to light
    goals: goals.filter((g) => (total.get(g.id)?.activity_count ?? 0) > 0).sort((a, b) => +(b.status === "active") - +(a.status === "active")).map((g) => ({ id: g.id, name: g.name, text: goalText(total.get(g.id)!) })),
  };
}
