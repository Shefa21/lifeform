import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { Sentence } from "@/components/sentence";
import { formatDate } from "@/lib/dates";
import { countActivities, shortMinutes } from "@/lib/minutes";
import { must } from "@/lib/must";
import { goalStatusLabels, idSchema, type GoalStatus } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Goal" };

const PAGE = 100;

export default async function GoalPage({ params, searchParams }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  const { show } = await searchParams;
  const { supabase, worldOn } = await requireUser();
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
    <div className="pb-12">
      <Link href="/goals" className="button-quiet">All goals</Link>
      <Sentence as="h1" className="mt-3" text={goal.name} among={1} />
      <p className="mt-3 flex flex-wrap gap-x-3">
        {total.total_minutes > 0 ? <span className="time">{shortMinutes(total.total_minutes)}</span> : <span>No time logged yet</span>}
        <span>{goalStatusLabels[goal.status as GoalStatus]}</span>
        {total.activity_count > 0 ? (
          <span>
            {countActivities(total.activity_count)}
            {total.without_minutes > 0 ? `, ${total.without_minutes} without minutes` : ""}
          </span>
        ) : null}
      </p>

      <dl className="mt-10 grid gap-x-10 gap-y-6 break-words whitespace-pre-line md:grid-cols-2 [&_dd]:text-xl [&_dd]:leading-snug [&_dt]:mb-0.5 [&_dt]:opacity-80">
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

      <div className="mt-4 flex flex-wrap gap-x-6">
        <Link href={`/goals/${id}/edit`} className="button-quiet">Edit goal</Link>
        {worldOn && total.activity_count > 0 ? <Link href={`/world?goal=${id}`} className="button-quiet" prefetch={false}>See it in your valley</Link> : null}
      </div>

      {activities.length > 0 ? (
        <section className="mt-10" aria-labelledby="activities">
          <h2 id="activities" className="mb-4 opacity-80">Activities</h2>
          <ActivityList rows={activities.map((a) => ({ ...a, detail: formatDate(a.local_date, "short") }))} />
          {total.activity_count > activities.length && limit < 1000 ? (
            <Link href={`/goals/${id}?show=${limit + PAGE}`} scroll={false} className="button-quiet mt-6">Show more</Link>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
