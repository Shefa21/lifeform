import Link from "next/link";

export function Avatar({ email }: { email: string }) {
  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lichen text-lg font-semibold uppercase"
    >
      {Array.from(email)[0] ?? "?"}
    </Link>
  );
}
