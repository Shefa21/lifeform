"use client";
// Wrapped, travelling through the valley: the picture behind the words of each screen.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Halt } from "./journey";
import { litOf } from "./lit";
import type { Town } from "./town";
import { Travel } from "./travel";
import Valley, { type Tier } from "./Valley";

/** How long the pieces need to fly back before we leave. */
const HOME_AGAIN = 950;

export default function Through({ town, halts, index, base, tier, font: given, onReady, onArrive, onTravel }: {
  /** The valley as it stood when this time ended. */ town: Town; /** Where to go for each screen. */ halts: Halt[]; index: number; base?: string; tier?: Tier; /** For the words the pieces form. The app's own when left out. */ font?: string; onReady: () => void;
  /** Whether we are there yet. The time a screen stays begins then. */ onArrive: (there: boolean) => void; onTravel?: (t: Travel) => void;
}) {
  const [travel] = useState(() => new Travel({ yaw: 0.05, pitch: 0.112 }, town)), [at, setAt] = useState(index), [ready, setReady] = useState(false);
  const [font] = useState(() => given ?? (getComputedStyle(document.documentElement).getPropertyValue("--say") || "sans-serif"));
  const halt = halts[at], leaving = at !== index, there = useRef<boolean | null>(null);
  useEffect(() => onTravel?.(travel), [travel, onTravel]);
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => setAt(index), halt.letters && travel.settled ? HOME_AGAIN : 0); return () => clearTimeout(t); }, [leaving, index, halt, travel]);
  useEffect(() => { if (ready) travel.tour(halt.to, halt.entry); }, [ready, halt, travel]);
  useEffect(() => {
    if (!ready) return;
    const look = () => { const now = !leaving && travel.settled && travel.s === travel.target; if (now !== there.current) { there.current = now; onArrive(now); } }, t = setInterval(look, 120);
    return () => clearInterval(t);
  }, [ready, leaving, travel, onArrive]);
  const lit = useMemo(() => (halt.lit ? litOf(town, halt.lit) : null), [halt, town]);
  const guide = useMemo(() => ({ font, letters: halt.letters ? { ...halt.letters, up: !leaving } : null }), [halt, leaving, font]);
  const drawn = useRef(onReady);
  useEffect(() => { drawn.current = onReady; }, [onReady]);
  const [open] = useState(() => () => { setReady(true); drawn.current(); });
  return <Valley town={town} travel={travel} hour={halt.light} lit={lit} guide={guide} base={base} tier={tier} onReady={open} />;
}
