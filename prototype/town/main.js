/* eslint-disable @typescript-eslint/no-unused-expressions */
import { firstDay, fullYear, scrolling, heavyYear, amount, total, longDate, MONTHS } from "./data.js";
import { Town, letterSlots } from "./engine.js";

const $ = (id) => document.getElementById(id);
const PLACES = { library: ["Library", "studying"], bridge: ["Bridge", "work"], table: ["Long table", "friends"], fog: ["Fog", "social media"] };
const year = fullYear();
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const town = new Town($("town"), { still: calm.matches });
$("still").checked = calm.matches;
let view = "", hours = 25, entries = [], run = 0, chosen = null, zoomed = false;

const clock = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const hour = () => ($("light").value === "now" ? clock() : Number($("light").value));
const foot = () => (town.foot = innerWidth >= 760 ? 60 : document.querySelector("footer").offsetHeight);
const words = (title, say) => { $("title").textContent = title.replace(/(\d) (hours?|minutes?)/g, "$1\u00a0$2"); $("say").textContent = say; };
const setZoomed = (on) => { zoomed = on; $("back").hidden = !on; };

async function show(next, { move = true } = {}) {
  const me = ++run, before = view;
  view = next;
  close();
  town.away = null;
  $("number").hidden = $("again").hidden = true;
  $("hours").hidden = view !== "fog";
  for (const b of $("tabs").children) b.toggleAttribute("aria-current", b.dataset.v === view);
  for (const b of $("hours").children) b.setAttribute("aria-pressed", Number(b.dataset.h) === hours);
  const heavy = $("heavy").checked;
  entries = heavy ? heavyYear().filter((e) => e.place !== "fog" || view === "fog") : view === "first" ? firstDay : view === "fog" ? [...year, ...scrolling(hours)] : year;
  const scroll = entries.filter((e) => e.place === "fog"), december = entries.filter((e) => e.place === "library" && e.month === 11);
  if (view === "first") words("January 1", "One study session, one book. Tap the room, then the book.");
  if (view === "year") words("A full year", `${entries.length.toLocaleString("en")} entries, one piece each. Tap a place, then a piece, to read it.`);
  if (view === "fog") words(scroll.length ? `Social media took ${amount(total(scroll))} this month.` : "No social media logged this month.", scroll.length ? `${scroll.length} sessions, one bank of fog each. The town is still there underneath.` : "The air is clear and everything you built is in view.");
  if (view === "books") words("December, in books", "Watch the shelf.");
  foot();
  await document.fonts.load('20px "Tiro Bangla"', "Aআ").catch(() => {});
  if (me !== run) return;
  town.load(entries, hour());
  setZoomed(false);
  if (view === "first") {
    await town.flyTo(town.frame(420, 735, 640, 700), before && move ? 1000 : 0);
  } else if (view === "books") {
    const room = town.scene.rooms[town.scene.rooms.length - 1].view;
    await town.flyTo(town.frame(room.x, room.y, room.w, 116), before && move ? 1500 : 0);
    if (me === run) await number(me, december);
  } else await town.flyTo(town.home(), before && move ? 1000 : 0);
}

async function number(me, list) {
  const say = amount(total(list)), wide = Math.min(innerWidth, 620), room = town.h - town.foot, big = Math.min(wide * 0.5, room * 0.34), small = Math.min(wide * 0.275, room * 0.24);
  const top = innerWidth >= 760 ? (town.h - big - small * 1.1) / 2 - 20 : 76 + Math.max(0, (room - 76 - big - small - 130) / 2) + 46;
  const [n, unit] = say.split(" ");
  const slots = letterSlots([{ text: n, size: big, y: top, gap: big * 0.24 }, { text: unit, size: small, y: top + big + small * -0.12, gap: small * 0.2 }], list.map((e) => e.minutes), { x: (innerWidth - wide) / 2, w: wide });
  if (!town.still) await town.wait(450);
  if (me !== run) return;
  $("over").textContent = "In December you studied for";
  $("spoken").textContent = say;
  $("under").textContent = `${list.length} sessions, ${list.length} books`;
  $("over").style.top = `${top - 56}px`;
  $("under").style.top = `${top + big + small * 0.88 + 26}px`;
  $("number").hidden = false;
  if (slots) await town.send(list.map((e) => e.id), slots);
  if (me !== run) return;
  words(`You studied for ${say} in December.`, "Tap a book in the number to read it.");
  if (!town.still) {
    await town.wait(5200);
    while (chosen && me === run) await town.wait(300);
    if (me !== run) return;
    $("number").hidden = true;
    await town.recall();
    if (me !== run) return;
    words("Back on the shelf", "Every book returns to its own place.");
  }
  $("again").hidden = town.still;
  foot();
}

function select(hit) {
  if (!hit) return;
  chosen = hit.entry;
  const e = hit.entry, same = entries.filter((x) => x.place === e.place), i = same.indexOf(e);
  $("sentence").textContent = e.text;
  $("when").textContent = `${longDate(e.date)}. ${e.minutes === null ? "No minutes given" : amount(e.minutes)}, ${PLACES[e.place][1]}.`;
  $("prev").disabled = i <= 0;
  $("next").disabled = i >= same.length - 1;
  $("page").hidden = false;
  if (town.away) return;
  town.selected = { ...hit, at: performance.now() };
  town.busy = true;
  if (hit.place !== "fog") {
    setZoomed(true);
    const w = hit.book ? 30 : hit.place === "bridge" ? Math.max(74, hit.w * 2.2) : 62;
    const keep = town.foot;
    town.foot = innerWidth >= 760 ? 60 : $("page").offsetHeight + 12;
    town.flyTo(town.frame(hit.x + hit.w / 2, hit.y + hit.h / 2, w), 950);
    town.foot = keep;
  }
}
function step(by) {
  const same = entries.filter((x) => x.place === chosen.place), e = same[same.indexOf(chosen) + by];
  if (!e) return;
  if (town.away) return select({ entry: e, place: e.place });
  select(e.place === "fog" ? town.banks.find((b) => b.id === e.id) : town.scene.byId.get(e.id));
}
function close() {
  chosen = null;
  town.selected = null;
  town.busy = true;
  $("page").hidden = true;
}

// ---- touch, mouse, keys ----
const el = $("town"), touch = new Map();
let start = null, moved = 0;
const later = () => { clearTimeout(town.rest); town.rest = setTimeout(() => { if (!touch.size && !town.move) town.settle(); }, 140); };
const free = () => { if (town.move) { town.move.done(); town.move = null; } setZoomed(town.cam.z > town.home().z * 1.15 || zoomed); };
const pin = (px, py, z) => { const [x, y] = town.world(px, py); town.cam.z = z; town.bounds(town.cam); town.cam.x = x - (px - town.w / 2) / town.cam.z; town.cam.y = y - (py - town.h / 2) / town.cam.z; town.bounds(town.cam); };
el.addEventListener("pointerdown", (e) => {
  el.setPointerCapture(e.pointerId);
  touch.set(e.pointerId, [e.clientX, e.clientY]);
  if (touch.size === 1) (start = [e.clientX, e.clientY]), (moved = 0);
  else moved = 99;
});
el.addEventListener("pointermove", (e) => {
  const was = touch.get(e.pointerId);
  if (!was || town.away) return;
  const old = [...touch.values()].map((p) => [...p]);
  touch.set(e.pointerId, [e.clientX, e.clientY]);
  moved = Math.max(moved, Math.hypot(e.clientX - start[0], e.clientY - start[1]));
  if (moved < 8) return;
  town.dragging = true;
  free();
  const now = [...touch.values()];
  if (now.length === 1) {
    town.cam.x -= (now[0][0] - old[0][0]) / town.cam.z;
    town.cam.y -= (now[0][1] - old[0][1]) / town.cam.z;
    town.bounds(town.cam);
  } else {
    const gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, mid = (p) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
    const [ax, ay] = mid(old), [bx, by] = mid(now);
    town.cam.x -= (bx - ax) / town.cam.z;
    town.cam.y -= (by - ay) / town.cam.z;
    pin(bx, by, (town.cam.z * gap(now)) / gap(old));
  }
});
const up = (e) => {
  if (!touch.delete(e.pointerId)) return;
  if (touch.size) return;
  town.dragging = false;
  if (moved >= 8) return later();
  if (e.type === "pointercancel") return;
  const found = town.hit(e.clientX, e.clientY);
  if (!found) return close();
  if (found.hit) return select(found.hit);
  close();
  setZoomed(true);
  town.flyTo(town.frame(found.view.x, found.view.y, found.view.w, 118), 1100);
};
el.addEventListener("pointerup", up);
el.addEventListener("pointercancel", up);
el.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (town.away) return;
  free();
  pin(e.clientX, e.clientY, town.cam.z * Math.exp(-e.deltaY * 0.0016));
  town.busy = true;
  later();
}, { passive: false });
el.addEventListener("keydown", (e) => {
  const go = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
  if (town.away || (!go && !"+=-".includes(e.key))) return;
  e.preventDefault();
  free();
  if (go) (town.cam.x += go[0] / town.cam.z), (town.cam.y += go[1] / town.cam.z), town.bounds(town.cam);
  else pin(town.w / 2, town.h / 2, town.cam.z * (e.key === "-" ? 0.75 : 1.33));
  town.busy = true;
  later();
});
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("options").open) chosen ? close() : zoomed && $("back").click(); });

$("tabs").onclick = (e) => e.target.dataset.v && show(e.target.dataset.v);
$("hours").onclick = (e) => { if (e.target.dataset.h) (hours = Number(e.target.dataset.h)), show("fog"); };
$("again").onclick = () => show("books");
$("shut").onclick = close;
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("back").onclick = () => {
  close();
  setZoomed(false);
  if (view === "books") return show("year");
  town.flyTo(view === "first" ? town.frame(420, 735, 640, 700) : town.home(), 1000);
};
$("more").onclick = () => $("options").showModal();
$("done").onclick = () => $("options").close();
$("light").onchange = () => show(view, { move: false });
$("heavy").onchange = () => { $("speed").hidden = !$("heavy").checked; show(view === "first" ? "year" : view, { move: false }); };
$("still").onchange = () => { town.still = $("still").checked; show(view, { move: false }); };
$("aslist").onclick = () => { $("options").close(); list(); $("list").hidden = false; $("unlist").focus(); };
$("unlist").onclick = () => { $("list").hidden = true; $("more").focus(); };

function list() {
  const out = $("groups"), node = (t, text) => Object.assign(document.createElement(t), text === undefined ? {} : { textContent: text });
  out.replaceChildren();
  for (const [key, [name, about]] of Object.entries(PLACES)) {
    const all = entries.filter((e) => e.place === key);
    if (!all.length) continue;
    out.append(node("h3", name), node("p", `${amount(total(all))} of ${about}, ${all.length} ${all.length === 1 ? "entry" : "entries"}`));
    for (const m of [...new Set(all.map((e) => e.month))]) {
      const mine = all.filter((e) => e.month === m), d = node("details"), ul = node("ul");
      d.append(node("summary", `${MONTHS[m]}: ${amount(total(mine))}`), ul);
      d.addEventListener("toggle", () => {
        if (ul.childElementCount) return;
        for (const e of mine) { const li = node("li", e.text); li.append(node("small", `${longDate(e.date)}. ${e.minutes === null ? "No minutes given" : amount(e.minutes)}`)); ul.append(li); }
      });
      out.append(d);
    }
  }
}

let wide = innerWidth;
addEventListener("resize", () => {
  town.resize();
  if (innerWidth !== wide) { wide = innerWidth; show(view, { move: false }); }
  else { town.base = null; town.settle(); }
});

// Frames a second while the picture is moving, for the speed check
let beats = [];
(function loop(now) {
  town.tick(now);
  if (town.move || town.dragging) beats.push(now);
  else {
    if (beats.length > 20) $("speed").textContent = `${Math.round(((beats.length - 1) * 1000) / (beats[beats.length - 1] - beats[0]))} frames a second at the last movement. 60 is perfect, under 30 feels slow.`;
    beats = [];
  }
  requestAnimationFrame(loop);
})(performance.now());
window.town = town;
show("year");
