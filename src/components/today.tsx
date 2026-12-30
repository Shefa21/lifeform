import Link from "next/link";
import type { ReactNode } from "react";
import { DayNav } from "./day-nav";
import { Offline } from "./offline";
import { SetDown } from "./set-down";
import { Tabs } from "./tabs";
import css from "./today.module.css";
import { shortMinutes } from "@/lib/minutes";
import { isBangla, sizeFor, type Hour } from "@/lib/today";

export type Said = {
  id: string; text: string; minutes: number | null;
  /** Category and goal. */
  about: string;
  /** Which picture in /today, what it is, and how large: 0.62 to 1. */
  picture: string; thing: string; scale: number;
};
type Props = { date: string; today: string; timeZone: string; hour: Hour; stage: string; entries: Said[]; /** The entry that was just saved. */ saved?: string; worldOn: boolean; notice?: ReactNode; /** The line to write on. */ children: ReactNode };

/** The day, written across the valley. One picture is loaded: the one for this screen and this light. */
export function Today({ date, today, timeZone, hour, stage, entries, saved, worldOn, notice, children }: Props) {
  return (
    <main className={css.today} data-hour={hour} data-count={entries.length} data-past={date === today ? undefined : ""}>
      <picture className={css.valley}>
        <source media="(min-aspect-ratio: 1/1) and (min-width: 56rem)" srcSet={`/today/${stage}-wide-${hour}.webp`} />
        {/* A plain picture on purpose: it is already the right size, and must not wait for any code */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/today/${stage}-tall-${hour}.webp`} alt="" fetchPriority="high" />
      </picture>
      <DayNav date={date} today={today} timeZone={timeZone} hour={hour} className={css.date} />
      <div className={css.note}>{notice}<Offline /></div>
      {entries.length ? (
        <ol className={css.day}>
          {entries.map((e) => (
            <li key={e.id} className={css.entry} data-new={e.id === saved ? "" : undefined} style={{ "--fit": sizeFor(e.text, entries.length), "--scale": e.scale } as React.CSSProperties}>
              <Thing entry={e} href={worldOn ? `/world?${e.id === saved ? "new" : "at"}=${e.id}` : undefined} />
              <Link href={`/activities/${e.id}`} className={css.said}>
                <span className={css.text} lang={isBangla(e.text) ? "bn" : undefined}>{e.text}</span>
                <span className={css.small}>{e.minutes ? <span className={css.time}>{shortMinutes(e.minutes)}</span> : null}{e.about}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : null}
      {saved ? <SetDown key={saved} /> : null}
      <div className={css.foot}>
        {children}
        <Tabs world={worldOn} quiet={css.tabs} />
      </div>
    </main>
  );
}

function Thing({ entry, href }: { entry: Said; href?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  const picture = <img src={`/today/${entry.picture}.webp`} alt="" width={224} height={224} />, both = <>{picture}{picture}</>;
  return href ? <Link href={href} className={css.object} aria-label={`${entry.thing}. See it in your valley`} prefetch={false}>{both}</Link> : <span className={css.object}>{both}</span>;
}
