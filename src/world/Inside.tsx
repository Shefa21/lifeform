// The library's reading hall from within. Loaded only on the way in. The books themselves are drawn by Town.tsx.
import { useMemo } from "react";
import { BoxGeometry, SphereGeometry } from "three";
import { SHELF } from "./plan";
import { Kit } from "./shapes";
import { clay, paper } from "./surfaces";

function room() {
  const k = new Kit(), glow = new Kit(), tall = SHELF.rows * SHELF.rise + 0.55;
  for (let c = 0; c < SHELF.cases; c++) {
    const x = -4.17 + Math.floor(c / 2) * 4.17 - 0.12, side = c % 2 ? 1 : -1, len = SHELF.across * SHELF.gap + 0.14, z = side * (1.93 + len / 2);
    k.box(0.05, tall, len, [x + 0.12, 0.5 + tall / 2, z]);
    for (const e of [0, len]) k.box(0.42, tall, 0.06, [x - 0.06, 0.5 + tall / 2, side * (1.93 + e)]);
    for (let r = 0; r <= SHELF.rows; r++) k.box(0.4, 0.035, len, [x - 0.06, SHELF.base - 0.02 + r * SHELF.rise, z]);
  }
  for (const x of [-7.2, 0.2, 8.3]) { k.box(2.3, 0.07, 1.1, [x, 1.26, 0]); for (const a of [-1, 1]) for (const b of [-0.4, 0.4]) k.box(0.08, 0.75, 0.08, [x + a, 0.88, b]); glow.add(new SphereGeometry(0.13, 12, 9), [x, 1.62, 0]); k.box(0.05, 0.3, 0.05, [x, 1.4, 0]); }
  for (const x of [-6, 0, 6]) { k.box(0.02, 7, 0.02, [x, 9, 0]); glow.add(new SphereGeometry(0.3, 14, 10), [x, 5.4, 0]); }
  k.add(new BoxGeometry(23, 0.02, 9.6), [0, 0.52, 0]);
  return { body: k.done(), glow: glow.done() };
}

export default function Inside() {
  const made = useMemo(() => room(), []), mats = useMemo(() => ({ body: clay(0.42), glow: paper() }), []);
  return <group><mesh geometry={made.body} material={mats.body} receiveShadow /><mesh geometry={made.glow} material={mats.glow} /></group>;
}
