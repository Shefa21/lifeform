import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, localDate } from "@/lib/dates";
import { must } from "@/lib/must";
import { isOpen, parsePeriod, periodsWith } from "@/lib/periods";
import { paintsFor } from "@/lib/story-colours";
import { requireUser } from "@/lib/supabase";

export const metadata: Metadata = { title: "Wrapped" };

// The longer the time, the larger its name
const sizes = { month: "text-[min(3.9rem,16vw)] md:text-[5rem]", half: "text-[min(4.8rem,20vw)] md:text-[6.4rem]", year: "text-[min(10rem,42vw)] leading-[0.8]! md:text-[13rem]" };

export default async function WrappedPage() {
  const { supabase, timeZone, preview } = await requireUser();
  const today = localDate(new Date(), timeZone);
  const months = must(await supabase.rpc("wrapped_months")) as { month: string }[];
  const open = periodsWith(months.map((m) => m.month)).filter((p) => preview || isOpen(p, today));
  const current = parsePeriod(today.slice(0, 7))!;

  return (
    <>
      <h1 className="min-h-11">Wrapped</h1>
      {isOpen(current, today) ? null : (
        <p className="mt-1">
          {current.title} opens on {formatDate(current.end)}.
        </p>
      )}
      {preview ? <p className="hint">Sample account: everything is open early.</p> : null}
      <ul className="mt-8 space-y-4 pb-12">
        {open.map((p) => (
          <li key={p.key}>
            <Link href={`/wrapped/${p.key}`} className={`say block py-1.5 hover:brightness-115 ${sizes[p.kind]}`} style={{ color: paintsFor(p)[0].name }}>{p.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
