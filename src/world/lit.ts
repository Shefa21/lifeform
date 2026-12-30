// What lights up for a goal, or in a Wrapped: which entries, and where small lights are needed to see them from afar.
// No graphics here, so it can be tested.
import { groveOf } from "./nature";
import { PLAN, type Part, type V3 } from "./plan";
import { PLACE_IDS, sizeOf, type Entry, type Town } from "./town";

export type Glow = { p: V3; size: number };
export type Lit = {
  ids: Set<string>;
  /** Some are books in the library, so its windows are lit. */
  hall: boolean;
  /** One soft light in the air for each piece, and for each tree. */
  glows: Glow[];
  /** Entries without a place are part of their day's tree: lamps hang in it. */
  lamps: Part[];
};

const LAMPS_IN_A_TREE = 7;
function inTree(date: string): { glow: Glow; lamps: Part[] } {
  const g = groveOf(date), lamps = Array.from({ length: LAMPS_IN_A_TREE }, (_, i): Part => {
    const up = 0.32 + (i / LAMPS_IN_A_TREE) * 0.5, around = i * 2.4 + g.turn;
    const out = g.tall * g.wide * (g.kind === "leaf" ? 0.42 * Math.sqrt(Math.max(0, 1 - ((up - 0.58) / 0.42) ** 2)) : 0.24 * (1 - up));
    return { shape: "lamp", p: [g.x + Math.cos(around) * out, g.y + g.tall * up, g.z + Math.sin(around) * out], s: [0.12, 0.13, 0.12] };
  });
  return { glow: { p: [g.x, g.y + g.tall * 0.55, g.z], size: 2 }, lamps };
}

export function litOf(town: Town, wanted: (e: Entry) => boolean): Lit {
  const ids = new Set<string>(), glows: Glow[] = [], lamps: Part[] = [];
  for (const place of PLACE_IDS) for (const e of town.places[place]?.pieces ?? []) {
    if (!wanted(e)) continue;
    ids.add(e.id);
    if (place !== "library") glows.push({ p: PLAN[place].spot(e.piece!, sizeOf(e.minutes)).focus, size: 0.9 + sizeOf(e.minutes) * 0.7 }); // books are behind walls
  }
  const hall = (town.places.library?.pieces ?? []).some((e) => ids.has(e.id));
  for (const [date, entries] of town.days) {
    const here = entries.filter((e) => e.piece === null && wanted(e));
    if (!here.length) continue;
    here.forEach((e) => ids.add(e.id));
    const tree = inTree(date);
    glows.push(tree.glow); lamps.push(...tree.lamps);
  }
  return { ids, hall, glows, lamps };
}

/** How far to turn from `home` so that most of what is lit can be seen. `half` is half of what the screen shows, `reach` as far as one can turn. */
export function toward(lit: Lit, home: number, half: number, reach: number): number {
  const at = lit.glows.map((g) => Math.atan2(-g.p[0], -g.p[2]) - home);
  if (lit.hall) { const [x, , z] = PLAN.library.tap; for (let i = 0; i < Math.max(1, lit.ids.size - lit.glows.length); i++) at.push(Math.atan2(-x, -z) - home); }
  let best = 0, most = -1;
  // Turning costs a little, so the usual view stays when it already shows them
  for (let turn = -reach; turn <= reach + 1e-9; turn += reach / 16) {
    const seen = at.filter((a) => Math.abs(a - turn) < half * 0.8).length / Math.max(1, at.length) - Math.abs(turn) * 0.12;
    if (seen > most + 1e-9) { most = seen; best = turn; }
  }
  return Math.abs(best) < 1e-6 ? 0 : best;
}

/** True while the lit pieces of a place are in the air as words. Their own spots are empty then. */
export const aloft = { value: false };
