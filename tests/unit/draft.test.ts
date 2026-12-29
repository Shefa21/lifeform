import { describe, expect, it } from "vitest";
import { draftKey, forgetAllDrafts, forgetDraft, readDraft, writeDraft, type Draft } from "@/lib/draft";
import { attempt, NOT_DELETED, NOT_SAVED } from "@/lib/result";

function phone() {
  const map = new Map<string, string>();
  return {
    map,
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}
const draft = (over: Partial<Draft> = {}): Draft => ({ id: "one", date: "2027-01-05", openedAsToday: true, text: "নদীর ধারে হাঁটা", note: "লম্বা নোট", ...over });

describe("kept drafts", () => {
  it("gives back exactly what was typed, in Bangla too", () => {
    const store = phone();
    writeDraft(store, draftKey("me"), draft({ minutes: "৪৫" }));
    expect(readDraft(store, draftKey("me"))).toEqual(draft({ minutes: "৪৫" }));
  });
  it("editing another activity never touches an unsaved new one", () => {
    const store = phone();
    writeDraft(store, draftKey("me"), draft());
    writeDraft(store, draftKey("me", "old"), draft({ id: "old", text: "Edited" }));
    forgetDraft(store, draftKey("me", "old"));
    expect(readDraft(store, draftKey("me"))?.text).toBe("নদীর ধারে হাঁটা");
  });
  it("does not offer one that did reach the database", () => {
    const store = phone();
    writeDraft(store, draftKey("me"), draft());
    expect(readDraft(store, draftKey("me"), ["one"])).toBeNull();
  });
  it("ignores empty or broken drafts, and blocked storage", () => {
    const store = phone();
    writeDraft(store, draftKey("me"), draft({ text: "  " }));
    expect(store.length).toBe(0);
    store.setItem(draftKey("me"), "{broken");
    expect(readDraft(store, draftKey("me"))).toBeNull();
    const blocked = { ...phone(), setItem: () => { throw new Error("blocked"); } };
    expect(() => writeDraft(blocked, draftKey("me"), draft())).not.toThrow();
  });
  it("signing out clears only this user's drafts", () => {
    const store = phone();
    for (const key of [draftKey("me"), draftKey("me", "a"), draftKey("me", "b"), draftKey("you"), "something-else"]) store.setItem(key, "{}");
    forgetAllDrafts(store, "me");
    expect([...store.map.keys()]).toEqual([draftKey("you"), "something-else"]);
  });
});

describe("a dropped connection", () => {
  const drop = () => Promise.reject(new TypeError("Failed to fetch"));
  it("says what didn't happen, and does not count as done", async () => {
    let done = false;
    expect(await attempt(drop, () => (done = true))).toEqual({ ok: false, error: NOT_SAVED });
    expect(await attempt(drop, undefined, NOT_DELETED)).toEqual({ ok: false, error: NOT_DELETED });
    expect(done).toBe(false);
  });
});
