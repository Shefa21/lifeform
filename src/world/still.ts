// One still picture of the valley, for Today. The upper part is the valley, the lower part is calm dark water to write on.
// The same steps make the pictures that come with the app and the one of your own valley.
import type { Hour } from "./light";

export type Shape = "tall" | "wide";
/** Where the picture is taken from, and its size in dots. */
export const STILLS = {
  tall: { width: 900, height: 1948, pose: { eye: [3, 3.6, -12], yaw: 0.05, pitch: -0.27, fov: 64 } },
  wide: { width: 1440, height: 900, pose: { eye: [1, 4.6, -10], yaw: 0.06, pitch: -0.2, fov: 58 } },
} as const;
/** The colour the water ends in. The page goes on in it for as long as the day's list is. */
export const DEEP: Record<Hour, string> = { morning: "#1d2325", day: "#16302f", evening: "#131b25", night: "#04070f" };
/** Words begin here, measured from the top of the picture. */
export const WORDS_FROM = { tall: 0.45, wide: 0.52 };
/** White text on anything at or under this brightness has a contrast of 7 to 1 or more. */
const DARK = 0.085;

const linear = (v: number) => (v <= 10 ? v / 3295 : ((v / 255 + 0.055) / 1.055) ** 2.4);
export const brightness = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** How much of the light may stay where the words are, so that even the brightest spots are dark enough. */
export function keep(data: Uint8ClampedArray, dark = DARK) {
  const all: number[] = [];
  for (let i = 0; i < data.length; i += 20) all.push(brightness(data[i], data[i + 1], data[i + 2]));
  const top = all.sort((a, b) => a - b)[Math.floor(all.length * 0.995)] ?? 0;
  return top <= dark ? 1 : (dark / top) ** (1 / 2.2);
}

/** What the canvas shows right now, at the picture's size. */
export function grab(from: HTMLCanvasElement, shape: Shape): HTMLCanvasElement {
  const { width, height } = STILLS[shape], c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true })!, k = Math.max(width / from.width, height / from.height), w = from.width * k, h = from.height * k;
  c.width = width; c.height = height;
  x.imageSmoothingQuality = "high";
  x.drawImage(from, (width - w) / 2, (height - h) / 2, w, h);
  return c;
}
/** Draws the canvas into a picture of the right size, then lets the light fade out of the water. */
export function develop(from: HTMLCanvasElement, shape: Shape, hour: Hour): HTMLCanvasElement {
  const { width, height } = STILLS[shape], c = grab(from, shape), x = c.getContext("2d")!;
  const start = Math.round(height * WORDS_FROM[shape]), left = keep(x.getImageData(0, start, width, height - start).data);
  if (left < 1) {
    const g = x.createLinearGradient(0, start - height * 0.12, 0, start); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${1 - left})`);
    x.fillStyle = g; x.fillRect(0, 0, width, height);
  }
  const g = x.createLinearGradient(0, height * 0.55, 0, height), deep = DEEP[hour];
  g.addColorStop(0, `${deep}00`); g.addColorStop(0.55, `${deep}99`); g.addColorStop(0.96, deep); g.addColorStop(1, deep);
  x.fillStyle = g; x.fillRect(0, 0, width, height);
  return c;
}

/** As a file no larger than `most` bytes. */
export async function pack(c: HTMLCanvasElement, most: number): Promise<Blob> {
  const as = (type: string, q: number) => new Promise<Blob | null>((done) => c.toBlob(done, type, q));
  // Some browsers cannot write WebP and answer with a very large PNG
  const type = (await as("image/webp", 0.3))?.type === "image/webp" ? "image/webp" : "image/jpeg";
  for (let q = 0.82; ; q -= 0.08) {
    const file = await as(type, q);
    if (!file) throw new Error("No picture");
    if (file.size <= most || q < 0.3) return file;
  }
}
