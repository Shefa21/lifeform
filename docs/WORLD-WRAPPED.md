# Goals and Wrapped in the valley

Built on the branch `valley` with the local test database only. Nothing here is live. All entries in the pictures are made up.

## Goals
![](world-wrapped/goal.webp)

- **Goals** in the World lists them. Choosing one dims the valley and lights every piece that belongs to it: books, stones, lanterns, trees. The name and total stand below, with "Open goal" and "Lights off".
- On a phone the view turns to where most of the lit pieces are.
- The page of a goal has a link, "See it in your valley". The list version has the same goals with the same totals.
- Totals come from the same tested query as the Goals page. An entry without minutes lights up too, but adds no time.

## Wrapped
![](world-wrapped/books.webp)

- With the World on, Wrapped travels through the valley **as it stood at the end of that time**. Pieces from later are not there yet.
- A fact about one category goes to its place. The pieces logged in that time fly up, form the number, and fly back when you go on. When there are more strokes than pieces, some pieces appear twice. The sentence below is what counts and what is read aloud.
- A goal lights up its pieces, the longest activity is looked at close by, and the best month is its mountain.
- Social media is said directly: "Social media took 22 hours, 6 hours more than in January".
- It begins in the evening and ends with first light.
- **Without the valley** Wrapped is as before: World off, reduced motion, a device that cannot draw it, or a slow connection (25 seconds). Going on early never waits: the coloured page shows until the valley is there.

## One change for next month
![](world-wrapped/end.webp)

- A month's Wrapped ends with "One change for February, if you like": more or less of one category. It can be changed or removed until that month is over. Choosing nothing is fine.
- The next Wrapped opens with what really happened: "You chose less Social media. You logged 13 hours, 3 hours less than in January". No praise and no blame.
- What happened is never stored. It is counted from the log each time.

## The database change (not applied to the live app)
File: `supabase/migrations/20261231100000_month_changes.sql`. It only adds.
- One new table, `month_changes`: the month, the category, and "more" or "less". One for each month. Only its owner can read or change it, with a test. Deleting the category deletes it.
- The export also contains these choices.

It comes after `20261231000000_world.sql`, which is not applied either. Both wait for the user's yes and an export first.

## Two things fixed on the way
- **The bridge:** while it was being built, one stone in each middle pier was missing, so the ones above hung in the air. Every course now fills its pier, and a test keeps it so. The bridge is finished with 168 entries instead of 151.
- **White specks** in front of the mountains at first light, on the lowest quality.

## Speed
On this laptop at 1280 by 800, medium quality, a full year, in a hidden window: 52 to 56 ms for a picture, with or without a goal lit. The longest pause while pieces form a number was 0.2 seconds. This compares old with new and does not say how many pictures a second you will see.

## Not tested
A real phone.

The code is `src/world/lit.ts`, `journey.ts`, `Letters.tsx`, `Through.tsx` and `src/components/story-valley.tsx`, with tests in `tests/unit/lit.test.ts`, `journey.test.ts`, `story.test.ts`, `bridge.test.ts` and `tests/db/month-change.test.ts`.
