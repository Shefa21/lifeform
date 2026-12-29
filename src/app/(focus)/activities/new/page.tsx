import type { Metadata } from "next";
import { ActivityForm } from "@/components/activity-form";
import { getActivityChoices, getPastActivities } from "@/lib/activity-form-data";
import { FIRST_DAY, isDate, localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Add activity" };

export default async function NewActivityPage({ searchParams }: PageProps<"/activities/new">) {
  const { d } = await searchParams;
  const { supabase, id, timeZone } = await requireUser();
  const today = localDate(new Date(), timeZone);
  const [choices, past, saved] = await Promise.all([
    getActivityChoices(supabase),
    getPastActivities(supabase),
    supabase.from("activities").select("id").order("created_at", { ascending: false }).limit(20).then(must),
  ]);
  return (
    <ActivityForm
      {...choices}
      userId={id}
      timeZone={timeZone}
      today={today}
      date={isDate(d) && d <= today && d >= FIRST_DAY ? d : today}
      past={past}
      savedIds={saved.map((a) => a.id)}
    />
  );
}
