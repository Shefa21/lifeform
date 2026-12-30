import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { formatMinutes, shortMinutes } from "@/lib/minutes";
import type { WorldData } from "@/lib/world";
import type { WorldGoal } from "@/lib/world-goals";
import { isOpen, parsePeriod } from "@/lib/periods";
import { monthsOf, PLACE_IDS, PLACES, townOf } from "@/world/town";

/** The same places and pieces as the valley, in words. */
export function WorldList({ data, goals, today }: { data: WorldData; goals: WorldGoal[]; today: string }) {
  const town = townOf(data, today), { fog } = data, months = [...monthsOf(town.days.keys()).keys()].reverse(), nameOf = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const built = PLACE_IDS.filter((id) => town.places[id]);
  const heavy = fog.filter((f) => f.minutes > 0 || f.withoutMinutes > 0);
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16">
      <div className="flex gap-x-6">
        <Link href="/" className="button-quiet">Today</Link>
        <Link href="/world" className="button-quiet">Open the valley</Link>
      </div>
      <h1 className="say mt-3 text-[3.2rem]">World</h1>
      {built.length === 0 ? <p className="mt-3">{months.length ? "No buildings yet." : "Bare ground and still water. Your first entry plants the first tree."}</p> : null}
      <div className="mt-5 empty:hidden">
        {built.map((id) => {
          const pieces = [...town.places[id]!.pieces].sort((a, b) => b.date.localeCompare(a.date) || b.piece! - a.piece!);
          return (
            <details key={id}>
              <summary className="flex min-h-13 items-center justify-between gap-4 hover:text-white">
                <span className="say text-[1.7rem]">{PLACES[id].name}</span>
                <span className="hint">{pieces.length.toLocaleString("en-US")} {pieces.length === 1 ? "entry" : "entries"}</span>
              </summary>
              <ul className="pb-3">
                {pieces.map((e) => (
                  <li key={e.id} className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
                    <Link href={`/activities/${e.id}`} prefetch={false} className="block py-2.5 hover:text-white">
                      <span className="block text-lg break-words">{e.text}</span>
                      <span className="hint">{formatDate(e.date)} · {e.minutes === null ? "No time given" : shortMinutes(e.minutes)}{e.goal ? ` · ${e.goal}` : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      {goals.length ? (
        <>
          <h2 className="mt-10 opacity-80">Goals</h2>
          <ul className="mt-3">
            {goals.map((g) => (
              <li key={g.id}>
                <Link href={`/goals/${g.id}`} prefetch={false} className="block py-2.5 hover:text-white">
                  <span className="block text-lg break-words">{g.name}</span>
                  <span className="hint">{g.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {months.length ? <h2 className="mt-10 opacity-80">Mountains and trees</h2> : null}
      <div className="mt-3 empty:hidden">
        {months.map((m) => {
          const days = [...town.days.keys()].filter((d) => d.startsWith(m)).reverse();
          return (
            <details key={m}>
              <summary className="flex min-h-13 items-center justify-between gap-4 hover:text-white">
                <span className="say text-[1.7rem]">{nameOf(m)}</span>
                <span className="hint">{days.length} {days.length === 1 ? "tree" : "trees"}</span>
              </summary>
              {isOpen(parsePeriod(m)!, today) ? <Link href={`/wrapped/${m}`} className="button-quiet">Open {nameOf(m).split(" ")[0]}’s Wrapped</Link> : null}
              <ul className="pb-3">
                {days.map((d) => <li key={d}><Link href={d === today ? "/" : `/?d=${d}`} prefetch={false} className="block py-2.5 hover:text-white">{formatDate(d)}</Link></li>)}
              </ul>
            </details>
          );
        })}
      </div>
      <h2 className="mt-10 opacity-80">Fog this month</h2>
      {heavy.length === 0 ? <p className="hint">None.</p> : (
        <ul>
          {heavy.map((f) => (
            <li key={f.name} className="hint">
              {f.name}: {f.minutes > 0 ? formatMinutes(f.minutes) : null}{f.minutes > 0 && f.withoutMinutes > 0 ? ", and " : null}{f.withoutMinutes > 0 ? `${f.withoutMinutes} without a time` : null}
              {f.weeklyTarget ? `. Target: ${formatMinutes(f.weeklyTarget)} a week` : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
