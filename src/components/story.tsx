"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Screen } from "@/lib/story";
import type { Paint } from "@/lib/story-colours";

const HOLD_MS = 250;
const seconds = (s: Screen) => (s.kind === "bars" ? 11 : s.kind === "goal" || s.kind === "changes" ? 9 : 6);

export function Story({ screens, paints, title }: { screens: Screen[]; paints: Paint[]; title: string }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef<number | null>(null);
  const last = screens.length - 1;
  const screen = screens[index];
  const paint = paints[index % paints.length];
  const go = (step: number) => setIndex((i) => Math.min(Math.max(i + step, 0), last));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
      style={{ background: paint.ground, color: paint.text }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as Element).closest("a, button")) return;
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
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex gap-1" aria-hidden>
          {screens.map((s, i) => (
            <span key={i} className="relative h-1 flex-1 overflow-hidden rounded-full">
              <span className="absolute inset-0 bg-current opacity-30" />
              {i < index ? <span className="absolute inset-0 bg-current" /> : null}
              {i === index ? (
                <span
                  key={index}
                  className="story-timer absolute inset-0 bg-current"
                  style={{ animationDuration: `${seconds(s)}s`, animationPlayState: paused ? "paused" : "running" }}
                  onAnimationEnd={() => go(1)}
                />
              ) : null}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <p className="text-base">{index === 0 ? "" : title}</p>
          <Link href="/wrapped" aria-label="Close" className="-mr-3 flex size-12 items-center justify-center text-3xl leading-none">
            ×
          </Link>
        </div>

        <div key={index} aria-live="polite" className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <ScreenView screen={screen} paint={paint} />
        </div>

        <div className="absolute inset-x-6 bottom-2 flex justify-between opacity-0 focus-within:opacity-100">
          <button type="button" className="min-h-11 px-2 underline" disabled={index === 0} onClick={() => go(-1)}>Back</button>
          <button type="button" className="min-h-11 px-2 underline" disabled={index === last} onClick={() => go(1)}>Next</button>
        </div>
      </div>
    </main>
  );
}

const huge = "font-title text-balance break-words leading-[1.02]";
/** Long words and long goal names get smaller type, so nothing is cut off. */
const bigSize = (text: string) => (text.length > 60 ? "text-[clamp(1.75rem,8vw,3rem)]" : text.length > 24 ? "text-[clamp(2.25rem,11vw,4.5rem)]" : "text-[clamp(3.25rem,16.5vw,7.5rem)]");
const side = "font-title text-[clamp(1.5rem,6.5vw,2.25rem)] leading-tight break-words";

function ScreenView({ screen: s, paint }: { screen: Screen; paint: Paint }) {
  switch (s.kind) {
    case "cover":
      return (
        <>
          <h1 className={`story-rise mt-6 ${huge} ${s.title.length > 14 ? "text-[clamp(3rem,14vw,6.5rem)]" : "text-[clamp(3.75rem,19vw,9rem)]"}`}>{s.title}</h1>
          <p className={`story-rise mt-4 ${side}`} style={{ animationDelay: "250ms" }}>{s.line}</p>
          <Sprout paint={paint} />
        </>
      );
    case "fact":
      return (
        <div className="my-auto space-y-3 pb-6">
          {s.before ? <p className={`story-rise ${side}`}>{s.before}</p> : null}
          <p className={`story-rise ${huge} ${bigSize(s.big)}`} style={{ animationDelay: "150ms" }}>{s.big}</p>
          {s.after ? <p className={`story-rise ${side} line-clamp-5`} style={{ animationDelay: "300ms" }}>{s.after}</p> : null}
          {s.note ? <p className="story-rise pt-4 text-lg" style={{ animationDelay: "450ms" }}>{s.note}</p> : null}
        </div>
      );
    case "bars": {
      const tight = s.bars.length > 8;
      return (
        <div className="my-auto pb-4">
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
                    <div className="story-grow h-full min-w-1 rounded-r-sm" style={{ width: `${b.size * 100}%`, background: paint.mark, animationDelay: `${i * 50}ms` }} />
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
        <div className="my-auto pb-4">
          <h2 className={`story-rise ${side}`}>{s.title}</h2>
          <dl className="mt-6 space-y-4">
            {s.rows.map((r, i) => (
              <div key={r.label} className="story-rise" style={{ animationDelay: `${150 + i * 90}ms` }}>
                <dt className="truncate text-lg">{r.label}</dt>
                <dd className="font-title text-[clamp(1.6rem,7.5vw,2.5rem)] leading-tight">{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "goal":
      return (
        <div className="my-auto pb-4">
          <h2 className={`story-rise ${huge} ${s.name.length > 24 ? "text-[clamp(2rem,9.5vw,4rem)]" : "text-[clamp(2.75rem,13vw,6rem)]"} line-clamp-4`}>{s.name}</h2>
          <dl className="mt-8 space-y-6 [&_dt]:text-lg">
            <div className="story-rise" style={{ animationDelay: "200ms" }}>
              <dt>Then</dt>
              <dd className={`${side} line-clamp-4`}>{s.then}</dd>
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
          <h2 className={`story-rise mt-6 ${huge} text-[clamp(2.75rem,13vw,6rem)]`}>{s.title}</h2>
          <ul className="mt-6 space-y-1 text-xl">
            {s.lines.map((line, i) => (
              <li key={line} className="story-rise" style={{ animationDelay: `${200 + i * 120}ms` }}>{line}</li>
            ))}
          </ul>
          <Sprout paint={paint} />
        </>
      );
  }
}

/** The app's sprout, large, growing out of the bottom edge. */
function Sprout({ paint }: { paint: Paint }) {
  return (
    <svg viewBox="0 0 400 300" aria-hidden className="story-sprout pointer-events-none mt-auto min-h-0 w-full flex-1 self-center" preserveAspectRatio="xMidYMax meet">
      <path d="M200 300V172" stroke={paint.mark} strokeWidth="14" />
      <path d="M200 178C200 72 262 8 380 4c4 116-64 178-180 174Z" fill={paint.shape} />
      <path d="M200 246c0-84-52-134-150-138-4 94 54 142 150 138Z" fill={paint.mark} />
    </svg>
  );
}
