# LIFEFORM: roadmap

**Goal:** the whole app works in a simple form by January 1, 2027. After that, it is improved while in daily use.

---

## Phase 1: the whole app, simple version (CURRENT, December 30 to 31)

One step at a time. After each: run the tests, deploy, list what is unfinished, and wait for the user's OK.

### Step 1: Log and goals (Wednesday 30) (DONE)
- Sign up, sign in, sign out, forgot password, with user isolation tested
- Add, edit and delete activities, for today or any past day
- Between midnight and 4 AM, Add asks "Today or yesterday?"
- Categories: starting list, add, rename, hide, delete when empty
- Goals: create, edit, pause, finish, let go, delete when empty
- Goal page with total time and activities
- Category, minutes and goal suggestions, using simple matching
- Export everything as JSON
- Can be added to a phone's home screen

**Finished when:** I can log a real day on my phone, a new activity shows on its goal page with the right total, and "Forgot password" works on the live site.

### Step 2: Wrapped (Thursday 31, morning) (CURRENT STEP)
- Monthly first, then half-year and yearly. All use one feature with a start and end date
- Queries and tests for every number first, then the story screens
- Activities without minutes are counted as times
- Half-year and yearly add month-by-month changes, and goals then and now
- Opens on the dates in `VISION.md`. A test account can preview any period

**Finished when:** all three open in the test account with a year of sample data, and the numbers match the tests.

### Step 3: World (moved to January, built on a separate branch)
The flat landscape and the 2.5D town prototype were both dropped on December 30, 2026. The world is now a realistic 3D valley. It stays hidden until it is ready, and will include everything logged from January 1. Each stage stops for the user's OK.

1. One view, the library across the lake at dusk, in grey shapes (done)
2. Materials, light, water and mist on that one view. Compare with the reference photos, list the five least realistic things and fix them, three times (done)
3. Every place planned in grey, exploring, the library interior, and the fog (done, style approved)
4. The empty start: a tree for each logged day, a mountain for each month (done, approved on December 30, 2026, with buildings that begin as low walls. See `WORLD-START.md`)
5. Real materials for the other places, and real building sites (done, approved on December 30, 2026. See `WORLD-PLACES.md`)
6. Showing a new piece after saving (built on the branch `valley`)
7. The new Today page, a view of the valley with the day written across it, and the same look for every other page (done, approved on December 30, 2026, and live from December 31 with the World kept off)
8. Light by local time (done, approved December 31, 2026. See `WORLD-LIGHT.md`)
9. Goals that light up their pieces, and Wrapped travelling through the valley (built on the branch `valley`, waiting for the user's OK. See `WORLD-WRAPPED.md`)
10. Asked for by the user on December 31, plan written and waiting for the user's OK (`FOCUS-PLAN.md`): an optional focus timer. A piece grows while the user focuses, and stopping fills in the minutes of a normal entry, which then stands in the valley. Most entries will not use it
11. Asked for by the user on December 31, not decided: one or two pictures on an entry, shown in that month's Wrapped. `VISION.md` says no photos, so the user has to change that first. It would need private storage, a database change, and pictures in the export

The World's two database changes (`20261231000000_world.sql` and `20261231100000_month_changes.sql`) are written but not applied

Rules: separate branch, test database only, and no changes to the live log or its data.

**Finished when:** logging an activity adds the right piece, and it runs at 30 frames a second on a mid-range phone.

### Step 4: Final check (Thursday 31, evening)
- No new features
- Fix bugs, open an export and check it is complete
- Create my real account with no sample data in it, then turn off new sign-ups
- Complete the whole flow once on my phone

### If behind
- **Wednesday night, step 1 not solid:** keep working on it. Everything else waits.
- **Thursday midday, Wrapped unfinished:** finish monthly only. The first one opens January 31.
- **Thursday mid-afternoon, world unfinished:** hide it. It will include everything logged from January 1 when it arrives.

Never cut minutes, past-day editing, user isolation or export.

### Sample data
Lives only in a separate test account, clearly named. It must never be added to my real account.

### Data model
- `profiles`: time zone, world on or off
- `categories`: name, colour, world area, hidden. With the world: place, direction, weekly target
- `world_pieces`, `world_places` (with the world, not live yet): the permanent spot of each entry
- `goals`: name, starting point, target, target date, status
- `goal_changes`: goal, date, what changed
- `activities`: local date, text, category, minutes, goal, note, created and updated times

Wrapped and the world are both calculated from these tables.

---

## Phase 2: improve with real use (January 2027)
- Before the first database change: set up a separate place to test (Docker or a second Supabase project)
- Fix what annoys me in daily use
- Automatic backups
- By January 28: hand-check one category against my real January
- **January 31:** first real Wrapped

## Phase 3: polish (February to May)
Better Wrapped design and wording.

## Fixed dates
- **Mid-June:** test half-year Wrapped with real data. It opens June 30.
- **December 1:** test yearly Wrapped with real data. Feature freeze December 15. It opens December 31.

## Before inviting other users
Privacy policy, account deletion, abuse protection, and a test with five people.
