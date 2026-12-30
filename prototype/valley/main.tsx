import { useState } from "react";
import { createRoot } from "react-dom/client";
import { _roots, advance } from "@react-three/fiber";
import type { Look, Tier } from "../../src/world/Valley";
import { HOURS, setHour, type Hour } from "../../src/world/light";
import { develop, pack, STILLS, type Shape } from "../../src/world/still";
import World from "../../src/world/World";
import type { About, Screen } from "../../src/lib/story";
import { haltFor } from "../../src/world/journey";
import Through from "../../src/world/Through";
import { categories, goalsOf, saved, towns, WORDS } from "./sample";

// The address after # picks what to show, for example #half,grey,low
const words = location.hash.slice(1).split(","), has = <T extends string>(...list: T[]) => list.find((w) => words.includes(w));
const tier = has<Tier>("high", "medium", "lowest", "low"), look = has<Look>("grey", "real") ?? "real";
type Year = keyof typeof towns;
const YEARS: [Year, string][] = [["empty", "Before"], ["day1", "Day 1"], ["day7", "7"], ["day24", "24"], ["day31", "31"], ["day180", "180"], ["day365", "365"], ["day730", "Year 2"]];

const last = (m: string) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10), ends = (d: string) => last(d.slice(0, 7)) === d;
const expose = (travel: unknown) => { Object.assign(window, { travel }); };
function Page({ wrapped }: { wrapped: () => void }) {
  const [year, setYear] = useState<Year>(words.find((w): w is Year => w in towns) ?? "empty"), [town, setTown] = useState(() => { const t = towns[year](), at = words.find((w) => w.startsWith("fog=")); return at ? { ...t, fog: +at.slice(4) } : t; }), [note, setNote] = useState(""), [fresh, setFresh] = useState<string | null>(null), [adding, setAdding] = useState(false), [hour, turn] = useState<Hour>(has(...HOURS) ?? "evening");
  const add = (name: string) => { const next = saved(town, name); setAdding(false); setTown(next.town); setFresh(next.id); };
  const say = (what: string) => { setNote(`In the app, this opens ${what}. These entries are made up.`); setTimeout(() => setNote(""), 5000); };
  return (
    <>
      <World goals={goalsOf(town)} goal={goalsOf(town).find((g) => words.includes(`goal=${encodeURIComponent(g.id)}`))?.id} onGoal={() => say("that goal")} town={town} hour={hour} fresh={fresh} base="./world/" look={look} tier={tier} opens={(m) => (m === [...town.days.keys()].pop()?.slice(0, 7) && !ends([...town.days.keys()].pop()!) ? last(m) : null)} onEdit={() => say("the entry to edit")} onDay={() => say("that day in the log")} onMonth={() => say("that month's Wrapped")} onTier={(t) => { document.documentElement.dataset.tier = t; }} onTravel={expose} onReady={() => { document.documentElement.dataset.ready = "1"; }} />
      <div className="years" role="group" aria-label="How full the valley is">{YEARS.map(([id, name]) => <button key={id} aria-pressed={id === year} onClick={() => { setYear(id); setTown(towns[id]()); }}>{name}</button>)}</div>
      <div className="years hours" role="group" aria-label="Time of day">{HOURS.map((h) => <button key={h} aria-pressed={h === hour} onClick={() => turn(h)}>{h[0].toUpperCase() + h.slice(1)}</button>)}</div>
      <div className="add">{adding && <ul>{WORDS.map((name) => <li key={name}><button onClick={() => add(name)}>{name}</button></li>)}</ul>}{!adding && <button onClick={wrapped}>See Wrapped</button>}<button aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? "Close" : "Save an entry"}</button></div>
      {note && <p className="note" role="status">{note}</p>}
    </>
  );
}
/** #wrapped shows how Wrapped moves through the valley. In the app these numbers come from the database. */
const Demo = ({ close }: { close?: () => void }) => {
  const [index, go] = useState(0), [there, arrive] = useState(false), [town] = useState(() => towns.day365()), [halts] = useState(() => screens.map((x) => haltFor(x, town, categories, { start: "2027-12-01", end: "2027-12-31" }))), s = screens[index];
  return (
    <>
      <div style={{ position: "fixed", inset: 0 }}><Through town={town} halts={halts} index={index} base="./world/" tier={tier} font="Arial Black, sans-serif" onReady={() => { document.documentElement.dataset.ready = "1"; }} onArrive={arrive} onTravel={expose} /></div>
      <div className="told"><p>{"title" in s ? s.title : s.kind === "fact" ? [s.before, s.big + (/^\d/.test(s.after ?? "") ? "," : ""), s.after].filter(Boolean).join(" ") : ""}</p><div><button data-there={there} onClick={() => go((index + 1) % screens.length)}>{index + 1 < screens.length ? "Next" : "Again"}</button>{close && <button onClick={close}>Close</button>}</div></div>
    </>
  );
};
const fact = (about: About, before: string, big: string, after = ""): Screen => ({ kind: "fact", about, before, big, after });
const screens: Screen[] = [
  { kind: "cover", title: "December 2027", line: "You logged on 31 days." }, { kind: "fact", before: "You logged", big: "131 hours" },
  fact({ category: "Studying" }, "You spent", "26 hours 5 minutes", "studying"), fact({ category: "Friends" }, "You spent", "14 hours", "with friends"), fact({ category: "Rest" }, "You spent", "6 hours 20 minutes", "resting"),
  fact({ category: "Work" }, "You spent", "58 hours", "working"), fact({ category: "Walking" }, "You walked for", "5 hours 20 minutes"), fact({ category: "Family" }, "You spent", "9 hours", "with family"),
  fact({ category: "Social media", less: true }, "Social media took", "22 hours", "6 hours more than in November"), fact({ goal: "Pass the biology exam" }, "", "12 hours", "went toward Pass the biology exam"), fact({ month: "2027-12" }, "The month with the most time logged was", "December"),
  { kind: "end", title: "That was December", lines: [] },
];
const Preview = () => { const [on, set] = useState(false); return on ? <Demo close={() => set(false)} /> : <Page wrapped={() => set(true)} />; };
const root = document.getElementById("root")!;
// Let the first words paint before the heavy work starts
requestAnimationFrame(() => setTimeout(() => createRoot(root, { onUncaughtError: () => setTimeout(() => { root.innerHTML = '<p class="note">This browser stopped drawing in 3D. Reload the page to try again. In the app, the list version is offered here.</p>'; }) }).render(words.includes("wrapped") ? <Demo /> : <Preview />), 30));

// For testing: draws n frames back to back and waits for the graphics chip each time. Works even in a hidden tab
const canvas = () => document.querySelector("canvas")!;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
Object.assign(window, {
  setHour,
  /** The picture for Today, at one time of day. With a name, it is also kept in public/today */
  async still(shape: Shape, hour: Hour, name?: string) {
    const w = window as unknown as { travel: { pose: unknown }; pass: (s: number) => void };
    w.travel.pose = STILLS[shape].pose; setHour(hour);
    for (let i = 0; i < 4; i++) { w.pass(0.1); await wait(25); }
    w.pass(0.1);
    const c = develop(canvas(), shape, hour);
    if (!name) return c;
    const file = await pack(c, 185_000), answer = await fetch(`/keep/${name}.webp`, { method: "POST", body: file });
    return `${name} ${Math.round(file.size / 1024)} KB ${answer.status}`;
  },
  /** Waits until the valley is drawn, then keeps its four pictures. The window must have the picture's own size */
  async shoot(shape: Shape) {
    const w = window as unknown as { pass: (s: number) => void; still: (s: Shape, h: Hour, n: string) => Promise<string> }, said: string[] = [];
    for (let i = 0; i < 300 && !document.documentElement.dataset.ready; i++) { await wait(60); try { w.pass(0.05); } catch { /* not there yet */ } }
    for (const hour of ["morning", "day", "evening", "night"] as const) said.push(await w.still(shape, hour, `${words[0]}-${shape}-${hour}`));
    return said.join(", ");
  },
  stage: () => _roots.get(canvas())!.store.getState(),
  /** Moves time on by hand, as if `seconds` had passed */
  pass(seconds: number) { const t = (window as unknown as { travel: { step: (dt: number) => void } }).travel; for (let k = 0; k < seconds; k += 0.05) t.step(0.05); advance(performance.now()); advance(performance.now()); },
  /** Lets real time pass, one finished frame after another, also in a hidden tab */
  async run(seconds: number) { const gl = canvas().getContext("webgl2")!, px = new Uint8Array(4), end = performance.now() + seconds * 1000; while (performance.now() < end) { advance(performance.now()); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await wait(12); } },
  /** Small pictures of many moments on one sheet. Each step is a name and something to do first */
  async sheet(steps: [string, () => void, number?][], columns = 4, width = 320) {
    const c = canvas(), h = Math.round((width * c.height) / c.width), out = document.createElement("canvas"), x = out.getContext("2d")!;
    out.width = width * columns; out.height = (h + 18) * Math.ceil(steps.length / columns); x.fillStyle = "#111"; x.fillRect(0, 0, out.width, out.height); x.font = "13px sans-serif";
    for (const [i, [name, act, seconds]] of steps.entries()) {
      act();
      for (let k = 0; k < 4; k++) { await new Promise((r) => setTimeout(r, 20)); (window as unknown as { pass: (s: number) => void }).pass((seconds ?? 6) / 4); }
      const px = (i % columns) * width, py = Math.floor(i / columns) * (h + 18);
      x.drawImage(c, px, py + 18, width, h); x.fillStyle = "#fff"; x.fillText(name, px + 4, py + 13);
    }
    document.getElementById("sheet")?.remove(); out.id = "sheet"; out.style.cssText = "position:fixed;inset:0;z-index:9;width:100%;height:100%;object-fit:contain;background:#111"; document.body.append(out);
    return out.width + "x" + out.height;
  },
  bench(n = 40) {
    // Reading a pixel back proves the frame is finished, but the reading itself also takes time. It is measured first and taken off
    const gl = canvas().getContext("webgl2")!, px = new Uint8Array(4), t: number[] = [], w: number[] = [];
    for (let i = 0; i < 15; i++) { const a = performance.now(); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); w.push(performance.now() - a); }
    const wait = w.sort((a, b) => a - b)[7];
    for (let i = 0; i < n; i++) { const a = performance.now(); advance(a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); }
    t.splice(0, 5); t.sort((a, b) => a - b);
    return { ms: +(t[t.length >> 1] - wait).toFixed(1), wait: +wait.toFixed(1), slowest: +(t[Math.floor(t.length * 0.95)] - wait).toFixed(1), canvas: gl.drawingBufferWidth + "x" + gl.drawingBufferHeight, tier: document.documentElement.dataset.tier };
  },
});
