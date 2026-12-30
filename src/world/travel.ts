// Where the visitor is and where they are going. One number, `s`, runs along the route: 0 is the whole valley,
// each whole step is a stop (place, inside, one piece). Knows nothing about the screen, so it can be tested.
import { SETTLES } from "./arrive";
import { dayIndex, groveSight, peakSight, riseOf, yearIndex } from "./nature";
import { PLAN, toLocal, type Spot, type V3 } from "./plan";
import { route, type Goal, type Route, type Stop, type View } from "./route";
import { monthsOf, PLACE_IDS, sizeOf, type Entry, type PlaceId, type Town } from "./town";

const spotOf = (id: PlaceId, e: Entry): Spot => PLAN[id].spot(e.piece!, sizeOf(e.minutes));
const gap = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** What days and months have grown: one day's tree ("2027-01-05"), or one month's mountain ("2027-01"). */
export type Look = { kind: "day" | "month"; date: string };
export type Aim = PlaceId | Look;
const same = (a: Aim | null, b: Aim | null) => (typeof a === "string" || typeof b === "string" || !a || !b ? a === b : a.kind === b.kind && a.date === b.date);
/** Nothing solid between two points. */
const open = (a: V3, b: V3) => { for (let t = 0; t <= 1; t += 0.05) { const p = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as V3; if (Object.values(PLAN).some((q) => { const [x, y, z] = toLocal(q.at, q.turn, p); return q.walls.some(([c, d, e, i, j, k]) => Math.abs(x - c) < i + 0.6 && Math.abs(y - d) < j + 0.4 && Math.abs(z - e) < k + 0.6); })) return false; } return true; };

export class Travel {
  s = 0; target = 0; place: PlaceId | null = null; entry: Entry | null = null; look: Look | null = null;
  /** A newly saved piece that is still on its way to its spot, and how far it has come: 0 to 1. */
  arriving: Entry | null = null; came = 0;
  /** A new book that has just been put on its shelf. It stays there until it is opened again. */
  shelved: string | null = null;
  /** Which month's mountain is under a line of sight. Set by whoever draws the valley. */
  mountain: ((eye: V3, direction: V3) => string | null) | null = null;
  see(mountain: Travel["mountain"]) { this.mountain = mountain; }
  /** A fixed view, for taking pictures. */
  pose: (View & { fov: number }) | null = null;
  /** Stands still for a picture, until called without a pose. */
  sit(pose: { eye: Readonly<V3>; yaw: number; pitch: number; fov: number } | null) { this.pose = pose && { ...pose, eye: [...pose.eye] }; }
  /** With reduced motion there is no flight: the picture fades to the next stop. */
  get still() { return this.quiet; }
  setStill(on: boolean) { this.quiet = on; }
  setHome(home: { yaw: number; pitch: number }) { this.home = home; if (this.s === 0) this.lay(); }
  private quiet = false;
  private v = 0; private way: Route | null = null; private then: (() => void) | null = null; private watchers = new Set<() => void>();
  private slide: { from: View; t: number; time: number; lift: number } | null = null;
  constructor(private home: { yaw: number; pitch: number }, public town: Town) {}

  watch = (f: () => void) => { this.watchers.add(f); return () => { this.watchers.delete(f); }; };
  private tell() { this.watchers.forEach((f) => f()); }
  private base(id: PlaceId) { return PLAN[id].inside ? 2 : 1; }
  private goal(l: Look): Goal { return { ...(l.kind === "day" ? groveSight(dayIndex(l.date), yearIndex(l.date)) : peakSight(+l.date.slice(5, 7) - 1, yearIndex(l.date) % 2, riseOf(this.months.get(l.date) ?? 0, l.date))), stop: l.kind }; }
  private lay() { this.way = this.place ? route(this.place, this.entry ? spotOf(this.place, this.entry) : null, this.home) : this.look ? route(this.goal(this.look), null, this.home) : null; }
  get months() { return monthsOf(this.town.days.keys()); }
  private has(a: Aim) { return typeof a === "string" ? !!this.town.places[a] : a.kind === "day" ? this.town.days.has(a.date) : this.months.has(a.date); }
  private set(a: Aim | null) { this.place = typeof a === "string" ? a : null; this.look = a && typeof a !== "string" ? a : null; this.entry = null; this.lay(); }

  /** The stop being travelled to, which is what the screen shows words for. */
  get stop(): Stop { return this.way?.stops[Math.max(0, Math.min(this.way.last, Math.round(this.target)))] ?? "valley"; }
  get settled() { return Math.abs(this.s - this.target) < 0.004 && !this.then && !this.slide; }
  get last() { return this.way?.last ?? 0; }
  pieces(id = this.place) { return id ? (this.town.places[id]?.pieces ?? []) : []; }

  /** Straight to one entry. A newly saved one is `carried`: set down once we are there. Without a place of its own, to the tree of its day. */
  show(id: string, carried = true) {
    const place = PLACE_IDS.find((p) => this.pieces(p).some((e) => e.id === id));
    if (!place) { const day = [...this.town.days].find(([, list]) => list.some((e) => e.id === id)); if (day) this.go({ kind: "day", date: day[0] }); return; }
    const e = this.pieces(place).find((x) => x.id === id)!, begin = () => { this.go(place); this.open(e); if (carried && !this.still) { this.arriving = e; this.came = 0; } this.tell(); };
    if (this.s < 0.03) begin(); else { this.target = 0; this.then = begin; this.tell(); }
  }
  /** For Wrapped: all the way to where something can be seen, in one go. Null is the whole valley. */
  tour(to: Aim | null, entry?: Entry) {
    if (!to || !this.has(to)) { this.whole(); return; }
    const begin = () => { this.set(to); if (typeof to === "string" && entry) { this.entry = entry; this.lay(); } this.target = this.last; if (typeof to === "string" && !entry) this.target = this.base(to); this.tell(); };
    this.settle();
    if (this.s < 0.03) { this.then = null; begin(); }
    else if (same(this.place ?? this.look, to) && this.entry?.id === entry?.id) { this.then = null; this.target = typeof to !== "string" ? 1 : entry ? this.last : this.base(to); this.tell(); }
    else { this.target = 0; this.then = begin; this.tell(); }
  }
  /** Whoever goes on before the piece is down finds it in its place. */
  private settle() { this.arriving = this.shelved = null; this.came = 0; }

  go(to: Aim) {
    if (!this.has(to)) return;
    this.settle();
    if (same(this.place ?? this.look, to)) { this.then = null; this.target = 1; }
    else if (this.s < 0.03 && !this.then) { this.set(to); this.target = 1; }
    else if (this.look && typeof to !== "string" && this.look.kind === to.kind && this.settled && this.s === 1 && this.step1(to)) { /* on its way */ }
    else { this.target = 0; this.then = () => this.go(to); }
    this.tell();
  }
  /** From one tree to one close by, or from mountain to mountain, without going back first. */
  private step1(to: Look) {
    const from = this.way!.at(1), next = this.goal(to).pose.eye, far = gap(from.eye, next);
    if (far > 34 || !open(from.eye, next)) return false;
    this.set(to);
    const there = this.way!.at(1), turn = Math.round((there.yaw - from.yaw) / (Math.PI * 2)) * Math.PI * 2;
    this.slide = { from: { ...from, yaw: from.yaw + turn }, t: 0, time: Math.min(2.4, 0.9 + far * 0.05), lift: far * 0.1 };
    return true;
  }
  /** The day or month before or after this one that has something in it. */
  next(step: 1 | -1): Look | null { if (!this.look) return null; const list = this.look.kind === "day" ? [...this.town.days.keys()] : [...this.months.keys()], date = list[list.indexOf(this.look.date) + step]; return date ? { kind: this.look.kind, date } : null; }
  enter() { if (this.place && PLAN[this.place].inside) { this.then = null; this.target = 2; this.tell(); } }
  open(e: Entry) {
    if (!this.place || e.piece === null) return;
    this.settle();
    const base = this.base(this.place), next = spotOf(this.place, e), here = this.entry && spotOf(this.place, this.entry);
    if (here && this.s > base + 0.02) {
      if (e.id === this.entry!.id) { this.then = null; this.target = base + 1; }
      else if (this.settled && gap(here.eye, next.eye) < 1.7) { this.slide = { from: this.way!.at(this.s), t: 0, time: 0.55, lift: 0 }; this.entry = e; this.lay(); } // a neighbour: just step across
      else { this.target = base; this.then = () => this.open(e); }
    } else { this.entry = e; this.lay(); this.then = null; this.target = base + 1; }
    this.tell();
  }
  /** The piece before or after this one, in the order they were given. */
  beside(step: 1 | -1) { const list = this.pieces(), i = list.findIndex((e) => e.id === this.entry?.id); return i < 0 ? null : (list[i + step] ?? null); }
  back() { this.settle(); this.then = null; this.target = Math.max(0, Math.round(this.target) - 1); this.tell(); }
  whole() { this.settle(); this.then = null; this.target = 0; this.tell(); }
  /** Zooming by hand, in stops. From the whole valley it begins the way to `toward`. */
  zoom(by: number, toward?: Aim) {
    if (toward && !this.place && !this.look && by > 0 && this.has(toward)) this.set(toward);
    const before = this.stop; this.then = null; this.target = Math.max(0, Math.min(this.last, this.target + by)); if (this.stop !== before) { this.settle(); this.tell(); } }
  /** After zooming by hand: finish the last bit of the way, in the direction of travel. */
  rest(inwards: boolean) { const r = inwards ? Math.ceil(this.target - 0.02) : Math.floor(this.target + 0.02); if (Math.abs(this.target - r) < 0.42) { this.target = r; this.tell(); } }

  /** New entries, or edited ones: stay where we are if that piece still exists. */
  refresh(town: Town) {
    this.town = town; this.settle();
    if ((this.place || this.look) && !this.has(this.place ?? this.look!)) { this.place = this.look = this.entry = this.way = this.then = this.slide = null; this.s = this.v = this.target = 0; }
    else if (this.look) this.lay();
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
    if (this.arriving && this.stop === "piece" && this.s > this.last - 0.05) {
      this.came = Math.min(1, this.came + time / SETTLES(this.place!));
      if (this.came === 1 || this.still) { const id = this.place === "library" && !this.still ? this.arriving.id : null; this.settle(); this.shelved = id; this.tell(); }
    }
    if (this.then && Math.abs(this.s - this.target) < 0.025) { const f = this.then; this.then = null; f(); }
    if (this.s === 0 && this.target === 0 && (this.place || this.look) && !this.then) { this.place = this.look = this.entry = this.way = null; this.tell(); }
    const view = this.way?.at(this.s) ?? { eye: [0, 1.55, 0.2] as V3, ...this.home };
    if (!this.slide) return view;
    this.slide.t = Math.min(1, this.slide.t + time / this.slide.time);
    const t = this.slide.t * this.slide.t * (3 - 2 * this.slide.t), a = this.slide.from, lift = this.slide.lift * Math.sin(Math.PI * t);
    if (this.slide.t === 1) this.slide = null;
    return { eye: [0, 1, 2].map((j) => a.eye[j] + (view.eye[j] - a.eye[j]) * t + (j === 1 ? lift : 0)) as V3, yaw: a.yaw + (view.yaw - a.yaw) * t, pitch: a.pitch + (view.pitch - a.pitch) * t };
  }
}
