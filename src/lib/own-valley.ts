// The picture behind Today. After a visit to the World it is your own valley, kept on this phone only. Before that, a stage of growth that comes with the app.
import type { Hour } from "./today";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
export const WIDE = "(min-aspect-ratio: 1/1) and (min-width: 56rem)";
const prefix = (userId: string) => `lifeform-valley-${userId}`;
export const pictureKey = (userId: string, shape: "tall" | "wide", hour: Hour) => `${prefix(userId)}-${shape}-${hour}`;

/** What the valley was made from. When it is the same as last time, the pictures are still true. */
export function signOf(entries: { id: string; minutes: number | null }[], today: string) {
  let h = 7;
  for (const c of entries.map((e) => `${e.id}${e.minutes}`).join()) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return `1 ${today} ${entries.length} ${h}`;
}
export function isKept(store: Store, userId: string, shape: "tall" | "wide", sign: string) {
  try {
    return store.getItem(`${prefix(userId)}-${shape}-of`) === sign;
  } catch {
    return true; // nothing can be kept here, so don't make any
  }
}
/** All four lights, or none: a full phone goes back to the pictures that come with the app. */
export function keepPictures(store: Store, userId: string, shape: "tall" | "wide", sign: string, pictures: [Hour, string][]) {
  try {
    for (const [hour, picture] of pictures) store.setItem(pictureKey(userId, shape, hour), picture);
    store.setItem(`${prefix(userId)}-${shape}-of`, sign);
  } catch {
    forgetPictures(store, userId);
  }
}
/** On sign-out: nothing personal stays on the phone. */
export function forgetPictures(store: Store, userId: string) {
  try {
    const keys = Array.from({ length: store.length }, (_, i) => store.key(i));
    for (const key of keys) if (key?.startsWith(prefix(userId))) store.removeItem(key);
  } catch {}
}

/**
 * Puts the right picture in: this screen's shape, this light, your own if there is one.
 * It also runs as a piece of text inside the page, before any other code, so it must not use anything from outside itself.
 */
export function showPicture(img: HTMLElement) {
  const { user, stage, hour, wide } = img.dataset, shape = matchMedia(wide!).matches ? "wide" : "tall";
  let src: string | null = null;
  try {
    src = localStorage.getItem(`lifeform-valley-${user}-${shape}-${hour}`);
  } catch {}
  src ??= `/today/${stage}-${shape}-${hour}.webp`;
  if (img.getAttribute("src") !== src) img.setAttribute("src", src);
}
