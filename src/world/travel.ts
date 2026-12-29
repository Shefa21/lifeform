// Where the visitor is and where they are going. One number, `s`, runs along the route: 0 is the whole valley,
// each whole step is a stop (place, inside, one piece). Knows nothing about the screen, so it can be tested.
import { PLAN, type Spot, type V3 } from "./plan";
import { route, type Route, type Stop, type View } from "./route";
import { sizeOf, type Entry, type PlaceId, type Town } from "./town";

const spotOf = (id: PlaceId, e: Entry): Spot => PLAN[id].spot(e.piece!, sizeOf(e.minutes));
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Travel {
  s = 0; target = 0; place: PlaceId | null = null; entry: Entry | null = null;
  /** With reduced motion there is no flight: the picture fades to the next stop. */
  get still() { return this.quiet; }
  setStill(on: boolean) { this.quiet = on; }
  setHome(home: { yaw: number; pitch: number }) { this.home = home; if (this.s === 0) this.lay(); }
  private quiet = false;
  private v = 0; private way: Route | null = null; private then: (() => void) | null = null; private watchers = new Set<() => void>();
  private slide: { from: View; t: number } | null = null;
  constructor(private home: { yaw: number; pitch: number }, public town: Town) {}

  watch = (f: () => void) => { this.watchers.add(f); return () => { this.watchers.delete(f); }; };
  private tell() { this.watchers.forEach((f) => f()); }
  private base(id: PlaceId) { return PLAN[id].inside ? 2 : 1; }
  private lay() { this.way = this.place ? route(this.place, this.entry ? spotOf(this.place, this.entry) : null, this.home) : null; }

  /** The stop being travelled to, which is what the screen shows words for. */
  get stop(): Stop { return this.way?.stops[Math.max(0, Math.min(this.way.last, Math.round(this.target)))] ?? "valley"; }
  get settled() { return Math.abs(this.s - this.target) < 0.004 && !this.then && !this.slide; }
  get last() { return this.way?.last ?? 0; }
  pieces(id = this.place) { return id ? (this.town.places[id]?.pieces ?? []) : []; }

  go(id: PlaceId) {
    if (!this.town.places[id]) return;
    if (this.place === id) { this.then = null; this.target = 1; }
    else if (this.s < 0.03 && !this.then) { this.place = id; this.entry = null; this.lay(); this.target = 1; }
    else { this.target = 0; this.then = () => this.go(id); }
    this.tell();
  }
  enter() { if (this.place && PLAN[this.place].inside) { this.then = null; this.target = 2; this.tell(); } }
  open(e: Entry) {
    if (!this.place || e.piece === null) return;
    const base = this.base(this.place), next = spotOf(this.place, e), here = this.entry && spotOf(this.place, this.entry);
    if (here && this.s > base + 0.02) {
      if (e.id === this.entry!.id) { this.then = null; this.target = base + 1; }
      else if (this.settled && gap(here.eye, next.eye) < 1.7) { this.slide = { from: this.way!.at(this.s), t: 0 }; this.entry = e; this.lay(); } // a neighbour: just step across
      else { this.target = base; this.then = () => this.open(e); }
    } else { this.entry = e; this.lay(); this.then = null; this.target = base + 1; }
    this.tell();
  }
  /** The piece before or after this one, in the order they were given. */
  beside(step: 1 | -1) { const list = this.pieces(), i = list.findIndex((e) => e.id === this.entry?.id); return i < 0 ? null : (list[i + step] ?? null); }
  back() { this.then = null; this.target = Math.max(0, Math.round(this.target) - 1); this.tell(); }
  whole() { this.then = null; this.target = 0; this.tell(); }
  /** Zooming by hand, in stops. From the whole valley it begins the way to `toward`. */
  zoom(by: number, toward?: PlaceId) {
    if (toward && !this.place && by > 0 && this.town.places[toward]) { this.place = toward; this.lay(); }
    const before = this.stop; this.then = null; this.target = Math.max(0, Math.min(this.last, this.target + by)); if (this.stop !== before) this.tell(); }
  /** After zooming by hand: finish the last bit of the way, in the direction of travel. */
  rest(inwards: boolean) { const r = inwards ? Math.ceil(this.target - 0.02) : Math.floor(this.target + 0.02); if (Math.abs(this.target - r) < 0.42) { this.target = r; this.tell(); } }

  /** New entries, or edited ones: stay where we are if that piece still exists. */
  refresh(town: Town) {
    this.town = town;
    if (this.place && !town.places[this.place]) { this.place = this.entry = this.way = this.then = null; this.s = this.v = this.target = 0; }
    else if (this.entry) { const e = this.pieces().find((x) => x.id === this.entry!.id); if (e) this.entry = e; else { this.target = Math.min(this.target, this.base(this.place!)); this.s = Math.min(this.s, this.target); this.entry = null; } this.lay(); }
    this.tell();
  }

  step(dt: number): View {
    const time = Math.min(dt, 0.1);
    if (this.still) { this.s = this.target; this.v = 0; this.slide = null; }
    else for (let i = 0; i < 4; i++) { // a spring without bounce, with a speed limit so long flights stay calm
      const h = time / 4, k = 3.3;
      this.v += (k * k * (this.target - this.s) - 2 * k * this.v) * h;
      this.v = Math.max(-1.15, Math.min(1.15, this.v));
      this.s = Math.max(0, Math.min(this.last, this.s + this.v * h));
    }
    if (Math.abs(this.s - this.target) < 0.003 && Math.abs(this.v) < 0.02) { this.s = this.target; this.v = 0; }
    if (this.then && Math.abs(this.s - this.target) < 0.025) { const f = this.then; this.then = null; f(); }
    if (this.s === 0 && this.target === 0 && this.place && !this.then) { this.place = this.entry = this.way = null; this.tell(); }
    const view = this.way?.at(this.s) ?? { eye: [0, 1.55, 0.2] as V3, ...this.home };
    if (!this.slide) return view;
    this.slide.t = Math.min(1, this.slide.t + time / 0.55);
    const t = this.slide.t * this.slide.t * (3 - 2 * this.slide.t), a = this.slide.from;
    if (this.slide.t === 1) this.slide = null;
    return { eye: [0, 1, 2].map((j) => a.eye[j] + (view.eye[j] - a.eye[j]) * t) as V3, yaw: a.yaw + (view.yaw - a.yaw) * t, pitch: a.pitch + (view.pitch - a.pitch) * t };
  }
}
