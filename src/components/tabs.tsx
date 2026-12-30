"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const WAYS = [["/", "Today"], ["/goals", "Goals"], ["/wrapped", "Wrapped"], ["/world", "World"], ["/settings", "Settings"]];

/** The ways out, as plain words on the water. */
export function Tabs({ world, className }: { world: boolean; className: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={className}>
      {WAYS.filter(([href]) => world || href !== "/world").map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
