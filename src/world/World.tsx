"use client";
// The World: the valley, and the few words over it.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { PLACE_IDS, PLACES, type Entry, type Town } from "./town";
import { Travel } from "./travel";
import Valley, { type Look, type Tier } from "./Valley";
import css from "./world.module.css";

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const minutesText = (m: number | null) => (m === null ? "No time given" : m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

export default function World({ town, base, look, tier, home, onEdit, onReady, onTier, onTravel }: { town: Town; base?: string; look?: Look; tier?: Tier; /** What stands at the top while the whole valley is shown, such as the way out. */ home?: ReactNode; onEdit: (e: Entry) => void; onReady?: () => void; onTier?: (t: Tier) => void; onTravel?: (t: Travel) => void }) {
  const [travel] = useState(() => new Travel({ yaw: 0.05, pitch: 0.112 }, town));
  const [, redraw] = useReducer((n: number) => n + 1, 0), [open, setOpen] = useState(false), [ready, setReady] = useState(false), first = useRef(true);
  useEffect(() => travel.watch(redraw), [travel]);
  useEffect(() => onTravel?.(travel), [travel, onTravel]);
  useEffect(() => { if (first.current) first.current = false; else travel.refresh(town); }, [travel, town]);
  useEffect(() => { const m = matchMedia("(prefers-reduced-motion: reduce)"), set = () => travel.setStill(m.matches); set(); m.addEventListener("change", set); return () => m.removeEventListener("change", set); }, [travel]);
  const built = useMemo(() => PLACE_IDS.filter((id) => town.places[id]), [town]);
  const drawn = useCallback(() => { setReady(true); onReady?.(); }, [onReady]);
  const { stop, place, entry } = travel, at = place && stop !== "valley" ? PLACES[place] : null, piece = stop === "piece" ? entry : null, count = place ? travel.pieces().length : 0;
  return (
    <div className={css.world} data-stop={stop}>
      <div key={travel.still ? stop + (piece?.id ?? "") : ""} className={travel.still ? css.cut : css.view}>
        <Valley town={town} travel={travel} base={base} look={look} tier={tier} onReady={drawn} onTier={onTier} />
      </div>
      {!ready && <p className={css.wait}>Opening the valley…</p>}
      <div className={css.top}>
        {!at && home}
        {at && <button className={css.button} onClick={() => travel.back()}>‹ Back</button>}
        {at && stop !== "place" && <button className={css.button} onClick={() => travel.whole()}>Whole valley</button>}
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
        ) : at ? (
          <p className={css.title}><b>{at.name}</b><span>{count} {count === 1 ? "entry" : "entries"}</span></p>
        ) : ready && built.length ? (
          <>
            {open && <ul className={css.places}>{built.map((id) => <li key={id}><button className={css.button} onClick={() => { setOpen(false); travel.go(id); }}>{PLACES[id].name}</button></li>)}</ul>}
            <button className={css.button} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Places"}</button>
          </>
        ) : ready ? <p className={css.title}><span>Nothing is built here yet. Your first entry begins it.</span></p> : null}
        {stop === "place" && place === "library" && <button className={css.button} onClick={() => travel.enter()}>Go inside</button>}
      </div>
    </div>
  );
}
