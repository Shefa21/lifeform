import { Water } from "@/components/water";
import css from "@/components/water.module.css";
import { localDate, localHour } from "@/lib/dates";
import { requireUser } from "@/lib/supabase";
import { hourOf, stageOf } from "@/lib/today";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, id, timeZone, worldOn } = await requireUser();
  const now = new Date(), { count } = await supabase.from("activities").select("id", { count: "exact", head: true });
  return (
    <Water userId={id} today={localDate(now, timeZone)} timeZone={timeZone} hour={hourOf(localHour(now, timeZone))} stage={stageOf(count ?? 0)} worldOn={worldOn}>
      <div className={css.body}>{children}</div>
    </Water>
  );
}
