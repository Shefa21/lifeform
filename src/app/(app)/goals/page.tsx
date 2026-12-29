import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { formatMinutes } from "@/lib/minutes";
import { must } from "@/lib/must";
import { goalStatusLabels, type GoalStatus } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Goals" };

type Goal = { id: string; name: string; status: GoalStatus };

export default async function GoalsPage() {
  const { supabase, email } = await requireUser();
  const [goals, totals] = await Promise.all([
    supabase.from("goals").select("id, name, status").order("created_at").then(must) as Promise<Goal[]>,
    supabase.from("goal_totals").select("goal_id, total_minutes").then(must),
  ]);
  const minutes = new Map(totals.map((t) => [t.goal_id, t.total_minutes as number]));
  const active = goals.filter((g) => g.status === "active");
  const others = goals.filter((g) => g.status !== "active");

  const list = (items: Goal[], showStatus: boolean) => (
    <ul className="divide-y divide-lichen">
      {items.map((g) => (
        <li key={g.id}>
          <Link href={`/goals/${g.id}`} className="-mx-2 flex items-baseline justify-between gap-4 rounded-md px-2 py-3.5 hover:bg-lichen/50">
            <span className="min-w-0">
              <span className="block break-words text-lg leading-snug">{g.name}</span>
              {showStatus ? <span className="hint">{goalStatusLabels[g.status]}</span> : null}
            </span>
            {minutes.get(g.id) ? <span className="max-w-28 shrink-0 text-right">{formatMinutes(minutes.get(g.id)!)}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <h1>Goals</h1>
        <Avatar email={email} />
      </header>
      <div className="mt-4">
        {goals.length === 0 ? <p className="py-6">No goals yet. You can log without one.</p> : null}
        {list(active, false)}
        {others.length > 0 ? (
          <details className="mt-4" open={active.length === 0}>
            <summary className="min-h-11 py-2.5 font-medium text-river">Paused, finished and let go</summary>
            {list(others, true)}
          </details>
        ) : null}
      </div>
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mt-auto bg-mist py-3 md:static md:mt-6">
        <Link href="/goals/new" className="button-main">New goal</Link>
      </div>
    </>
  );
}
