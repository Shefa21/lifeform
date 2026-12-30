"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { deleteActivity, saveActivity } from "@/actions/log";
import { addDays, dayName, dayPath, FIRST_DAY, formatDate, localDate, needsDayQuestion } from "@/lib/dates";
import { draftKey, forgetDraft, readDraft, writeDraft, type Draft } from "@/lib/draft";
import { formatMinutes, parseMinutes, shortMinutes } from "@/lib/minutes";
import { NOT_DELETED } from "@/lib/result";
import { suggest, type PastActivity } from "@/lib/suggest";
import { isBangla } from "@/lib/today";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";
import { useReady } from "./use-device";
import css from "./today.module.css";

type Choice = { id: string; name: string };
type Props = {
  /** On Today: one line to write on. Tapping it opens the rest of the form around it, so the keyboard is there at once. */
  line?: boolean;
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

export function ActivityForm(props: Props) {
  // The draft lives on this phone, so it can only be read after the page is ready.
  const ready = useReady();
  return <Form key={String(ready)} ready={ready} {...props} />;
}

function Form({ ready, line = false, userId, timeZone, today, date, categories, goals, past = [], savedIds = [], existing }: Props & { ready: boolean }) {
  const key = draftKey(userId, existing?.id);
  const isNew = !existing;
  const blank = (): Draft =>
    existing
      ? { ...existing, date, openedAsToday: false, minutes: existing.minutes === null ? "" : String(existing.minutes) }
      : { id: ready ? crypto.randomUUID() : "", date, openedAsToday: date === today, text: "", note: "" };

  const [draft] = useState(() => (ready ? readDraft(localStorage, key, savedIds) : null));
  const [restored, setRestored] = useState(draft !== null);
  const [fields, setFields] = useState<Draft>(() => draft ?? blank());
  const [touched, setTouched] = useState(false);
  const [noteOpen, setNoteOpen] = useState(fields.note !== "");
  const [open, setOpen] = useState(!line);
  const box = useRef<HTMLFormElement>(null);
  const [askDay, setAskDay] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { pending, slow, error, setError, run } = useAction();

  useEffect(() => {
    if (touched) writeDraft(localStorage, key, fields);
    // It did reach the database after all, so it must not come back later.
    else if (ready && !draft) forgetDraft(localStorage, key);
  }, [draft, fields, key, ready, touched]);

  // While the line is open, the phone's Back closes it instead of leaving the page. The words stay.
  useEffect(() => {
    if (!line || !open) return;
    window.history.pushState(null, "");
    const close = () => {
      (document.activeElement as HTMLElement | null)?.blur();
      setOpen(false);
    };
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.history.back();
    };
    addEventListener("popstate", close);
    addEventListener("keydown", press);
    return () => {
      removeEventListener("popstate", close);
      removeEventListener("keydown", press);
    };
  }, [line, open]);

  const forget = () => forgetDraft(localStorage, key);
  const startAgain = () => {
    forget();
    setTouched(false);
    setFields(blank());
    setNoteOpen(Boolean(existing?.note));
    setRestored(false);
    setAskDay(null);
    setError(null);
  };
  const set = (change: Partial<Draft>) => {
    setError(null);
    setTouched(true);
    setFields((f) => ({ ...f, ...change }));
  };

  const suggestion = isNew ? suggest(fields.text, past) : null;
  const has = (list: Choice[], id: string | null | undefined) => list.some((x) => x.id === id);
  // A kept draft can point to a category or goal that has been hidden or finished since.
  const categoryId = (has(categories, fields.categoryId) ? fields.categoryId : undefined) ?? (has(categories, suggestion?.category_id) ? suggestion?.category_id : undefined);
  const goalId = fields.goalId === null || has(goals, fields.goalId) ? (fields.goalId ?? null) : has(goals, suggestion?.goal_id) ? suggestion!.goal_id : null;
  const minutesText = fields.minutes ?? (suggestion?.minutes ? String(suggestion.minutes) : "");
  const minutes = parseMinutes(minutesText);
  const recent = past.filter((p) => has(categories, p.category_id)).slice(0, 5);

  function save(day: string) {
    if (!categoryId || minutes === "invalid") return;
    setDeleting(false);
    run(
      () => saveActivity({ id: fields.id, local_date: day, text: fields.text, category_id: categoryId, minutes, goal_id: goalId, note: fields.note }, isNew),
      forget,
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
      ref={box}
      method="post"
      noValidate
      className={line ? css.write : "flex flex-1 flex-col"}
      data-open={line && open ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {line ? (
        open ? (
          <div className="mb-2 flex items-center justify-between gap-4">
            <p>{dayText}</p>
            <button type="button" className="button-quiet" onClick={() => { startAgain(); window.history.back(); }}>
              Cancel
            </button>
          </div>
        ) : fields.text.trim() ? <span className={css.kept}>Not saved yet</span> : null
      ) : (
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1>{isNew ? "Add activity" : "Edit activity"}</h1>
            {isNew ? <p className="hint">{dayText}</p> : null}
          </div>
          <Link href={dayPath(date, today)} className="button-quiet" onClick={forget}>
            Cancel
          </Link>
        </header>
      )}
      {line ? (
        <textarea
          id="text"
          rows={1}
          className={css.line}
          lang={isBangla(fields.text) ? "bn" : undefined}
          aria-label="What did you do?"
          placeholder="What did you do?"
          value={fields.text}
          maxLength={300}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={() => {
            setOpen(true);
            box.current?.scrollTo(0, 0);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
          onChange={(e) => set({ text: e.target.value.replace(/\n/g, " ") })}
        />
      ) : null}

      <div className={line ? "mt-5 space-y-7 pb-6" : "mt-5 space-y-6 pb-6"} hidden={!open}>
        {restored ? (
          <div className={line ? "" : "bg-lichen/60 px-4 py-2"}>
            <p>{isNew ? `This wasn't saved last time. It's for ${formatDate(fields.date)}.` : "These changes weren't saved last time."}</p>
            <button
              type="button"
              className="button-quiet"
              onClick={startAgain}
            >
              {isNew ? "Start a new one" : "Go back to what's saved"}
            </button>
          </div>
        ) : null}

        {line ? null : (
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
        )}

        {isNew && fields.text === "" && recent.length > 0 ? (
          <section aria-labelledby="recent">
            <h2 id="recent" className="label">Do one again</h2>
            <ul className="divide-y divide-lichen border-y border-lichen">
              {recent.map((p) => (
                <li key={p.text}>
                  <button type="button" className="flex min-h-12 w-full items-center justify-between gap-4 py-2 text-left hover:bg-lichen/50" onClick={() => set({ text: p.text })}>
                    <span className="min-w-0 truncate">{p.text}</span>
                    {p.minutes ? <span className="hint shrink-0">{line ? shortMinutes(p.minutes) : formatMinutes(p.minutes)}</span> : null}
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
              <input id="date" type="date" required min={FIRST_DAY} max={today} className="field" value={fields.date} onChange={(e) => set({ date: e.target.value })} />
            </div>
            {confirmDelete ? (
              <div className="bg-lichen/60 px-4 py-2">
                <p>Delete this activity? This can&apos;t be undone.</p>
                <div className="flex gap-6">
                  <button type="button" className="button-quiet" disabled={pending} onClick={() => {
                    setDeleting(true);
                    run(() => deleteActivity(existing!.id, date), forget, NOT_DELETED);
                  }}>
                    {pending && deleting ? "Deleting…" : "Delete it"}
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

      <div hidden={!open} className="sticky bottom-0 mt-auto space-y-3 border-t border-lichen bg-mist pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorText>{error}</ErrorText>
        {slow && !deleting ? <p role="status">Still saving. The connection is slow. What you typed is kept on this phone.</p> : null}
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
            {pending && !deleting ? "Saving…" : "Save"}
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
