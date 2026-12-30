// The valley's heavy sums, away from the page. See make.ts.
import { depths, maker, type Made, type Order } from "./make";
import type { Pixels } from "./terrain";

export type Ask = { id: number; begin?: { h: Pixels; c: Pixels }; order?: Order };
export type Answer = { id: number; made?: Made; depths?: [Uint8Array, Uint8Array]; error?: string };
let make: ReturnType<typeof maker> | undefined;
/** Everything that can be handed over without copying it. */
const buffers = (v: unknown, out: ArrayBuffer[] = []): ArrayBuffer[] => { if (ArrayBuffer.isView(v)) out.push(v.buffer as ArrayBuffer); else if (v && typeof v === "object") Object.values(v).forEach((x) => buffers(x, out)); return out; };
const scope = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (a: Answer, move: ArrayBuffer[]) => void };
scope.onmessage = ({ data }) => {
  try {
    const answer: Answer = { id: data.id };
    if (data.begin) { make = maker(data.begin.h, data.begin.c); answer.depths = lakeDepths(); }
    if (data.order) answer.made = make!(data.order);
    scope.postMessage(answer, buffers(answer));
  } catch (e) { scope.postMessage({ id: data.id, error: String(e) }, []); }
};
const lakeDepths = (): [Uint8Array, Uint8Array] => [depths(-10, -24, 20, 22, 128, 140), depths(-90, -410, 180, 400, 150, 330)];
