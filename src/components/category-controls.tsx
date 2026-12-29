"use client";

import { useState } from "react";
import { deleteCategory, saveCategory, setCategoryHidden } from "@/actions/log";
import { countActivities } from "@/lib/minutes";
import { NOT_DELETED } from "@/lib/result";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";

export function CategoryRow({ id, name, hidden, activityCount }: { id: string; name: string; hidden: boolean; activityCount: number }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(name);
  const { pending, error, run } = useAction();
  const close = () => setOpen(false);

  if (!open) {
    return (
      <li>
        <button
          type="button"
          aria-expanded={false}
          className="flex min-h-13 w-full items-center justify-between gap-4 text-left hover:bg-lichen/50"
          onClick={() => {
            setText(name);
            setOpen(true);
          }}
        >
          <span className={`min-w-0 break-words ${hidden ? "text-ink/75" : ""}`}>{name}</span>
          {hidden ? <span className="hint">Hidden</span> : null}
        </button>
      </li>
    );
  }

  return (
    <li className="space-y-2 py-4">
      <form
        method="post"
        className="flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveCategory(text, id), close);
        }}
      >
        <input aria-label={`New name for ${name}`} className="field" maxLength={40} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="button-quiet shrink-0" disabled={pending}>Rename</button>
      </form>
      <p className="hint">{activityCount === 0 ? "No activities" : countActivities(activityCount)}</p>
      <div className="flex flex-wrap gap-x-6">
        <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => setCategoryHidden(id, !hidden), close)}>
          {hidden ? "Show again" : "Hide"}
        </button>
        {activityCount === 0 ? (
          <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => deleteCategory(id), undefined, NOT_DELETED)}>Delete</button>
        ) : null}
        <button type="button" className="button-quiet" onClick={close}>Close</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

export function AddCategory() {
  const [name, setName] = useState("");
  const { pending, error, run } = useAction();
  return (
    <form
      method="post"
      className="mt-6 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveCategory(name, null), () => setName(""));
      }}
    >
      <label className="label" htmlFor="new-category">New category</label>
      <input id="new-category" className="field" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Adding…" : "Add category"}</button>
    </form>
  );
}
