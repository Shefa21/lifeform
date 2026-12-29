"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { addDays, dayName, dayPath, FIRST_DAY, formatDate, isDate, localDate } from "@/lib/dates";

export function DayNav({ date, today, timeZone }: { date: string; today: string; timeZone: string }) {
  const router = useRouter();
  const name = dayName(date, today);

  // A phone can keep this page open for days. When the day changes, load the new one.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible" && localDate(new Date(), timeZone) !== today) router.refresh();
    };
    const timer = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, timeZone, today]);

  const arrow = "flex size-11 items-center justify-center rounded-md text-2xl hover:bg-lichen";
  return (
    <div className="-ml-3 flex items-center">
      <Link href={dayPath(addDays(date, -1), today)} aria-label="Previous day" className={arrow}>
        ‹
      </Link>
      <div className="relative rounded-md px-1 focus-within:outline-3 focus-within:outline-river">
        <h1>{name ?? formatDate(date)}</h1>
        {name ? <p className="hint">{formatDate(date)}</p> : null}
        <input
          type="date"
          aria-label="Go to a day"
          value={date}
          min={FIRST_DAY}
          max={today}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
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
      {date < today ? (
        <Link href={dayPath(addDays(date, 1), today)} aria-label="Next day" className={arrow}>
          ›
        </Link>
      ) : null}
    </div>
  );
}
