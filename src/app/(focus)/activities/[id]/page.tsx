import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityForm } from "@/components/activity-form";
import { getActivityChoices } from "@/lib/activity-form-data";
import { localDate } from "@/lib/dates";
import { idSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Edit activity" };

export default async function EditActivityPage({ params }: PageProps<"/activities/[id]">) {
  const { id } = await params;
  const { supabase, id: userId, timeZone } = await requireUser();
  if (!idSchema.safeParse(id).success) notFound();
  const { data: activity, error } = await supabase
    .from("activities")
    .select("id, local_date, text, note, category_id, minutes, goal_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!activity) notFound();
  const choices = await getActivityChoices(supabase, activity);
  return (
    <ActivityForm
      {...choices}
      userId={userId}
      timeZone={timeZone}
      today={localDate(new Date(), timeZone)}
      date={activity.local_date}
      existing={{
        id: activity.id,
        text: activity.text,
        note: activity.note ?? "",
        categoryId: activity.category_id,
        minutes: activity.minutes,
        goalId: activity.goal_id,
      }}
    />
  );
}
