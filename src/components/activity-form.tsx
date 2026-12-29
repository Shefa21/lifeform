"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteActivity, saveActivity } from "@/actions/log";
import { addDays, dayName, dayPath, formatDate, localDate, needsDayQuestion } from "@/lib/dates";
import { formatMinutes, parseMinutes } from "@/lib/minutes";
import { suggest, type PastActivity } from "@/lib/suggest";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";
import { useReady } from "./use-device";

type Choice = { id: string; name: string };
type Fields = {
  id: string;
  date: string;
  openedAsToday: boolean;
  text: string;
  note: string;
  // Undefined means "not touched", so the suggestion shows instead.
  categoryId?: string;
  minutes?: string;
  goalId?: string | null;
};
type Props = {
  userId: string;
  timeZone: string;
  today: string;
  date: string;
  categories: Choice[];
  goals: Choice[];
  past?: PastActivity[];
  /** Newest saved activities. A draft with one of these ids did reach the database. */
  savedIds?: string[];
  existing?: { id: string; text: string; note: string; categoryId: string; minutes: number | null; goalId: string | null };
};

const QUICK_MINUTES = [15, 30, 45, 60, 90];
export const draftKey = (userId: string) => `lifeform-draft-${userId}`;

function readDraft(key: string, savedIds: string[]): Fields | null {
  try {
    const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Fields | null;
    if (!draft?.id || !draft.text?.trim() || !draft.date || savedIds.includes(draft.id)) return null;
    return draft;
  } catch {
    return null;
  }
}

export function ActivityForm(props: Props) {
  // The draft lives on this phone, so it can only be read after the page is ready.
  const ready = useReady();
  return <Form key={String(ready)} ready={ready} {...props} />;
}

function Form({ ready, userId, timeZone, today, date, categories, goals, past = [], savedIds = [], existing }: Props & { ready: boolean }) {
  const key = draftKey(userId);
  const isNew = !existing;
  const blank = (): Fields => ({
    id: ready ? crypto.randomUUID() : "",
    date,
    openedAsToday: isNew && date === today,
    text: "",
    note: "",
  });

  const [draft] = useState(() => (ready && isNew ? readDraft(key, savedIds) : null));
  const [restored, setRestored] = useState(draft !== null);
  const [fields, setFields] = useState<Fields>(() =>
    existing
      ? { ...existing, date, openedAsToday: false, minutes: existing.minutes === null ? "" : String(existing.minutes) }
      : (draft ?? blank()),
  );
  const [noteOpen, setNoteOpen] = useState(fields.note !== "");
  const [askDay, setAskDay] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { pending, error, setError, run } = useAction();

  useEffect(() => {
    if (!isNew || !ready) return;
    try {
      if (fields.text.trim()) localStorage.setItem(key, JSON.stringify(fields));
      else localStorage.removeItem(key);
    } catch {
      // Private browsing can block storage. The form itself still keeps the text.
    }
  }, [fields, isNew, key, ready]);

  const forgetDraft = () => {
    try {
      localStorage.removeItem(key);
    } catch {}
  };
  const set = (change: Partial<Fields>) => {
    setError(null);
    setFields((f) => ({ ...f, ...change }));
  };

  const suggestion = isNew ? suggest(fields.text, past) : null;
  const has = (list: Choice[], id: string | null | undefined) => list.some((x) => x.id === id);
  const categoryId = fields.categoryId ?? (has(categories, suggestion?.category_id) ? suggestion?.category_id : undefined);
  const goalId = fields.goalId !== undefined ? fields.goalId : has(goals, suggestion?.goal_id) ? suggestion!.goal_id : null;
  const minutesText = fields.minutes ?? (suggestion?.minutes ? String(suggestion.minutes) : "");
  const minutes = parseMinutes(minutesText);
  const recent = past.filter((p) => has(categories, p.category_id)).slice(0, 5);

  function save(day: string) {
    if (!categoryId || minutes === "invalid") return;
    run(
      () => saveActivity({ id: fields.id, local_date: day, text: fields.text, category_id: categoryId, minutes, goal_id: goalId, note: fields.note }, isNew),
      forgetDraft,
    );
  }

  function submit() {
    if (!fields.text.trim()) return setError("Write what you did.");
    if (!categoryId) return setError("Choose a category.");
    if (minutes === "invalid") return setError("Minutes must be a whole number from 1 to 1440, or empty.");
    const now = new Date();
    if (isNew && needsDayQuestion({ date: fields.date, openedAsToday: fields.openedAsToday, now, timeZone })) {
      setError(null);
      return setAskDay(localDate(now, timeZone));
    }
    save(fields.date);
  }

  const dayText = [dayName(fields.date, today), formatDate(fields.date)].filter(Boolean).join(", ");

  return (
    <form
      method="post"
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1>{isNew ? "Add activity" : "Edit activity"}</h1>
          {isNew ? <p className="hint">{dayText}</p> : null}
        </div>
        <Link href={dayPath(date, today)} className="button-quiet" onClick={forgetDraft}>
          Cancel
        </Link>
      </header>

      <div className="mt-5 space-y-6 pb-6">
        {restored ? (
          <div className="bg-lichen/60 px-4 py-2">
            <p>This wasn&apos;t saved last time. It&apos;s for {formatDate(fields.date)}.</p>
            <button
              type="button"
              className="button-quiet"
              onClick={() => {
                setFields(blank());
                setNoteOpen(false);
                setRestored(false);
                setAskDay(null);
                setError(null);
              }}
            >
              Start a new one
            </button>
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="text">What did you do?</label>
          <input
            id="text"
            className="field"
            value={fields.text}
            maxLength={300}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => set({ text: e.target.value })}
          />
        </div>

        {isNew && fields.text === "" && recent.length > 0 ? (
          <section aria-labelledby="recent">
            <h2 id="recent" className="label">Do one again</h2>
            <ul className="divide-y divide-lichen border-y border-lichen">
              {recent.map((p) => (
                <li key={p.text}>
                  <button type="button" className="flex min-h-12 w-full items-center justify-between gap-4 py-2 text-left hover:bg-lichen/50" onClick={() => set({ text: p.text })}>
                    <span className="min-w-0 truncate">{p.text}</span>
                    {p.minutes ? <span className="hint shrink-0">{formatMinutes(p.minutes)}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <Radios legend="Category" name="category" options={categories} value={categoryId ?? ""} onChange={(id) => set({ categoryId: id })} />

        <fieldset>
          <legend className="label">
            Minutes <span className="font-normal text-ink/75">(optional)</span>
          </legend>
          <div className="flex gap-2">
            {QUICK_MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                aria-label={`${m} minutes`}
                aria-pressed={minutes === m}
                className="choice flex-1 justify-center px-0! aria-pressed:bg-ink aria-pressed:text-mist"
                onClick={() => set({ minutes: minutes === m ? "" : String(m) })}
              >
                {m}
              </button>
            ))}
          </div>
          <input
            aria-label="Minutes"
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            placeholder="Or type a number"
            className="field mt-2"
            value={minutesText}
            onChange={(e) => set({ minutes: e.target.value })}
          />
        </fieldset>

        <Radios
          legend="Goal"
          name="goal"
          options={[{ id: "", name: "No goal" }, ...goals]}
          value={goalId ?? ""}
          onChange={(id) => set({ goalId: id || null })}
        />

        {noteOpen ? (
          <div>
            <label className="label" htmlFor="note">Note</label>
            <textarea id="note" rows={4} maxLength={5000} className="field" value={fields.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
        ) : (
          <button type="button" className="button-quiet" onClick={() => setNoteOpen(true)}>
            Add note
          </button>
        )}

        {isNew ? null : (
          <>
            <div>
              <label className="label" htmlFor="date">Day</label>
              <input id="date" type="date" required min="2000-01-01" max={today} className="field" value={fields.date} onChange={(e) => set({ date: e.target.value })} />
            </div>
            {confirmDelete ? (
              <div className="bg-lichen/60 px-4 py-2">
                <p>Delete this activity? This can&apos;t be undone.</p>
                <div className="flex gap-6">
                  <button type="button" className="button-quiet" disabled={pending} onClick={() => run(() => deleteActivity(existing!.id, date))}>
                    Delete it
                  </button>
                  <button type="button" className="button-quiet" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="button-quiet" onClick={() => setConfirmDelete(true)}>
                Delete activity
              </button>
            )}
          </>
        )}
      </div>

      <div className="sticky bottom-0 mt-auto space-y-3 border-t border-lichen bg-mist pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorText>{error}</ErrorText>
        {askDay ? (
          <fieldset disabled={pending}>
            <legend className="label">Today or yesterday?</legend>
            <div className="grid grid-cols-2 gap-3">
              {[askDay, addDays(askDay, -1)].map((day, i) => (
                <button key={day} type="button" className="button-main min-w-0! flex-col px-2! py-2 md:w-full!" onClick={() => save(day)}>
                  {i === 0 ? "Today" : "Yesterday"}
                  <span className="text-base font-normal">{formatDate(day).replace(/^\w+, /, "")}</span>
                </button>
              ))}
            </div>
            <button type="button" className="button-quiet" onClick={() => setAskDay(null)}>
              Go back
            </button>
          </fieldset>
        ) : (
          <button type="submit" className="button-main" disabled={pending || !ready}>
            {pending ? "Saving…" : "Save"}
          </button>
        )}
      </div>
    </form>
  );
}

function Radios(props: { legend: string; name: string; options: Choice[]; value: string; onChange: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="label">{props.legend}</legend>
      <div className="flex flex-wrap gap-2">
        {props.options.map((o) => (
          <label key={o.id} className="choice max-w-full">
            <input type="radio" name={props.name} className="sr-only" checked={props.value === o.id} onChange={() => props.onChange(o.id)} />
            <span className="min-w-0 truncate">{o.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
