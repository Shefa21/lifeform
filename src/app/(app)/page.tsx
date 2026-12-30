import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { DayNav } from "@/components/day-nav";
import { NewPiece } from "@/components/new-piece";
import { TimeZoneNotice } from "@/components/time-zone-notice";
import { FIRST_DAY, isDate, localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { d, new: saved } = await searchParams;
  const { supabase, email, timeZone, worldOn } = await requireUser();
  const today = localDate(new Date(), timeZone);
  const date = isDate(d) && d <= today && d >= FIRST_DAY ? d : today;

  const [activities, categories, goals] = await Promise.all([
    supabase.from("activities").select("id, text, minutes, note, category_id, goal_id").eq("local_date", date).order("created_at").order("id").then(must),
    supabase.from("categories").select("id, name").then(must),
    supabase.from("goals").select("id, name").then(must),
  ]);
  const added = worldOn ? activities.find((a) => a.id === saved) : undefined;
  const names = new Map([...categories, ...goals].map((x) => [x.id, x.name]));

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <DayNav date={date} today={today} timeZone={timeZone} />
        <Avatar email={email} />
      </header>
      <TimeZoneNotice timeZone={timeZone} />
      <div className="mt-4">
        {activities.length > 0 ? (
          <ActivityList
            rows={activities.map((a) => ({
              ...a,
              detail: [names.get(a.category_id), a.goal_id ? names.get(a.goal_id) : null].filter(Boolean).join(", "),
            }))}
          />
        ) : (
          <p className="py-6">{date === today ? "Nothing here yet. What did you do today?" : "Nothing here yet. What did you do this day?"}</p>
        )}
        {added ? <NewPiece id={added.id} categoryId={added.category_id} thisMonth={date.slice(0, 7) === today.slice(0, 7)} /> : null}
      </div>
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] mt-auto bg-mist py-3 md:static md:mt-6">
        <Link href={date === today ? "/activities/new" : `/activities/new?d=${date}`} className="button-main">
          Add
        </Link>
      </div>
    </>
  );
}
