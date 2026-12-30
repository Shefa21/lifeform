"use client";

import { useLayoutEffect, useRef } from "react";
import { showPicture, WIDE } from "@/lib/own-valley";
import type { Hour } from "@/lib/today";

const NOW = `(${showPicture})(document.currentScript.previousElementSibling)`;

/** One picture is loaded. The small script shows it at once; the effect does the same when the light, the day or the screen changes. */
export function ValleyPicture({ userId, stage, hour, className }: { userId: string; stage: string; hour: Hour; className: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const m = matchMedia(WIDE), show = () => showPicture(ref.current!);
    show();
    m.addEventListener("change", show);
    return () => m.removeEventListener("change", show);
  }, [userId, stage, hour]);
  return (
    <div className={className}>
      {/* A plain picture on purpose: it is already the right size, and must not wait for any code */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} alt="" fetchPriority="high" data-user={userId} data-stage={stage} data-hour={hour} data-wide={WIDE} suppressHydrationWarning />
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: NOW }} />
    </div>
  );
}
