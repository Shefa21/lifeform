// Made-up entries for the prototype. No database is involved.
// An entry has the same shape as a real activity: { id, place, date, text, minutes | null }.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const TEXT = {
  library: [
    "Read chapter 4 of cell biology and made notes", "Practised integrals until they stopped looking strange", "পরিসংখ্যানের অঙ্ক করলাম",
    "Watched two lectures on the Mughal economy", "Flashcards on the bus", "Rewrote my statistics notes", "ইতিহাসের তৃতীয় অধ্যায় শেষ করলাম",
    "Past paper, question by question", "Finally understood eigenvectors", "Organic chemistry with the good textbook", "Summarised three papers on river deltas",
    "রসায়নের সূত্র ঝালিয়ে নিলাম", "Group study in the library", "Corrected my mock exam", "Learned to read a phase diagram",
  ],
  bridge: [
    "Wrote the first draft of the report", "Client call and follow-up notes", "Fixed the invoice template", "Prepared slides for Monday", "মাসিক প্রতিবেদন লিখলাম",
    "Cleared the inbox", "Interviewed two candidates", "Planned the week with the team", "Reviewed the budget", "Wrote documentation nobody had written",
  ],
  table: [
    "Tea with Nadia after class", "Dinner at Rafi's, stayed too late", "বন্ধুদের সাথে টিএসসিতে আড্ডা", "Long call with Maya", "Football, then parathas",
    "Birthday dinner for Tania", "Walked by the river with Imran", "Board games until midnight", "নাদিয়ার সাথে চা", "Helped Sami move house",
  ],
  fog: ["Scrolled in bed", "Short videos after lunch", "রাতে রিলস দেখলাম", "Checked the feed, then checked it again", "Scrolled on the bus", "Watched strangers renovate a kitchen"],
};

const CHOICES = {
  library: [15, 20, 25, 30, 30, 45, 45, 60, 60, 75, 90, 120, 180, null],
  bridge: [30, 45, 60, 60, 60, 90, 90, 120, 180, null],
  table: [45, 60, 90, 120, 150, 180, 240, null],
  fog: [15, 20, 30, 35, 45, 60, 75],
};

const pad = (n) => String(n).padStart(2, "0");

function month(place, m, count, seed) {
  const r = rng(seed * 100 + m);
  const days = new Date(2027, m + 1, 0).getDate();
  return Array.from({ length: count }, () => ({
    day: 1 + Math.floor(r() * days),
    text: TEXT[place][Math.floor(r() * TEXT[place].length)],
    minutes: CHOICES[place][Math.floor(r() * CHOICES[place].length)],
  }))
    .sort((a, b) => a.day - b.day)
    .map((e, i) => ({ id: `${place}-${m}-${i}`, place, month: m, date: `2027-${pad(m + 1)}-${pad(e.day)}`, text: e.text, minutes: e.minutes }));
}

// Splits an exact total over a number of sessions, in steps of five minutes.
function exact(list, total, seed) {
  const r = rng(seed);
  const w = list.map(() => 0.35 + r() * r() * 2.2);
  const sum = w.reduce((a, b) => a + b, 0);
  let left = total;
  list.forEach((e, i) => {
    e.minutes = i === list.length - 1 ? left : Math.max(5, Math.round((w[i] / sum) * total / 5) * 5);
    left -= e.minutes;
  });
  if (left !== 0 || list.some((e) => e.minutes < 5)) {
    const last = list[list.length - 1];
    if (last.minutes < 5) {
      const big = list.reduce((a, b) => (b.minutes > a.minutes ? b : a));
      big.minutes -= 5 - last.minutes;
      last.minutes = 5;
    }
  }
  return list;
}

export const firstDay = [{ id: "library-0-0", place: "library", month: 0, date: "2027-01-01", text: "Read the first chapter of a new book", minutes: 45 }];

export function fullYear() {
  const study = [21, 24, 19, 26, 30, 17, 14, 18, 23, 27, 22, 28];
  const work = [28, 27, 30, 29, 29, 31, 26, 30, 30, 29, 30, 27];
  const friends = [6, 7, 5, 8, 7, 6, 9, 8, 6, 7, 6, 9];
  const all = [];
  for (let m = 0; m < 12; m++) {
    const books = month("library", m, study[m], 11);
    all.push(...(m === 11 ? exact(books, 14 * 60, 5) : books), ...month("bridge", m, work[m], 23), ...month("table", m, friends[m], 37));
  }
  return all;
}

export const scrolling = (hours) => (hours ? exact(month("fog", 11, Math.round(hours * 1.45), 51 + hours), hours * 60, 7 + hours) : []);

// Speed check: 3,000 entries across the same four places.
export function heavyYear() {
  const all = [];
  for (let m = 0; m < 12; m++) all.push(...month("library", m, 118, 61), ...month("bridge", m, 107, 62), ...month("table", m, 25, 63));
  return [...all, ...month("fog", 11, 360, 64)];
}

export const amount = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  return [h && `${h} ${h === 1 ? "hour" : "hours"}`, (m || !h) && `${m} ${m === 1 ? "minute" : "minutes"}`].filter(Boolean).join(" ");
};
export const total = (list) => list.reduce((s, e) => s + (e.minutes ?? 0), 0);
export const longDate = (d) => new Date(`${d}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
