"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Screen } from "@/lib/story";
import type { WorldData } from "@/lib/world";
import { haltFor, townThen } from "@/world/journey";

// The 3D code and pictures are fetched here, after the first screen has been drawn.
const Through = dynamic(() => import("@/world/Through"), { ssr: false });

/** What the valley needs to travel with. Without it, Wrapped is the plain story. */
export type Journey = { data: WorldData; start: string; end: string };

const QUIET = "(prefers-reduced-motion: reduce)";
const onQuiet = (f: () => void) => { const m = matchMedia(QUIET); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
/** Longer than this and the plain story is better. */
const PATIENCE = 25_000;

/** If this phone cannot draw the valley, the plain story simply goes on. */
class Quietly extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The valley behind the story. `on`: this screen is shown there. `wait`: hold the timer, because we are still on the way. */
export function useStoryValley(journey: Journey | undefined, screens: Screen[], index: number) {
  const still = useSyncExternalStore(onQuiet, () => matchMedia(QUIET).matches, () => true);
  // Kept as it was when the story opened, so that saving a choice at the end does not build the valley again
  const [kept] = useState(() => journey && { town: townThen(journey.data, journey.end), ...journey }), [first] = useState(screens);
  const halts = useMemo(() => (kept ? first.map((s) => haltFor(s, kept.town, kept.data.categories, kept)) : []), [kept, first]);
  const [from, setFrom] = useState<number | null>(null), [failed, setFailed] = useState(false), [there, setThere] = useState(false);
  const wanted = !!kept && !still && !failed, on = wanted && from !== null && index >= from;
  useEffect(() => {
    if (!wanted || from !== null) return;
    const t = setTimeout(() => setFailed(true), PATIENCE);
    return () => clearTimeout(t);
  }, [wanted, from]);
  return {
    on,
    wait: (wanted && from === null && index === 0) || (on && !there),
    /** The pieces write the number themselves. */
    written: on && !!halts[index]?.letters,
    scene: wanted ? (
      <Quietly onFail={() => setFailed(true)}>
        <div className={`absolute inset-0 transition-opacity duration-700 ${on ? "" : "opacity-0"}`} aria-hidden>
          {/* Whoever has already gone on sees the valley from the next screen, never in the middle of one */}
          <Through town={kept.town} halts={halts} index={index} onReady={() => setFrom(index === 0 ? 0 : index + 1)} onArrive={setThere} />
        </div>
      </Quietly>
    ) : null,
  };
}
