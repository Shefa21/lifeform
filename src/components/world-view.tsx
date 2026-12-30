"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Component, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { isKept, keepPictures, signOf } from "@/lib/own-valley";
import { isOpen, parsePeriod } from "@/lib/periods";
import type { WorldData } from "@/lib/world";
import type { WorldGoal } from "@/lib/world-goals";
import { localHour } from "@/lib/dates";
import { hourOf, type Hour } from "@/lib/today";
import { develop, grab, pack, type Shape } from "@/world/still";
import { townOf } from "@/world/town";
import css from "@/world/world.module.css";

// The 3D code and pictures are fetched here and nowhere else.
const World = dynamic(() => import("@/world/World"), { ssr: false, loading: () => <div className={css.world}><p className={css.wait}>Opening the valley…</p></div> });

/** If this phone cannot draw the valley, say so and offer the list. */
class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-xl space-y-4 px-5 pt-16">
        <h1 className="say text-[3.2rem]">The valley didn&apos;t open</h1>
        <p>Everything you&apos;ve logged is safe. The list shows the same things.</p>
        <Link href="/world?view=list" className="button-main">Open the list</Link>
        <Link href="/" className="button-quiet">Back to Today</Link>
      </main>
    );
  }
}

const rest = (ms: number) => new Promise((done) => setTimeout(done, ms));
const asText = (file: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(file); });
/** Keeps your own valley on this phone for Today. Taken behind the opening words, finished a little at a time once the valley is there. */
function sitting(userId: string, sign: string) {
  if (typeof window === "undefined" || isKept(localStorage, userId, innerWidth < innerHeight ? "tall" : "wide", sign)) return undefined;
  const taken: [Hour, HTMLCanvasElement][] = [];
  return (canvas: HTMLCanvasElement, shape: Shape, hour: Hour) => {
    // On the weakest phones the picture would be too coarse. The one that comes with the app is better
    if (canvas.width < (shape === "tall" ? 440 : 900)) return;
    if (taken.push([hour, grab(canvas, shape)]) < 4) return;
    void (async () => {
      const done: [Hour, string][] = [];
      for (const [h, picture] of taken) {
        await rest(700);
        done.push([h, await asText(await pack(develop(picture, shape, h), 185_000))]);
      }
      keepPictures(localStorage, userId, shape, sign, done);
    })().catch(() => {});
  };
}

/** Looks at the clock now and then, and whenever the user comes back to the app. */
const onClock = (look: () => void) => {
  const timer = setInterval(look, 30_000);
  document.addEventListener("visibilitychange", look);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
};

/** Coming back or reloading later opens the whole valley, not the same piece again. */
const forget = () => window.history.replaceState(null, "", "/world");

/** `fresh`: an entry to go to. One that was just saved is set down in front of the user; one that is `standing` was tapped on Today. */
export function WorldView({ goals, goal, userId, data, today, timeZone, fresh, standing }: { goals: WorldGoal[]; /** A goal to light up from the start. */ goal?: string; userId: string; data: WorldData; today: string; timeZone: string; fresh?: string; standing?: boolean }) {
  const router = useRouter(), town = useMemo(() => townOf(data, today), [data, today]);
  const light = () => hourOf(localHour(new Date(), timeZone)), hour = useSyncExternalStore(onClock, light, light);
  // Decided once, when the World opens
  const [portrait] = useState(() => sitting(userId, signOf(data.entries, today)));
  return (
    <Fallback>
      <div className="fixed inset-0">
        <World
          town={town}
          hour={hour}
          goals={goals}
          goal={goal}
          onGoal={(id) => router.push(`/goals/${id}`)}
          portrait={portrait}
          fresh={fresh}
          standing={standing}
          onShown={forget}
          onEdit={(e) => router.push(`/activities/${e.id}`)}
          onDay={(date) => router.push(date === today ? "/" : `/?d=${date}`)}
          onMonth={(month) => router.push(`/wrapped/${month}`)}
          opens={(month) => { const p = parsePeriod(month)!; return isOpen(p, today) ? null : p.end; }}
          home={
            <>
              <Link href="/" className={css.button}>‹ Today</Link>
              <Link href="/world?view=list" className={css.button}>List</Link>
            </>
          }
        />
      </div>
    </Fallback>
  );
}
