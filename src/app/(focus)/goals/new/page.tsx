import type { Metadata } from "next";
import { GoalForm } from "@/components/goal-form";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "New goal" };

export default async function NewGoalPage() {
  await requireUser();
  return <GoalForm />;
}
