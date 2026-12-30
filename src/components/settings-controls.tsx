"use client";

import { useState } from "react";
import { signOut } from "@/actions/auth";
import { setTimeZone, setWorldOn } from "@/actions/log";
import { localDate } from "@/lib/dates";
import { forgetAllDrafts } from "@/lib/draft";
import { forgetPictures } from "@/lib/own-valley";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";

export function TimeZoneSelect({ timeZone, zones }: { timeZone: string; zones: string[] }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <label className="say block text-[2.1rem]" htmlFor="time-zone">Time zone</label>
      <select id="time-zone" className="field" value={timeZone} disabled={pending} onChange={(e) => run(() => setTimeZone(e.target.value))}>
        {zones.map((z) => (
          <option key={z} value={z}>{z.replaceAll("_", " ")}</option>
        ))}
      </select>
      <p className="mt-2">Decides when a new day starts. Past activities keep their dates.</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function WorldSwitch({ on }: { on: boolean }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <label className="group flex min-h-11 items-baseline justify-between gap-6 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-lamp">
        <input type="checkbox" role="switch" className="sr-only" checked={on} disabled={pending} onChange={(e) => run(() => setWorldOn(e.target.checked))} />
        <span className="say text-[2.1rem]">World</span>
        <span className="flex gap-4 text-lg" aria-hidden>
          {[true, false].map((is) => <span key={String(is)} className={is === on ? "text-lamp underline decoration-2 underline-offset-[0.45em]" : ""}>{is ? "On" : "Off"}</span>)}
        </span>
      </label>
      <p>Your year as a valley, built by what you log. Nothing else depends on it.</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function ExportButton({ timeZone }: { timeZone: string }) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");

  async function download() {
    setState("working");
    try {
      const response = await fetch("/api/export", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const text = await response.text();
      const name = `lifeform-${localDate(new Date(), timeZone)}.json`;
      const file = new File([text], name, { type: "application/json" });
      // Home-screen apps on iPhone can't download, so use the share sheet ("Save to Files") there.
      if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return setState("idle");
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return setState("idle");
        }
      }
      const url = URL.createObjectURL(file);
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  return (
    <div>
      <button type="button" className="say min-h-11 text-left text-[2.1rem] hover:text-white disabled:opacity-60" disabled={state === "working"} onClick={download}>
        {state === "working" ? "Preparing…" : "Export everything"}
      </button>
      <p>A JSON file with all your activities, goals and categories.</p>
      <ErrorText>{state === "failed" ? "The export didn't work. Check your connection and try again." : null}</ErrorText>
    </div>
  );
}

export function SignOutButton({ userId }: { userId: string }) {
  return (
    <form
      action={signOut}
      onSubmit={() => {
        try {
          forgetAllDrafts(localStorage, userId);
          forgetPictures(localStorage, userId);
        } catch {}
      }}
    >
      <button type="submit" className="say min-h-11 text-left text-[2.1rem] hover:text-white">Sign out</button>
    </form>
  );
}
