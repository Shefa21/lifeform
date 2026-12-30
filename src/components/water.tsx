import type { ReactNode } from "react";
import { FollowClock } from "./follow-clock";
import { Tabs } from "./tabs";
import { ValleyPicture } from "./valley-picture";
import css from "./water.module.css";
import type { Hour } from "@/lib/today";

type Props = { userId: string; today: string; timeZone: string; hour: Hour; stage: string; worldOn: boolean; /** Another day than today. */ past?: boolean; /** Today: how many entries it has. */ count?: number; /** What stands just above the ways out. */ line?: ReactNode; children: ReactNode };

/** The valley above, dark water below, and the ways out at the foot. One picture is loaded: the one for this screen and this light. */
export function Water({ userId, today, timeZone, hour, stage, worldOn, past, count, line, children }: Props) {
  return (
    <main className={css.page} data-hour={hour} data-today={count === undefined ? undefined : ""} data-count={count} data-past={past ? "" : undefined}>
      <ValleyPicture userId={userId} stage={stage} hour={hour} className={css.valley} />
      <FollowClock today={today} timeZone={timeZone} hour={hour} />
      {children}
      <div className={css.foot}>
        {line}
        <Tabs world={worldOn} className={css.tabs} />
      </div>
    </main>
  );
}
