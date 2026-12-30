"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { localDate, localHour } from "@/lib/dates";
import { hourOf, type Hour } from "@/lib/today";

/** A phone can keep a page open for days. When the day or the light changes, load the new one. */
export function FollowClock({ today, timeZone, hour }: { today: string; timeZone: string; hour: Hour }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      const now = new Date();
      if (document.visibilityState === "visible" && navigator.onLine && (localDate(now, timeZone) !== today || hourOf(localHour(now, timeZone)) !== hour)) router.refresh();
    };
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, timeZone, today, hour]);
  return null;
}
