import Link from "next/link";
import { formatMinutes } from "@/lib/minutes";

export type ActivityRow = { id: string; text: string; minutes: number | null; detail: string; note?: string | null };

export function ActivityList({ rows }: { rows: ActivityRow[] }) {
  return (
    <ul className="divide-y divide-lichen">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/activities/${row.id}`} className="-mx-2 flex items-baseline justify-between gap-4 rounded-md px-2 py-3.5 hover:bg-lichen/50">
            <span className="min-w-0">
              <span className="block break-words text-lg leading-snug">{row.text}</span>
              <span className="hint block">{row.detail}</span>
              {row.note ? <span className="hint mt-1 line-clamp-2 break-words whitespace-pre-line">{row.note}</span> : null}
            </span>
            {row.minutes === null ? null : <span className="max-w-28 shrink-0 text-right">{formatMinutes(row.minutes)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
