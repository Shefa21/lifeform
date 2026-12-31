"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { partsOf, sentenceOf, type Screen } from "@/lib/story";
import type { Paint } from "@/lib/story-colours";
import { WIDE } from "@/lib/own-valley";
import { NextChange, type NextChangeProps } from "./next-change";
import { useStoryValley, type Journey } from "./story-valley";
import { isBangla, longestWord, type Hour } from "@/lib/today";

const HOLD_MS = 250;
// Words over the valley: paper and lamp light, with the picture darkened just enough behind them
const onValley: Paint = { ground: "#131B25", text: "#F7F1E5", mark: "#F4BD6E", name: "#F7F1E5" };
const shades = {
  light: "bg-linear-to-t from-black/75 via-black/10 via-45% to-black/15",
  half: "bg-linear-to-t from-black/75 via-black/45 via-50% to-black/10",
  full: "bg-linear-to-t from-black/70 via-black/60 via-70% to-black/15",
};
/** One piece is looked at. The words stay small and low, so that it can be seen. */
const closeUp = (s: Screen) => !!s.about && ("entry" in s.about || "month" in s.about);
const shadeOf = (s: Screen, written: boolean): keyof typeof shades => (s.kind === "bars" || s.kind === "changes" ? "full" : s.kind === "cover" || written || closeUp(s) ? "light" : "half");
const seconds = (s: Screen) => (s.kind === "bars" ? 11 : s.kind === "goal" || s.kind === "changes" ? 9 : 6);

type Props = { screens: Screen[]; paints: Paint[]; title: string; /** The valley behind the first and last screen. */ stage: string; hour: Hour; /** Lets it travel through the valley. */ journey?: Journey; /** The question at the end of a month. */ next?: NextChangeProps };

export function Story({ screens, paints, title, stage, hour, journey, next }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef<number | null>(null);
  const last = screens.length - 1;
  const screen = screens[index];
  const valley = useStoryValley(journey, screens, index);
  const own = paints[index % paints.length], paint = valley.on ? { ...onValley, name: own.name } : own;
  const onWater = screen.kind === "cover" || screen.kind === "end";
  const go = (step: number) => setIndex((i) => Math.min(Math.max(i + step, 0), last));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && (e.target as Element).closest?.("form")) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, last));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
      else if (e.key === "Escape") router.push("/wrapped");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, router]);

  return (
    <main
      aria-label={`${title}, Wrapped`}
      className="fixed inset-0 flex touch-manipulation flex-col overflow-hidden transition-colors duration-500 select-none [-webkit-touch-callout:none]"
      data-hour={hour}
      style={onWater || valley.on ? undefined : { background: paint.ground, color: paint.text }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as Element).closest("a, button, form")) return;
        pressedAt.current = e.timeStamp;
        setPaused(true);
      }}
      onPointerUp={(e) => {
        const from = pressedAt.current;
        pressedAt.current = null;
        setPaused(false);
        if (from === null || e.timeStamp - from > HOLD_MS) return;
        go(e.clientX < window.innerWidth / 3 ? -1 : 1);
      }}
      onPointerCancel={() => {
        pressedAt.current = null;
        setPaused(false);
      }}
    >
      {onWater ? <Valley stage={stage} hour={hour} /> : null}
      {valley.scene}
      {valley.on ? <span aria-hidden className={`absolute inset-0 transition-opacity duration-700 ${shades[shadeOf(screen, valley.written)]}`} /> : null}
      <div className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex gap-1" aria-hidden>
          {screens.map((s, i) => (
            <span key={i} className="relative h-1 flex-1 overflow-hidden">
              <span className="absolute inset-0 bg-current opacity-30" />
              {i < index ? <span className="absolute inset-0 bg-current" /> : null}
              {i === index ? (
                <span
                  key={index}
                  className="story-timer absolute inset-0 bg-current"
                  style={{ animationDuration: `${seconds(s)}s`, animationPlayState: paused || valley.wait ? "paused" : "running" }}
                  onAnimationEnd={() => go(1)}
                />
              ) : null}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <p>{index === 0 ? "" : title}</p>
          <Link href="/wrapped" aria-label="Close" className="-mr-3 flex size-12 items-center justify-center text-3xl leading-none">
            ×
          </Link>
        </div>

        <div key={index} aria-live="polite" className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <ScreenView screen={screen} paint={paint} written={valley.written} small={valley.on && closeUp(screen)} more={!!next} />
          {screen.kind === "end" && next ? <div className="story-rise pb-[max(3.5rem,env(safe-area-inset-bottom))]" style={{ animationDelay: "700ms" }}><NextChange key={`${next.chosen?.category_id}${next.chosen?.direction}`} {...next} /></div> : null}
        </div>

        {/* For the keyboard. Unseen, they must not take a tap meant for what lies below them */}
        <div className="pointer-events-none absolute inset-x-6 bottom-2 flex justify-between opacity-0 focus-within:pointer-events-auto focus-within:opacity-100">
          <button type="button" className="min-h-11 px-2 underline" disabled={index === 0} onClick={() => go(-1)}>Back</button>
          <button type="button" className="min-h-11 px-2 underline" disabled={index === last} onClick={() => go(1)}>Next</button>
        </div>
      </div>
    </main>
  );
}

const lang = (text: string) => (isBangla(text) ? "bn" : undefined);
/** As large as fits: at most `most` hundredths of the screen's width, and never so large that the longest word breaks. */
const fit = (text: string, most: number, rem: number, tall = 14) => ({ fontSize: `min(${most}vw, ${tall}svh, ${(84 / longestWord(text)).toFixed(1)}vw, ${(44 / longestWord(text)).toFixed(1)}rem, ${rem}rem)` });
const big = (text: string) => (text.length > 60 ? fit(text, 10, 3.6) : text.length > 24 ? fit(text, 17, 6.4) : fit(text, 34, 11, 19));
const huge = "say text-balance";
/** Never "2 hours 1" and then "minute". Only a number that is too wide for the screen stands above its word. */
const Together = ({ text }: { text: string }) => partsOf(text).map((p, i) => <Fragment key={i}>{i ? " " : ""}{p.includes(" ") ? <span className="inline-block">{p}</span> : p}</Fragment>);
const side = "say text-[clamp(1.7rem,7.4vw,2.6rem)] leading-[1.05]!";
const around = "text-[clamp(1.4rem,6.2vw,2.2rem)] leading-tight text-pretty break-words";
/** Every screen stands where the cover's words do. */
const low = "mt-auto pb-[max(4.5rem,env(safe-area-inset-bottom))] [@media(max-height:720px)]:pb-12";

/** The valley as it had grown by then. Its dark water carries the title. */
function Valley({ stage, hour }: { stage: string; hour: Hour }) {
  return (
    <picture>
      <source media={WIDE} srcSet={`/today/${stage}-wide-${hour}.webp`} />
      <img src={`/today/${stage}-tall-${hour}.webp`} alt="" className="absolute inset-0 size-full object-cover object-top" />
      <span className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/55 to-transparent" />
    </picture>
  );
}

function ScreenView({ screen: s, paint, written, small, more }: { small: boolean; screen: Screen; paint: Paint; /** The number stands in the valley, so here it is only part of the sentence. */ written: boolean; /** Something follows below. */ more: boolean }) {
  switch (s.kind) {
    case "cover":
      return (
        <>
          <h1 className={`story-rise mt-auto ${huge}`} style={{ ...fit(s.title, 23, 9.5), color: paint.name }}>{s.title}</h1>
          <p className="story-rise mt-3 pb-[max(4.5rem,env(safe-area-inset-bottom))] text-xl" style={{ animationDelay: "250ms" }}>{s.line}</p>
        </>
      );
    case "fact":
      if (written) return (
        <div className={low}>
          <p className={`story-rise ${side}`} lang={lang(s.after ?? "")}><Together text={sentenceOf(s)} /></p>
          {s.note ? <p className="story-rise pt-3 text-lg" style={{ animationDelay: "300ms" }}>{s.note}</p> : null}
        </div>
      );
      return (
        <div className={`${low} space-y-3`}>
          {s.before ? <p className={`story-rise ${around}`}>{s.before}</p> : null}
          <p className={`story-rise ${huge}`} lang={lang(s.big)} style={{ ...(small ? fit(s.big, 13, 4) : big(s.big)), animationDelay: "150ms" }}><Together text={s.big} /></p>
          {s.after ? <p className={`story-rise ${around} line-clamp-5`} lang={lang(s.after)} style={{ animationDelay: "300ms" }}>{s.after}</p> : null}
          {s.note ? <p className="story-rise pt-4 text-lg" style={{ animationDelay: "450ms" }}>{s.note}</p> : null}
        </div>
      );
    case "bars": {
      const tight = s.bars.length > 8;
      return (
        <div className={low}>
          <h2 className={`story-rise ${side}`}>{s.title}</h2>
          <ul className={`mt-5 [@media(max-height:720px)]:mt-3 ${tight ? "space-y-2 [@media(max-height:720px)]:space-y-0.5" : "space-y-4"}`}>
            {s.bars.map((b, i) => (
              <li key={b.label + i}>
                <div className={`flex items-baseline justify-between gap-4 leading-snug ${tight ? "text-base [@media(max-height:720px)]:leading-tight" : "text-lg"}`}>
                  <span className="min-w-0 truncate">{b.label}</span>
                  <span className="shrink-0">{b.text}</span>
                </div>
                <div className={`mt-0.5 ${tight ? "h-2 [@media(max-height:720px)]:h-1.5" : "h-3"}`}>
                  {b.size > 0 ? (
                    <div className="story-grow h-full min-w-1" style={{ width: `${b.size * 100}%`, background: paint.mark, animationDelay: `${i * 50}ms` }} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {s.note ? <p className="mt-4">{s.note}</p> : null}
        </div>
      );
    }
    case "changes":
      return (
        <div className={low}>
          <h2 className={`story-rise ${side}`}>{s.title}</h2>
          <dl className="mt-6 space-y-4">
            {s.rows.map((r, i) => (
              <div key={r.label} className="story-rise" style={{ animationDelay: `${150 + i * 90}ms` }}>
                <dt className="truncate text-lg">{r.label}</dt>
                <dd className={side}>{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "goal":
      return (
        <div className={low}>
          <h2 className={`story-rise ${huge} line-clamp-4`} lang={lang(s.name)} style={big(s.name)}>{s.name}</h2>
          <dl className="mt-8 space-y-6 [&_dt]:text-lg">
            <div className="story-rise" style={{ animationDelay: "200ms" }}>
              <dt>Then</dt>
              <dd className={`${side} line-clamp-4`} lang={lang(s.then)}>{s.then}</dd>
            </div>
            <div className="story-rise" style={{ animationDelay: "500ms" }}>
              <dt>Now</dt>
              <dd className={side}>{s.now}</dd>
            </div>
            {s.target ? (
              <div className="story-rise" style={{ animationDelay: "700ms" }}>
                <dt>Target</dt>
                <dd className="line-clamp-3 text-xl">{s.target}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      );
    case "end":
      return (
        <>
          <h2 className={`story-rise mt-auto ${huge}`} style={{ ...fit(s.title, 18, 7), color: paint.name }}>{s.title}</h2>
          <ul className={`mt-4 space-y-1 text-xl ${more ? "" : "pb-[max(4.5rem,env(safe-area-inset-bottom))]"}`}>
            {s.lines.map((line, i) => (
              <li key={line} className="story-rise" style={{ animationDelay: `${200 + i * 120}ms` }}>{line}</li>
            ))}
          </ul>
        </>
      );
  }
}
