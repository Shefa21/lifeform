"use client";

import { useState } from "react";
import { saveMonthChange } from "@/actions/log";
import { isBangla } from "@/lib/today";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";

export type NextChangeProps = { /** The first day of the month it is for, and its name. */ month: string; name: string; categories: { id: string; name: string }[]; chosen: { category_id: string; direction: "more" | "less" } | null };

/** The last thing in a month's Wrapped: one change for the next month, or none. */
export function NextChange({ month, name, categories, chosen }: NextChangeProps) {
  const [direction, setDirection] = useState(chosen?.direction ?? null), [category, setCategory] = useState(chosen?.category_id ?? ""), [editing, setEditing] = useState(!chosen);
  const { pending, error, setError, run } = useAction();
  const saved = chosen && categories.find((c) => c.id === chosen.category_id);
  if (saved && !editing) {
    return (
      <div className="mt-6">
        <p>In {name}</p>
        <p className="say text-[clamp(1.7rem,7.4vw,2.6rem)] text-lamp" lang={isBangla(saved.name) ? "bn" : undefined}>{chosen.direction === "more" ? "More" : "Less"} {saved.name}</p>
        <button type="button" className="button-quiet" onClick={() => setEditing(true)}>Change it</button>
      </div>
    );
  }
  return (
    <form
      method="post"
      className="mt-6 max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        if (!direction) return setError("Choose more or less.");
        if (!category) return setError("Choose what to change.");
        run(() => saveMonthChange(month, { category_id: category, direction }), () => setEditing(false));
      }}
    >
      <fieldset>
        <legend>One change for {name}, if you like</legend>
        <div className="mt-1 flex items-center">
          {(["more", "less"] as const).map((d) => (
            <label key={d} className="choice">
              <input type="radio" name="direction" className="sr-only" checked={direction === d} onChange={() => setDirection(d)} />
              {d === "more" ? "More" : "Less"}
            </label>
          ))}
          <select aria-label="What to change" className="field min-w-0 flex-1 bg-transparent!" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="" disabled>of what?</option>
            {categories.map((c) => <option key={c.id} value={c.id} className="bg-deep">{c.name}</option>)}
          </select>
        </div>
      </fieldset>
      <ErrorText>{error}</ErrorText>
      <div className="mt-2 flex items-center gap-6">
        <button type="submit" className="button-main w-auto!" disabled={pending}>{pending ? "Saving…" : "Choose"}</button>
        {chosen ? <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => saveMonthChange(month, null), () => { setDirection(null); setCategory(""); })}>No change</button> : null}
      </div>
    </form>
  );
}
