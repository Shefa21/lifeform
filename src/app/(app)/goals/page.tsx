import type { Metadata } from "next";
import Link from "next/link";
import { Sentence } from "@/components/sentence";
import css from "@/components/water.module.css";
import { shortMinutes } from "@/lib/minutes";
import { must } from "@/lib/must";
import { goalStatusLabels, type GoalStatus } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Goals" };

type Goal = { id: string; name: string; status: GoalStatus };

export default async function GoalsPage() {
  const { supabase } = await requireUser();
  const [goals, totals] = await Promise.all([
    supabase.from("goals").select("id, name, status").order("created_at").then(must) as Promise<Goal[]>,
    supabase.from("goal_totals").select("goal_id, total_minutes").then(must),
  ]);
  const minutes = new Map(totals.map((t) => [t.goal_id, t.total_minutes as number]));
  const active = goals.filter((g) => g.status === "active");
  const others = goals.filter((g) => g.status !== "active");

  const list = (items: Goal[], showStatus: boolean) => (
    <ul className="space-y-8">
      {items.map((g) => (
        <li key={g.id}>
          <Link href={`/goals/${g.id}`} className="block hover:text-white">
            <Sentence text={g.name} among={goals.length} />
            <span className="mt-2 flex gap-3">
              {minutes.get(g.id) ? <span className="time">{shortMinutes(minutes.get(g.id)!)}</span> : <span>No time logged yet</span>}
              {showStatus ? <span>{goalStatusLabels[g.status]}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <h1 className="min-h-11">Goals</h1>
      <div className="mt-1 pb-10">
        {goals.length === 0 ? <p>No goals yet. You can log without one.</p> : null}
        {list(active, false)}
        {others.length > 0 ? (
          <details className="mt-8" open={active.length === 0}>
            <summary className="mb-4 min-h-11 py-2.5 text-lamp">Paused, finished and let go</summary>
            {list(others, true)}
          </details>
        ) : null}
      </div>
      <div className={css.action}>
        <Link href="/goals/new" className="button-main">New goal</Link>
      </div>
    </>
  );
}
