import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { formatMinutes } from "@/lib/minutes";
import type { WorldData } from "@/lib/world";
import { PLACE_IDS, PLACES, type Town } from "@/world/town";

/** The same places and pieces as the valley, in words. */
export function WorldList({ town, fog }: { town: Town; fog: WorldData["fog"] }) {
  const built = PLACE_IDS.filter((id) => town.places[id]);
  const heavy = fog.filter((f) => f.minutes > 0 || f.withoutMinutes > 0);
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16">
      <div className="flex gap-x-6">
        <Link href="/" className="button-quiet">Today</Link>
        <Link href="/world" className="button-quiet">Open the valley</Link>
      </div>
      <h1 className="mt-1">World</h1>
      {built.length === 0 ? <p className="mt-3">Nothing is built here yet. Your first entry begins it.</p> : null}
      <div className="mt-5 divide-y divide-lichen border-y border-lichen empty:hidden">
        {built.map((id) => {
          const pieces = [...town.places[id]!.pieces].sort((a, b) => b.date.localeCompare(a.date) || b.piece! - a.piece!);
          return (
            <details key={id}>
              <summary className="flex min-h-13 items-center justify-between gap-4 hover:bg-lichen/50">
                <span className="font-semibold">{PLACES[id].name}</span>
                <span className="hint">{pieces.length.toLocaleString("en-US")} {pieces.length === 1 ? "entry" : "entries"}</span>
              </summary>
              <ul className="pb-3">
                {pieces.map((e) => (
                  <li key={e.id} className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
                    <Link href={`/activities/${e.id}`} prefetch={false} className="block py-2.5 hover:bg-lichen/50">
                      <span className="block break-words">{e.text}</span>
                      <span className="hint">{formatDate(e.date)} · {e.minutes === null ? "No time given" : formatMinutes(e.minutes)}{e.goal ? ` · ${e.goal}` : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      <h2 className="mt-8 font-semibold">Fog this month</h2>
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
