// Today with made-up entries: the app's own page and form, with a stand-in for saving.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ActivityForm } from "@/components/activity-form";
import { Today, type Said } from "@/components/today";
import type { ActivityInput } from "@/lib/schemas";
import { HOURS, type Hour } from "@/lib/today";
import { pictureOf, scaleOf } from "@/world/objects";
import { isPlace, PLACES, STARTING } from "@/world/town";
import "@/app/globals.css";
import "./fonts.css";
import "./options.css";

const TODAY = "2027-03-18", NAMES = Object.keys(STARTING), goals = [{ id: "g1", name: "Finish the physics book" }];
const say = (text: string, minutes: number | null, category: string, piece: number, goal = ""): Said => {
  const at = STARTING[category].place, place = isPlace(at) ? at : null;
  return { id: `${category}-${piece}`, text, minutes, about: [category, goal].filter(Boolean).join(", "), picture: pictureOf(place, piece), thing: place ? PLACES[place].piece : "The tree of this day", scale: scaleOf(minutes) };
};
const TEN = [
  say("পদার্থবিজ্ঞানের তৃতীয় অধ্যায় শেষ করলাম", 90, "Studying", 5, goals[0].name),
  say("Walked to the river and back", 45, "Walking", 12),
  say("Fixed the login page, then wrote down what still breaks when the connection drops in the middle of saving", 150, "Work", 40),
  say("মায়ের সাথে রান্না", 60, "Family", 3),
  say("Called Nadia", 25, "Friends", 7),
  say("Read two chapters of পথের পাঁচালী", 70, "Reading", 9),
  say("বন্ধুদের সাথে নদীর ধারে বসে পুরোনো দিনের গল্প করলাম, চা খেলাম, আর ঠিক করলাম সামনের মাসে সবাই মিলে সিলেট যাব যদি ছুটি পাওয়া যায়", 120, "Friends", 11),
  say("Watered the plants and cleaned the kitchen", null, "Chores", 17),
  say("Scrolled reels", 40, "Social media", 0),
  say("Watched a film with my brother that neither of us understood, and then argued about the ending for longer than the film itself had lasted, which was the best part of the whole evening", 180, "Entertainment", 5),
];
const ONE: Record<string, Said[]> = { English: [say("Walked to the river and back", 45, "Walking", 12)], Bangla: [TEN[0]] };
const past = TEN.map((e) => ({ text: e.text, category_id: e.about.split(", ")[0], minutes: e.minutes, goal_id: null, uses: 1 }));

const words = location.hash.slice(1).split(","), has = <T extends string>(list: readonly T[], or: T) => list.find((w) => words.includes(w)) ?? or;
const STAGE: Record<string, string> = { "0": "empty", "1": "day7", "10": "day180" };
function Page() {
  const [type, setType] = useState(has(["type1", "type2", "type3"], "type1").slice(4)), [many, setMany] = useState(has(["none", "one", "bangla", "ten"], "one")), [hour, setHour] = useState<Hour>(has(HOURS, "evening"));
  const [added, setAdded] = useState<Said[]>([]), [told, setTold] = useState(""), [day, setDay] = useState(words.includes("past") ? "2027-03-17" : TODAY);
  const list = [...(many === "none" ? [] : many === "ten" ? TEN : many === "bangla" ? ONE.Bangla : ONE.English), ...added], count = many === "none" ? "0" : many === "ten" ? "10" : "1";
  useEffect(() => {
    const kept = (e: Event) => { const d = (e as CustomEvent<ActivityInput>).detail; setAdded((a) => [...a, { ...say(d.text, d.minutes ?? null, d.category_id, 3 + a.length * 4, d.goal_id ? goals[0].name : ""), id: d.id }]); };
    const go = (e: Event) => { const to = (e as CustomEvent<string>).detail; if (to.startsWith("/?d=") || to === "/") return setDay(to === "/" ? TODAY : to.slice(4)); setTold(to.startsWith("/world") ? "In the app, this flies to the object in your valley." : to.startsWith("/activities") ? "In the app, this opens the entry to edit it." : "In the app, this opens that page. It gets the new style after you choose."); setTimeout(() => setTold(""), 3500); };
    addEventListener("kept", kept); addEventListener("go", go);
    return () => { removeEventListener("kept", kept); removeEventListener("go", go); };
  }, []);
  const row = (name: string, now: string, options: readonly (readonly [string, string])[], set: (v: string) => void) => <div role="group" aria-label={name}><span>{name}</span>{options.map(([v, label]) => <button key={v} aria-pressed={v === now} onClick={() => set(v)}>{label}</button>)}</div>;
  return (
    <div data-type={type}>
      <Today userId="preview" date={day} today={TODAY} timeZone="Asia/Dhaka" hour={hour} stage={has(["empty", "day1", "day7", "day31", "day180", "day365"], STAGE[count])} entries={list} saved={added.at(-1)?.id} worldOn notice={null}>
        <ActivityForm key={added.length} line userId="preview" timeZone="Asia/Dhaka" today={TODAY} date={day} categories={NAMES.map((n) => ({ id: n, name: n }))} goals={goals} past={past} savedIds={added.map((a) => a.id)} />
      </Today>
      {words.includes("clean") ? null : (
        <div className="switches">
          {row("Type", type, [["1", "1"], ["2", "2"], ["3", "3"]], setType)}
          {row("Entries", many, [["none", "0"], ["one", "1"], ["bangla", "1 বাংলা"], ["ten", "10"]], (v) => { setMany(v as typeof many); setAdded([]); scrollTo(0, 0); })}
          {row("Light", hour, HOURS.map((h) => [h, h[0].toUpperCase() + h.slice(1)] as const), (v) => setHour(v as Hour))}
        </div>
      )}
      {told ? <p className="told" role="status">{told}</p> : null}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Page />);
