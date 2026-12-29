# Night of December 30, 2026

Nothing was merged to `main`, deployed or pushed. The live database and your account were not touched. Prompt 1 of 6 never arrived; prompts 2 to 6 are done.

## What works
- **Daily log** (branch `log-checks`): adding, editing, deleting, past days, after midnight, bad connection, Bangla, goals, forgot password and export all work. Six bugs were found and fixed. The worst one could throw away an unsaved entry.
- **The valley** (branch `valley`): starts empty and fills as you log. Drag, zoom, tap, Back and Whole valley work at phone and laptop size. Fourteen places are planned, and no path goes through walls or the ground.
- **Library**: you fly through the window into a lamplit hall. One book per study entry. Tapping a book takes it off the shelf and shows your sentence on its cover, with date, minutes, goal and Edit.
- **Rules**: the category decides the place, minutes decide the size, and one entry changes only its own piece. Less categories make fog from this month's minutes.
- **In the app**: a World switch in Settings, a World tab, a choice of place with pictures for each category, and a plain list version. Today loads no 3D.
- **Tests**: 95 unit and 55 database tests pass. Types, lint and build are clean.

## What doesn't work yet
- All places except the library are grey shapes, as you asked.
- Opening the valley freezes the page for 2 to 4 seconds on this laptop. A phone may take longer.
- Saving does not yet show the new piece being placed, light is always dusk, goals do not light up their pieces, and Wrapped does not travel through the valley.
- After Edit you land on that day, not back in the valley.
- Still least realistic: the orange cliff on the right, the bare slope under the house, steps that seem to float, and thin bright outlines on trees in fog.

## What I did not test
- Any real phone. All sizes were imitated on this laptop.
- Reduced motion, by eye.
- The valley choosing its own quality level in a normal, visible window. Each level was tested by setting it by hand.
- The daily log at laptop size, beyond a look at the sign-in page. It was tested at phone size.
- Real reset emails, the iPhone share sheet, and a real mobile network.
- Two devices saving at the same instant on real Postgres. The test database handles one request at a time.
- The database change on the live project.

## Decisions for you
1. **Today, before real use: may I merge and deploy `log-checks`?** I recommend yes. It has no database change and does not include the World.
2. **Do you like the style of the valley and the library?** If yes, I give the other places real materials next.
3. **May I apply the database change?** Not needed for January 1. It must go in before `valley` is deployed, with an export first. Details below.
4. **Should minutes be suggested only when the text is exactly the same?** Now, typing "Read" fills in 30 minutes and the goal from "Read two chapters". I recommend yes.
5. **Keep the local test database?** I recommend yes. It lets tests run after January 1 without going near your data.

## Preview
- Private page, made-up entries, opens on your phone too: https://claude.ai/artifact/XbaWWxwZ6KzReQCoq84MFw
- On this computer: `npx vite prototype/valley --port 5179`, then http://localhost:5179/#empty (also `#half`, `#full`, `#full,fog=0.9`)

## The 5 best screenshots
| | |
|---|---|
| ![Empty valley](night/19-round-3-after-empty.jpg) January 1: empty | ![Full year](night/20-round-3-after-full.jpg) A full made-up year |
| ![Inside the library](night/24-library-inside.jpg) Inside the library | ![Heavy fog](night/28-fog-thickest.jpg) Fog at its thickest |

![One book on a phone](night/25-library-one-book-phone.jpg) One book, on a phone

---

## The database change (not applied anywhere real)
File: `supabase/migrations/20261231000000_world.sql`. It only adds. Nothing existing is removed or rewritten, and the app that is live now would keep working with it.
- `categories` gets a place, a direction (More, Less, Just notice) and an optional weekly target.
- `world_pieces` (new): the permanent number of each entry at a place. A deleted number is never used again. If a category moves away and comes back, every piece returns to its own spot.
- `world_places` (new): how many numbers each place has given out, so deleting an entry never shrinks a building.
- Both new tables have Row Level Security, and a test proves one user cannot see or change another's.
- The export includes both.
- Tried on a throwaway database that already held 90 entries: all were kept, and numbered from the oldest.
- A starting category you have renamed gets no place until you choose one.

## What your additions changed in the plan
- "January 1: one small lit room, one book" became an empty valley. The first entry in a category creates its place.
- Reading has its own small room beside the library. Work is the bridge, Rest is lanterns on the lake, Chores is the garden.
- Three spare places for your own categories: orchard, boats, hill tower.

## Log

### Prompt 2: the daily log (branch `log-checks`)
Tested in the real built app at phone size, against a throwaway database on this computer. Bugs fixed:
1. Editing or cancelling one activity threw away another, unsaved one.
2. A failed edit was not kept if the page closed.
3. "Try again" on a failed page did nothing.
4. A failed delete said "didn't save", and slow saves said nothing.
5. The export file carried yesterday's date between midnight and 6 AM.
6. Typing a date on a laptop jumped to the year 0002.

Left as it is: text typed into a new goal is not kept if the page closes.

### Prompt 3: every place in grey, and exploring
- Pictures 05 to 10 in `docs/night`.
- Tests caught trees standing on the path, steps through the house, boats behind the library, and seats in the cinema. All moved.

### Prompt 4: materials, light, water, mist
Three rounds of five faults. Before and after: pictures 11 to 23.
1. Mountains and sky ending at the side; a rock dome; lime ground; bare far shore; violet sky.
2. Flat vivid leaves; bare lawn; white grass sticks; smooth library bank; neon lupins.
3. The beach was a picture of stones and is now real pebbles; upright reeds; glaring lanterns; teal water; mist without shape.

Time to draw one frame on this laptop's built-in graphics. 33 ms or less means 30 frames a second. The measuring tool's own waiting time is taken off, so read these as close estimates.

| Level | Phone size | Laptop size |
|---|---|---|
| High | 70 ms | 128 ms |
| Medium | 31 ms | 53 ms |
| Low | 10 ms | 18 ms (28 with 4,800 entries) |
| Lowest | 12 ms | 18 ms |

The level is guessed at the start and steps down by itself when frames are slow. It never steps back up until the World is opened again.

### Prompt 5: the library inside, the rules, and the fog
- Pictures 24 to 31.
- Fog: with a weekly target, half of the fog means exactly the target. Without one, half means 30 minutes a day. A day without entries adds nothing. An entry without minutes adds one thin wisp, never a guessed time.
- Shelves hold 5,320 books. The first plan put two cases inside a wall and reused spots after 2,660. Both are fixed.
- I also added the World page to the app, because the choice of place needs one. It is only on the branch.

### Prompt 6: review
- No keys, passwords or personal data in anything new. The only "key" is a fake one for the local test database.
- Fixed: on a phone that cannot draw 3D, or when the pictures fail to load, the World said "Opening the valley…" forever. Now it offers the list.
- Fixed: an entry saved at the same instant as its category moved could have been missing from the valley.

### Step in hand: one realistic view of the library at dusk (branch `valley`)
- Mountains are carved once by a script and stored as pictures, so the phone does not calculate them.
- Three rounds of "five least realistic things" were done. Round 1: tree, pale sky, frosted forest, stiff meadow, neon lupins. Round 2: blocky sky, smooth peaks, table and trunks, flat mist, dry stones. Round 3: table height, white stone edges, broken reflections, cloned daisies, lime trees.
- The two standing figures from the grey view were removed. They looked false next to real materials.
- Time to draw one frame at phone size on this laptop's Intel graphics: high 50 ms, medium 31 ms, low 16 ms. 33 ms or less means 30 frames a second. No real phone was tested.
- Added package: `postprocessing` (allowed in your prompt). `drei` was not needed.
