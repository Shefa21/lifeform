// Fills the separate sample account with made-up data, so Wrapped can be previewed.
// It writes as that account, so Row Level Security keeps it away from every other user.
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (Date.now() >= Date.parse("2026-12-31T18:00:00Z")) throw new Error("No sample data after January 1, 2027.");
process.loadEnvFile(".env.local");
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TEST_SUPABASE_SECRET_KEY } = process.env;
const EMAIL = "sample@example.com";
const quiet = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(SUPABASE_URL, TEST_SUPABASE_SECRET_KEY, quiet);
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, quiet);
const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

let password = process.env.SAMPLE_PASSWORD;
if (!password) {
  password = `sample-${randomBytes(4).toString("hex")}`;
  must(await admin.auth.admin.createUser({
    email: EMAIL, password, email_confirm: true,
    user_metadata: { time_zone: "Asia/Dhaka" },
    app_metadata: { preview: true }, // Only the admin key can set this. It opens every Wrapped early.
  }));
  fs.appendFileSync(".env.local", `SAMPLE_EMAIL=${EMAIL}\nSAMPLE_PASSWORD=${password}\n`);
}
const { user } = must(await db.auth.signInWithPassword({ email: EMAIL, password }));
if (user.email !== EMAIL) throw new Error("Wrong account.");

must(await db.from("activities").delete().eq("user_id", user.id));
must(await db.from("goals").delete().eq("user_id", user.id));
const categories = new Map(must(await db.from("categories").select("id, name")).map((c) => [c.name, c.id]));

const goals = {};
for (const [name, starting_point, target, history] of [
  ["Publish my paper", "An outline and two pages of notes", "Submitted to a journal", [["active", "2025-11-10"], ["finished", "2026-05-22"]]],
  ["Run 5 km", "Out of breath after 1 km", "5 km without stopping", [["active", "2026-02-01"]]],
  ["Learn to swim", "Can float", null, [["active", "2026-04-12"], ["paused", "2026-08-03"]]],
  ["বারোটা বই পড়া", "শূন্য", "১২টা বই", [["active", "2026-01-01"]]],
]) {
  const { id } = must(await db.from("goals").insert({ name, starting_point, target }).select("id").single());
  goals[name] = id;
  for (const [status] of history.slice(1)) must(await db.from("goals").update({ status }).eq("id", id));
  let step = 0;
  for (const row of must(await admin.from("goal_changes").select("id, field, old_value").eq("goal_id", id).order("id"))) {
    if (row.field === "status" && row.old_value !== null) step++;
    must(await admin.from("goal_changes").update({ changed_on: history[step][1] }).eq("id", row.id));
  }
}

// text, category, usual minutes, how often (per 100 days), goal, from, to
const habits = [
  ["Studied statistics", "Studying", 80, 34], ["Wrote the paper", "Studying", 95, 38, "Publish my paper", "2025-11-10", "2026-05-22"],
  ["Tutoring", "Work", 120, 40], ["Built the app", "Projects", 110, 18, null, "2026-06-01"], ["Morning walk", "Walking", 30, 48],
  ["নদীর ধারে হাঁটা", "Walking", 45, 9], ["Ran", "Exercise", 28, 30, "Run 5 km", "2026-02-01"], ["Swimming lesson", "Exercise", 60, 14, "Learn to swim", "2026-04-12", "2026-08-03"],
  ["Tea with friends", "Friends", 90, 16], ["Called Ma", "Family", null, 30], ["Dinner with family", "Family", 70, 22],
  ["বই পড়া", "Reading", 40, 36, "বারোটা বই পড়া", "2026-01-01"], ["Scrolled", "Social media", 50, 55], ["Watched a film", "Entertainment", 120, 11],
  ["Cooked", "Chores", 45, 30], ["Cleaned", "Chores", null, 12], ["Afternoon nap", "Rest", 40, 15],
];
let seed = 20260101;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const rows = [];
for (let t = Date.UTC(2025, 6, 1); t <= Date.UTC(2026, 11, 29); t += 86_400_000) {
  const local_date = new Date(t).toISOString().slice(0, 10);
  if (random() < 0.12) continue; // Days with nothing logged are normal.
  const season = 0.75 + 0.5 * Math.abs(Math.sin(t / 6e9));
  for (const [text, category, usual, chance, goal, from = "2025-07-01", to = "2026-12-31"] of habits) {
    if (local_date < from || local_date > to || random() * 100 > chance * season) continue;
    const minutes = usual === null || random() < 0.06 ? null : Math.max(5, Math.round((usual * (0.5 + random())) / 5) * 5);
    rows.push({ local_date, text, category_id: categories.get(category), minutes, goal_id: goal ? goals[goal] : null });
  }
}
for (let i = 0; i < rows.length; i += 1000) must(await db.from("activities").insert(rows.slice(i, i + 1000)));
console.log(`Sample account ready: ${rows.length} activities. Its sign-in details are in .env.local.`);
