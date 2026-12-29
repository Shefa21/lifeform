import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { formatDate } from "@/lib/dates";
import { countActivities, formatMinutes } from "@/lib/minutes";
import { must } from "@/lib/must";
import { goalStatusLabels, idSchema, type GoalStatus } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Goal" };

const PAGE = 100;

export default async function GoalPage({ params, searchParams }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  const { show } = await searchParams;
  const { supabase } = await requireUser();
  if (!idSchema.safeParse(id).success) notFound();
  const limit = Math.min(Math.max(Number(show) || PAGE, PAGE), 1000);

  const [{ data: goal, error }, totals, activities] = await Promise.all([
    supabase.from("goals").select("*").eq("id", id).maybeSingle(),
    supabase.from("goal_totals").select("*").eq("goal_id", id).then(must),
    supabase
      .from("activities")
      .select("id, text, minutes, local_date")
      .eq("goal_id", id)
      .order("local_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .limit(limit)
      .then(must),
  ]);
  if (error) throw new Error(error.message);
  if (!goal) notFound();
  const total = totals[0];

  return (
    <div className="pb-8">
      <Link href="/goals" className="button-quiet">All goals</Link>
      <h1 className="mt-1 break-words">{goal.name}</h1>
      <p className="hint">{goalStatusLabels[goal.status as GoalStatus]}</p>

      <p className="mt-5 text-xl font-semibold">{total.total_minutes > 0 ? `${formatMinutes(total.total_minutes)} logged` : "No time logged yet"}</p>
      {total.activity_count > 0 ? (
        <p className="hint">
          {countActivities(total.activity_count)}
          {total.without_minutes > 0 ? `, ${total.without_minutes} without minutes` : ""}
        </p>
      ) : null}

      <dl className="mt-5 space-y-3 border-y border-lichen py-4 break-words whitespace-pre-line [&_dt]:font-semibold">
        <div>
          <dt>Starting point</dt>
          <dd>{goal.starting_point}</dd>
        </div>
        {goal.target ? (
          <div>
            <dt>Target</dt>
            <dd>{goal.target}</dd>
          </div>
        ) : null}
        {goal.target_date ? (
          <div>
            <dt>Date</dt>
            <dd>{formatDate(goal.target_date, "short")}</dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-5">
        <Link href={`/goals/${id}/edit`} className="button-main">Edit goal</Link>
      </div>

      {activities.length > 0 ? (
        <section className="mt-8" aria-labelledby="activities">
          <h2 id="activities" className="label">Activities</h2>
          <ActivityList rows={activities.map((a) => ({ ...a, detail: formatDate(a.local_date, "short") }))} />
          {total.activity_count > activities.length && limit < 1000 ? (
            <Link href={`/goals/${id}?show=${limit + PAGE}`} scroll={false} className="button-quiet">Show more</Link>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
