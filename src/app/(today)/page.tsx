import { ActivityForm } from "@/components/activity-form";
import { TimeZoneNotice } from "@/components/time-zone-notice";
import { Today } from "@/components/today";
import { getPastActivities } from "@/lib/activity-form-data";
import { FIRST_DAY, isDate, localDate, localHour } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { hourOf, stageOf } from "@/lib/today";
import { pictureOf, scaleOf } from "@/world/objects";
import { isPlace, PLACES } from "@/world/town";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { d, new: saved } = await searchParams;
  const { supabase, id, timeZone, worldOn } = await requireUser();
  const now = new Date(), today = localDate(now, timeZone);
  const date = isDate(d) && d <= today && d >= FIRST_DAY ? d : today;

  const [activities, categories, goals, past, newest, all] = await Promise.all([
    supabase.from("activities").select("id, text, minutes, category_id, goal_id, world_pieces(place, piece)").eq("local_date", date).order("created_at").order("id").then(must),
    supabase.from("categories").select("id, name, hidden, place").order("sort_order").order("created_at").then(must),
    supabase.from("goals").select("id, name, status").order("created_at").then(must),
    getPastActivities(supabase),
    supabase.from("activities").select("id").order("created_at", { ascending: false }).limit(20).then(must),
    supabase.from("activities").select("id", { count: "exact", head: true }),
  ]);
  const category = new Map(categories.map((c) => [c.id, c])), goal = new Map(goals.map((g) => [g.id, g.name]));
  const entries = activities.map((a) => {
    const c = category.get(a.category_id), place = isPlace(c?.place) ? c.place : null;
    const piece = (a.world_pieces as { place: string; piece: number }[]).find((p) => p.place === place)?.piece ?? null;
    return {
      id: a.id as string, text: a.text as string, minutes: a.minutes as number | null,
      about: [c?.name, a.goal_id ? goal.get(a.goal_id) : null].filter(Boolean).join(", "),
      picture: pictureOf(place, piece), thing: place && piece !== null ? PLACES[place].piece : "The tree of this day", scale: scaleOf(a.minutes),
    };
  });

  return (
    <Today
      userId={id}
      date={date}
      today={today}
      timeZone={timeZone}
      hour={hourOf(localHour(now, timeZone))}
      stage={stageOf(all.count ?? 0)}
      entries={entries}
      saved={typeof saved === "string" ? saved : undefined}
      worldOn={worldOn}
      notice={<TimeZoneNotice timeZone={timeZone} />}
    >
      <ActivityForm
        key={`${date} ${newest[0]?.id}`}
        line
        userId={id}
        timeZone={timeZone}
        today={today}
        date={date}
        categories={categories.filter((c) => !c.hidden).map(({ id, name }) => ({ id, name }))}
        goals={goals.filter((g) => g.status === "active").map(({ id, name }) => ({ id, name }))}
        past={past}
        savedIds={newest.map((a) => a.id)}
      />
    </Today>
  );
}
