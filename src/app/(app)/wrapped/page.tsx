import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { formatDate, localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { isOpen, parsePeriod, periodsWith } from "@/lib/periods";
import { paintsFor } from "@/lib/story-colours";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Wrapped" };

const heights = { month: "min-h-24", half: "min-h-36", year: "min-h-52" };

export default async function WrappedPage() {
  const { supabase, email, timeZone, preview } = await requireUser();
  const today = localDate(new Date(), timeZone);
  const months = must(await supabase.rpc("wrapped_months")) as { month: string }[];
  const open = periodsWith(months.map((m) => m.month)).filter((p) => preview || isOpen(p, today));
  const current = parsePeriod(today.slice(0, 7))!;

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <h1>Wrapped</h1>
        <Avatar email={email} />
      </header>
      {isOpen(current, today) ? null : (
        <p className="py-4">
          {current.title} opens on {formatDate(current.end)}.
        </p>
      )}
      {preview ? <p className="hint pb-4">Sample account: everything is open early.</p> : null}
      <ul className="mt-2 pb-8">
        {open.map((p) => {
          const [paint] = paintsFor(p);
          return (
            <li key={p.key}>
              <Link
                href={`/wrapped/${p.key}`}
                className={`relative flex items-end overflow-hidden px-5 py-4 focus-visible:z-10 ${heights[p.kind]}`}
                style={{ background: paint.ground, color: paint.text }}
              >
                <span className={`font-title leading-tight ${p.kind === "month" ? "text-[1.75rem]" : p.kind === "half" ? "text-4xl" : "text-7xl"}`}>{p.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
