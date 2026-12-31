"use client";
// The World: the valley, and the few words over it.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import type { Hour } from "./light";
import { litOf } from "./lit";
import { PLACE_IDS, PLACES, type Entry, type Town } from "./town";
import { Travel } from "./travel";
import Valley, { type Look, type Portrait, type Tier } from "./Valley";
import css from "./world.module.css";

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const minutesText = (m: number | null) => (m === null ? "No time given" : m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

const monthText = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayText = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
/** To the day or month before, and the one after. */
function Beside({ travel }: { travel: Travel }) {
  return <span className={css.pair}>{([[-1, "Earlier"], [1, "Later"]] as const).map(([d, word]) => { const other = travel.next(d); return <button key={word} className={css.button} disabled={!other} onClick={() => other && travel.go(other)}>{word}</button>; })}</span>;
}

type Goal = { id: string; name: string; text: string };

export default function World({ town, hour, goals = [], goal, onGoal, base, look, tier, home, fresh, standing, portrait, onShown, onEdit, onDay, onMonth, opens, onReady, onTier, onTravel }: { town: Town; /** The light of the user's own clock. */ hour: Hour; /** Goals with something logged, and what the database counted for each. */ goals?: Goal[]; /** One to light up from the start. */ goal?: string; onGoal?: (id: string) => void; base?: string; look?: Look; tier?: Tier; /** What stands at the top while the whole valley is shown, such as the way out. */ home?: ReactNode; /** An entry that was just saved. The World goes to it and sets it down. */ fresh?: string | null; /** It was only asked for, and stands there already. */ standing?: boolean; /** Takes the pictures for Today, before the valley is shown. */ portrait?: Portrait; onShown?: () => void; onEdit: (e: Entry) => void; /** Opens one day of the log. */ onDay: (date: string) => void; /** Opens a month's Wrapped. */ onMonth: (month: string) => void; /** The day a month's Wrapped opens, or null when it is open already. */ opens: (month: string) => string | null; onReady?: () => void; onTier?: (t: Tier) => void; onTravel?: (t: Travel) => void }) {
  const [travel] = useState(() => new Travel({ yaw: 0.05, pitch: 0.112 }, town));
  const [, redraw] = useReducer((n: number) => n + 1, 0), [open, setOpen] = useState<"places" | "goals" | null>(null), [bright, setBright] = useState(goal ?? null), [ready, setReady] = useState(false), first = useRef(true);
  useEffect(() => travel.watch(redraw), [travel]);
  useEffect(() => onTravel?.(travel), [travel, onTravel]);
  useEffect(() => { if (first.current) first.current = false; else travel.refresh(town); }, [travel, town]);
  useEffect(() => { const m = matchMedia("(prefers-reduced-motion: reduce)"), set = () => travel.setStill(m.matches); set(); m.addEventListener("change", set); return () => m.removeEventListener("change", set); }, [travel]);
  const shown = useRef<string | null>(null);
  useEffect(() => { if (ready && fresh && shown.current !== fresh) { shown.current = fresh; travel.show(fresh, !standing); onShown?.(); } }, [ready, fresh, standing, travel, onShown]);
  const built = useMemo(() => PLACE_IDS.filter((id) => town.places[id]), [town]);
  const drawn = useCallback(() => { setReady(true); onReady?.(); }, [onReady]);
  const { stop, place, entry, look: seen } = travel, day = stop === "day" ? seen : null, month = stop === "month" ? seen : null, at = place && stop !== "valley" ? PLACES[place] : null, piece = stop === "piece" ? entry : null, count = place ? travel.pieces().length : 0;
  const shining = goals.find((g) => g.id === bright) ?? null, glowing = shining?.id, lit = useMemo(() => (glowing ? litOf(town, (e) => e.goalId === glowing) : null), [town, glowing]);
  // Without flights, each new view fades in
  const view = useRef<HTMLDivElement>(null), where = [stop, place, piece?.id, seen?.date].join();
  useEffect(() => { if (travel.still) view.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease-out" }); }, [travel, where]);
  return (
    <div className={css.world} data-stop={stop}>
      <div ref={view} className={css.view}>
        <Valley town={town} travel={travel} lit={lit} hour={lit ? "quiet" : town.days.size ? hour : "morning"} portrait={portrait} base={base} look={look} tier={tier} onReady={drawn} onTier={onTier} />
      </div>
      {!ready && <p className={css.wait}>Opening the valley…</p>}
      <div className={css.top}>
        {stop === "valley" && home}
        {stop !== "valley" && <button className={css.button} onClick={() => travel.back()}>‹ Back</button>}
        {(stop === "inside" || stop === "piece") && <button className={css.button} onClick={() => travel.whole()}>Whole valley</button>}
      </div>
      <div className={css.bottom} aria-live="polite">
        {piece ? (
          <article className={css.card}>
            <p className={css.text}>{piece.text}</p>
            <p>{longDate(piece.date)}</p>
            <p>{minutesText(piece.minutes)}{piece.goal && ` · ${piece.goal}`}</p>
            <div className={css.row}>
              <button className={css.main} onClick={() => onEdit(piece)}>Edit</button>
              {([[-1, "Earlier"], [1, "Later"]] as const).map(([d, word]) => { const other = travel.beside(d); return <button key={word} className={css.button} disabled={!other} onClick={() => other && travel.open(other)}>{word}</button>; })}
            </div>
          </article>
        ) : day ? (
          <article className={css.card}>
            <p className={css.text}>{longDate(day.date)}</p>
            <ul className={css.said}>{(town.days.get(day.date) ?? []).map((e) => <li key={e.id}><span>{e.text}</span><small>{minutesText(e.minutes)}</small></li>)}</ul>
            <div className={css.row}><button className={css.main} onClick={() => onDay(day.date)}>Open this day</button><Beside travel={travel} /></div>
          </article>
        ) : month ? (
          <article className={css.card}>
            <p className={css.text}>{monthText(month.date)}</p>
            {opens(month.date) ? <p>Its Wrapped opens on {dayText(opens(month.date)!)}.</p> : null}
            <div className={css.row}>{opens(month.date) ? null : <button className={css.main} onClick={() => onMonth(month.date)}>Open {monthText(month.date).split(" ")[0]}’s Wrapped</button>}<Beside travel={travel} /></div>
          </article>
        ) : at ? (
          <p className={css.title}><b>{at.name}</b><span>{count} {count === 1 ? "entry" : "entries"}</span></p>
        ) : ready && (built.length || goals.length) ? (
          <>
            {open === "places" && <ul className={css.places}>{built.map((id) => <li key={id}><button className={css.button} onClick={() => { setOpen(null); travel.go(id); }}>{PLACES[id].name}</button></li>)}</ul>}
            {open === "goals" && <ul className={css.places}>{goals.map((g) => <li key={g.id}><button className={css.button} aria-pressed={g.id === bright} onClick={() => { setOpen(null); setBright(g.id); }}>{g.name}</button></li>)}</ul>}
            {!open && shining && <p className={css.goal}><b>{shining.name}</b><span>{shining.text}</span></p>}
            <div className={css.pair}>
              {(["places", "goals"] as const).map((what) => (what === "places" ? built : goals).length > 0 && (what === "goals" || !shining) && open !== (what === "places" ? "goals" : "places") && <button key={what} className={css.button} aria-expanded={open === what} onClick={() => setOpen(open === what ? null : what)}>{open === what ? "Close" : what === "places" ? "Places" : "Goals"}</button>)}
              {!open && shining && onGoal && <button className={css.button} onClick={() => onGoal(shining.id)}>Open goal</button>}
              {!open && shining && <button className={css.button} onClick={() => setBright(null)}>Lights off</button>}
            </div>
          </>
        ) : ready && !town.days.size ? <p className={css.title}><span>Bare ground and still water. Your first entry plants the first tree.</span></p> : null}
        {stop === "place" && place === "library" && <button className={css.button} onClick={() => travel.enter()}>Go inside</button>}
      </div>
    </div>
  );
}
