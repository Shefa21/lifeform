// The one change chosen for a month, for the Wrapped of that month and of the one before.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextChangeProps } from "@/components/next-change";
import { addDays } from "./dates";
import { must } from "./must";
import { monthName, parsePeriod, type Period } from "./periods";
import type { Chosen } from "./story";
import { WORLD_READY } from "./world-ready";

type Row = { month: string; category_id: string; direction: "more" | "less" };

/** Which categories are fog, what was chosen for this month, and the question for the next one. */
export async function changesFor(supabase: SupabaseClient, period: Period, today: string): Promise<{ less: string[]; chosen?: Chosen; next?: NextChangeProps }> {
  // The live database has neither the kinds of category nor the choices yet
  if (!WORLD_READY) return { less: [] };
  const after = addDays(period.end, 1), monthly = period.kind === "month";
  const [categories, rows] = (await Promise.all([
    supabase.from("categories").select("id, name, kind, hidden").order("sort_order").order("created_at").then(must),
    monthly ? supabase.from("month_changes").select("month, category_id, direction").in("month", [period.start, after]).then(must) : [],
  ])) as [{ id: string; name: string; kind: string; hidden: boolean }[], Row[]];
  const now = rows.find((r) => r.month === period.start), then = rows.find((r) => r.month === after), name = categories.find((c) => c.id === now?.category_id)?.name;
  // Nobody chooses a change for a month that is already over
  const open = monthly && today <= parsePeriod(after.slice(0, 7))!.end;
  return {
    less: categories.filter((c) => c.kind === "less").map((c) => c.name),
    chosen: now && name ? { category: name, direction: now.direction } : undefined,
    next: open ? { month: after, name: monthName(after), categories: categories.filter((c) => !c.hidden || c.id === then?.category_id).map(({ id, name }) => ({ id, name })), chosen: then ? { category_id: then.category_id, direction: then.direction } : null } : undefined,
  };
}
