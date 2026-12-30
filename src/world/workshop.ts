// Hands the heavy sums to a worker. Where workers are not allowed, the page does them itself.
import { depths, maker, type Made, type Order } from "./make";
import type { Pixels } from "./terrain";
import type { Answer, Ask } from "./worker";

export type Workshop = { make: (o: Order) => Promise<Made>; depths: Promise<[Uint8Array, Uint8Array]>; close: () => void };

export function workshop(h: Pixels, c: Pixels): Workshop {
  const waiting = new Map<number, { done: (a: Answer) => void; fail: (e: Error) => void }>();
  let worker: Worker | null = null, next = 0, own: ReturnType<typeof maker> | undefined;
  const here = (a: Omit<Ask, "id">): Answer => { own ??= maker(h, c); return { id: 0, made: a.order && own(a.order), depths: a.begin && [depths(-10, -24, 20, 22, 128, 140), depths(-90, -410, 180, 400, 150, 330)] }; };
  const ask = (a: Omit<Ask, "id">) => new Promise<Answer>((done, fail) => {
    if (!worker) { setTimeout(() => { try { done(here(a)); } catch (e) { fail(e as Error); } }); return; }
    const id = ++next;
    waiting.set(id, { done, fail: () => { try { done(here(a)); } catch (e) { fail(e as Error); } } });
    worker.postMessage({ ...a, id } satisfies Ask);
  });
  const giveUp = () => { worker?.terminate(); worker = null; const all = [...waiting.values()]; waiting.clear(); all.forEach((w) => w.fail(new Error("The worker stopped"))); };
  try {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.fail(new Error(data.error)); else w?.done(data); };
    worker.onerror = giveUp;
  } catch { worker = null; }
  const begun = ask({ begin: { h, c } }).then((a) => a.depths!);
  return { depths: begun, make: async (order) => (await ask({ order })).made!, close: () => { worker?.terminate(); worker = null; waiting.clear(); } };
}
