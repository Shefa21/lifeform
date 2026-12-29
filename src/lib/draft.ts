// What the user typed, kept on this phone until the database has it.

export type Draft = {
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
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const prefix = (userId: string) => `lifeform-draft-${userId}`;

/** One new activity, and one per activity being edited, so they never replace each other. */
export const draftKey = (userId: string, editing?: string) => (editing ? `${prefix(userId)}-${editing}` : prefix(userId));

/** `savedIds`: activities the database already has. A new one with such an id did arrive. */
export function readDraft(store: Store, key: string, savedIds: string[] = []): Draft | null {
  try {
    const draft = JSON.parse(store.getItem(key) ?? "null") as Draft | null;
    if (!draft?.id || !draft.text?.trim() || !draft.date || savedIds.includes(draft.id)) return null;
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(store: Store, key: string, draft: Draft) {
  try {
    if (draft.text.trim()) store.setItem(key, JSON.stringify(draft));
    else store.removeItem(key);
  } catch {
    // Private browsing can block storage. The form itself still keeps the text.
  }
}

export function forgetDraft(store: Store, key: string) {
  try {
    store.removeItem(key);
  } catch {}
}

/** On sign-out: nothing personal stays on the phone. */
export function forgetAllDrafts(store: Store, userId: string) {
  try {
    const keys = Array.from({ length: store.length }, (_, i) => store.key(i));
    for (const key of keys) if (key?.startsWith(prefix(userId))) store.removeItem(key);
  } catch {}
}
