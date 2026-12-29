"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteGoal, saveGoal } from "@/actions/log";
import { NOT_DELETED } from "@/lib/result";
import { goalStatuses, goalStatusLabels, type GoalStatus } from "@/lib/schemas";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";
import { useReady } from "./use-device";

type Existing = { id: string; name: string; starting_point: string; target: string; target_date: string; status: GoalStatus };

export function GoalForm({ existing, canDelete = false }: { existing?: Existing; canDelete?: boolean }) {
  const ready = useReady();
  const [newId] = useState(() => crypto.randomUUID());
  const [goal, setGoal] = useState<Existing>(existing ?? { id: "", name: "", starting_point: "", target: "", target_date: "", status: "active" });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, error, run } = useAction();
  const set = (change: Partial<Existing>) => setGoal((g) => ({ ...g, ...change }));

  return (
    <form
      method="post"
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveGoal({ ...goal, id: existing?.id ?? newId, target_date: goal.target_date || null }, !existing));
      }}
    >
      <header className="flex items-start justify-between gap-4">
        <h1>{existing ? "Edit goal" : "New goal"}</h1>
        <Link href={existing ? `/goals/${existing.id}` : "/goals"} className="button-quiet">Cancel</Link>
      </header>

      <div className="mt-5 space-y-6 pb-6">
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" className="field" maxLength={120} autoComplete="off" value={goal.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="starting">Where are you now?</label>
          <textarea id="starting" rows={2} className="field" maxLength={1000} value={goal.starting_point} onChange={(e) => set({ starting_point: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="target">Target <span className="font-normal text-ink/75">(optional)</span></label>
          <textarea id="target" rows={2} className="field" maxLength={1000} value={goal.target} onChange={(e) => set({ target: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="target-date">Date <span className="font-normal text-ink/75">(optional)</span></label>
          <input id="target-date" type="date" className="field" value={goal.target_date} onChange={(e) => set({ target_date: e.target.value })} />
        </div>

        {existing ? (
          <fieldset>
            <legend className="label">Status</legend>
            <div className="flex flex-wrap gap-2">
              {goalStatuses.map((s) => (
                <label key={s} className="choice">
                  <input type="radio" name="status" className="sr-only" checked={goal.status === s} onChange={() => set({ status: s })} />
                  {goalStatusLabels[s]}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        {existing && canDelete ? (
          confirmDelete ? (
            <div className="bg-lichen/60 px-4 py-2">
              <p>Delete this goal? This can&apos;t be undone.</p>
              <div className="flex gap-6">
                <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => deleteGoal(existing.id), undefined, NOT_DELETED)}>Delete it</button>
                <button type="button" className="button-quiet" onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            </div>
          ) : (
            <button type="button" className="button-quiet" onClick={() => setConfirmDelete(true)}>Delete goal</button>
          )
        ) : null}
      </div>

      <div className="sticky bottom-0 mt-auto space-y-3 border-t border-lichen bg-mist pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorText>{error}</ErrorText>
        <button type="submit" className="button-main" disabled={pending || !ready}>{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
