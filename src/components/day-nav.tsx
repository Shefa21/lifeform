"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { addDays, dayPath, FIRST_DAY, formatDate, isDate, localDate, localHour } from "@/lib/dates";
import { hourOf, type Hour } from "@/lib/today";

/** The date, small, with the days beside it. Tapping the date opens a calendar. */
export function DayNav({ date, today, timeZone, hour, className }: { date: string; today: string; timeZone: string; hour: Hour; className: string }) {
  const router = useRouter();

  // A phone can keep this page open for days. When the day or the light changes, load the new one.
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

  return (
    <div className={className}>
      <div>
        <h1>{formatDate(date)}</h1>
        <input
          type="date"
          aria-label="Go to a day"
          value={date}
          min={FIRST_DAY}
          max={today}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              // Phones open the picker by themselves.
            }
          }}
          onChange={(e) => {
            const next = e.target.value;
            // Typing a year passes through 0002, 0020 and 0202 first. Wait for a real one.
            if (isDate(next) && next >= FIRST_DAY && next <= today) router.push(dayPath(next, today));
          }}
        />
      </div>
      <Link href={dayPath(addDays(date, -1), today)} aria-label="Previous day">‹</Link>
      {date < today ? <Link href={dayPath(addDays(date, 1), today)} aria-label="Next day">›</Link> : null}
    </div>
  );
}
