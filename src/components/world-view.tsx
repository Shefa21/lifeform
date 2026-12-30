"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Component, useMemo, type ReactNode } from "react";
import { isOpen, parsePeriod } from "@/lib/periods";
import type { WorldData } from "@/lib/world";
import { townOf } from "@/world/town";
import css from "@/world/world.module.css";

// The 3D code and pictures are fetched here and nowhere else.
const World = dynamic(() => import("@/world/World"), { ssr: false, loading: () => <div className={css.world}><p className={css.wait}>Opening the valley…</p></div> });

/** If this phone cannot draw the valley, say so and offer the list. */
class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-xl space-y-4 px-5 pt-16">
        <h1>The valley didn&apos;t open</h1>
        <p>Everything you&apos;ve logged is safe. The list shows the same things.</p>
        <Link href="/world?view=list" className="button-main">Open the list</Link>
        <Link href="/" className="button-quiet">Back to Today</Link>
      </main>
    );
  }
}

/** Coming back or reloading later opens the whole valley, not the same piece again. */
const forget = () => window.history.replaceState(null, "", "/world");

/** `fresh`: an entry to go to. One that was just saved is set down in front of the user; one that is `standing` was tapped on Today. */
export function WorldView({ data, today, fresh, standing }: { data: WorldData; today: string; fresh?: string; standing?: boolean }) {
  const router = useRouter(), town = useMemo(() => townOf(data, today), [data, today]);
  return (
    <Fallback>
      <div className="fixed inset-0">
        <World
          town={town}
          fresh={fresh}
          standing={standing}
          onShown={forget}
          onEdit={(e) => router.push(`/activities/${e.id}`)}
          onDay={(date) => router.push(date === today ? "/" : `/?d=${date}`)}
          onMonth={(month) => router.push(`/wrapped/${month}`)}
          opens={(month) => { const p = parsePeriod(month)!; return isOpen(p, today) ? null : p.end; }}
          home={
            <>
              <Link href="/" className={css.button}>‹ Today</Link>
              <Link href="/world?view=list" className={css.button}>List</Link>
            </>
          }
        />
      </div>
    </Fallback>
  );
}
