import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoalForm } from "@/components/goal-form";
import { must } from "@/lib/must";
import { idSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Edit goal" };

export default async function EditGoalPage({ params }: PageProps<"/goals/[id]/edit">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!idSchema.safeParse(id).success) notFound();
  const [{ data: goal, error }, totals] = await Promise.all([
    supabase.from("goals").select("id, name, starting_point, target, target_date, status").eq("id", id).maybeSingle(),
    supabase.from("goal_totals").select("activity_count").eq("goal_id", id).then(must),
  ]);
  if (error) throw new Error(error.message);
  if (!goal) notFound();
  return (
    <GoalForm
      existing={{ ...goal, target: goal.target ?? "", target_date: goal.target_date ?? "" }}
      canDelete={totals[0]?.activity_count === 0}
    />
  );
}
