"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Today" },
  { href: "/goals", label: "Goals" },
  { href: "/wrapped", label: "Wrapped" },
];

/** `quiet`: only words, over the picture on Today. Its own place and colours come from the class. */
export function Tabs({ world, quiet }: { world: boolean; quiet?: string }) {
  const path = usePathname();
  const list = world ? [...tabs, { href: "/world", label: "World" }] : tabs;
  if (quiet)
    return (
      <nav aria-label="Main" className={quiet}>
        {[...list, { href: "/settings", label: "Settings" }].map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === "/" ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
    );
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 -mx-5 flex border-t border-lichen bg-mist px-5 pb-[env(safe-area-inset-bottom)] md:static md:mx-0 md:gap-8 md:border-t-0 md:border-b md:px-0 md:pt-6"
    >
      {list.map(({ href, label }) => {
        const current = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-14 flex-1 items-center justify-center text-ink/75 aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8 md:min-h-12 md:flex-none"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
