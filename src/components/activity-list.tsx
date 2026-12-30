import Link from "next/link";
import { Sentence } from "./sentence";
import { shortMinutes } from "@/lib/minutes";

export type ActivityRow = { id: string; text: string; minutes: number | null; detail: string };

export function ActivityList({ rows }: { rows: ActivityRow[] }) {
  return (
    <ul className="space-y-6">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/activities/${row.id}`} className="block hover:text-white">
            <Sentence text={row.text} among={rows.length + 4} />
            <span className="mt-1.5 flex gap-3">
              {row.minutes === null ? null : <span className="time">{shortMinutes(row.minutes)}</span>}
              <span>{row.detail}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
