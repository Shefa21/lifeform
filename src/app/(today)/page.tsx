import { ActivityForm } from "@/components/activity-form";
import { TimeZoneNotice } from "@/components/time-zone-notice";
import { Today } from "@/components/today";
import { getPastActivities } from "@/lib/activity-form-data";
import { FIRST_DAY, isDate, localDate, localHour } from "@/lib/dates";
import { must } from "@/lib/must";
import { requireUser } from "@/lib/supabase";
import { hourOf, pieceFromId, stageOf } from "@/lib/today";
import { WORLD_READY } from "@/lib/world-ready";
import { pictureOf, scaleOf } from "@/world/objects";
import { isPlace, PLACES, STARTING } from "@/world/town";

type Row = { id: string; text: string; minutes: number | null; category_id: string; goal_id: string | null; world_pieces?: { place: string; piece: number }[] };
/** Where a category builds. Before the World is ready, the starting categories stand where they will stand then. */
const placeOf = (c?: { name: string; place?: string | null }) => {
  const place = WORLD_READY ? c?.place : STARTING[c?.name ?? ""]?.place;
  return isPlace(place) ? place : null;
};

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { d, new: saved } = await searchParams;
  const { supabase, id, timeZone, worldOn } = await requireUser();
  const now = new Date(), today = localDate(now, timeZone);
  const date = isDate(d) && d <= today && d >= FIRST_DAY ? d : today;

  const [activities, categories, goals, past, newest, all] = await Promise.all([
    supabase.from("activities").select(WORLD_READY ? "*, world_pieces(place, piece)" : "*").eq("local_date", date).order("created_at").order("id").then(must),
    supabase.from("categories").select("*").order("sort_order").order("created_at").then(must),
    supabase.from("goals").select("id, name, status").order("created_at").then(must),
    getPastActivities(supabase),
    supabase.from("activities").select("id").order("created_at", { ascending: false }).limit(20).then(must),
    supabase.from("activities").select("id", { count: "exact", head: true }),
  ]);
  const category = new Map(categories.map((c) => [c.id, c])), goal = new Map(goals.map((g) => [g.id, g.name]));
  const entries = (activities as unknown as Row[]).map((a) => {
    const c = category.get(a.category_id), place = placeOf(c);
    const piece = WORLD_READY ? (a.world_pieces?.find((p) => p.place === place)?.piece ?? null) : pieceFromId(a.id);
    return {
      id: a.id, text: a.text, minutes: a.minutes,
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
