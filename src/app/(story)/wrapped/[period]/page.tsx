import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Story } from "@/components/story";
import { formatDate, localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { isOpen, parsePeriod } from "@/lib/periods";
import { buildStory, wrappedSchema } from "@/lib/story";
import { paintsFor } from "@/lib/story-colours";
import { requireUser } from "@/lib/supabase";
import { changesFor } from "@/lib/month-change";
import { stageOf } from "@/lib/today";
import { worldSchema } from "@/lib/world";
import { goalsInWorld } from "@/lib/world-goals";

export const metadata: Metadata = { title: "Wrapped" };

export default async function StoryPage({ params }: PageProps<"/wrapped/[period]">) {
  const period = parsePeriod((await params).period);
  const { supabase, timeZone, preview, worldOn } = await requireUser();
  if (!period) notFound();
  const today = localDate(new Date(), timeZone), closed = !preview && !isOpen(period, today);
  const wrapped = closed
    ? null
    : wrappedSchema.parse(
        must(
          await supabase.rpc("wrapped", {
            start_date: period.start,
            end_date: period.end,
            previous_start: period.previousStart,
            previous_end: period.previousEnd,
          }),
        ),
      );

  if (!wrapped || wrapped.activities === 0) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-5 pt-16">
        <h1 className="say text-[3.2rem]">{period.title}</h1>
        <p>{closed ? `Opens on ${formatDate(period.end)}.` : "Nothing was logged in this time."}</p>
        <Link href="/wrapped" className="button-quiet">Back to Wrapped</Link>
      </main>
    );
  }
  // The cover shows the valley as grown as it was when this time ended
  const [{ less, chosen, next }, journey, { count }] = await Promise.all([
    changesFor(supabase, period, preview ? period.end : today),
    worldOn ? supabase.rpc("world_data", { today: period.end }).then(must).then(async (data) => ({ data: (await goalsInWorld(supabase, worldSchema.parse(data))).data, start: period.start, end: period.end })) : undefined,
    supabase.from("activities").select("id", { count: "exact", head: true }).lte("local_date", period.end),
  ]);
  return <Story journey={journey} next={next} stage={stageOf(count ?? 0)} hour={period.kind === "month" ? "evening" : "night"} screens={buildStory(period, wrapped, { less, chosen })} paints={paintsFor(period)} title={period.title} />;
}
