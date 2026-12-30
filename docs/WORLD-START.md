# The empty start

Built on the branch `valley` with the local test database only. Nothing here is live. All entries in the pictures are made up.

## The days
| | Phone | Laptop |
|---|---|---|
| Before the first entry | ![](world-start/phone-0-before.jpg) | ![](world-start/laptop-0-before.jpg) |
| Day 1 | ![](world-start/phone-1.jpg) | ![](world-start/laptop-1.jpg) |
| Day 7 | ![](world-start/phone-7.jpg) | ![](world-start/laptop-7.jpg) |
| Day 31 | ![](world-start/phone-31.jpg) | ![](world-start/laptop-31.jpg) |
| Day 180 | ![](world-start/phone-180.jpg) | ![](world-start/laptop-180.jpg) |
| Day 365 | ![](world-start/phone-365.jpg) | ![](world-start/laptop-365.jpg) |
| End of year 2 | ![](world-start/phone-year-2.jpg) | ![](world-start/laptop-year-2.jpg) |

Fog from social media is kept light in these pictures, so the land can be judged.

Tapping a tree, and tapping January's mountain:

![](world-start/phone-tree.jpg) ![](world-start/phone-mountain.jpg)

## How it grows
- **A day with an entry** grows its own tree, with grass and flowers around it. Any category counts, also ones with no place, such as Social media.
- **A month with an entry** raises its own mountain. Every logged day lifts it. A month with all its days logged stands at full height.
- **A missed day** adds nothing and takes nothing away.
- **Places are fixed.** All 366 trees, February 29 included, and all 12 mountains have their spot now. January 1 to 7 were chosen by hand, so the first week is visible from the shore.
- **The light** is first light until the first entry. Since December 31 the user's clock decides after that, see `WORLD-LIGHT.md`. In these pictures it still changes slowly to dusk.
- **The exercise steps** start on a low bare slope.

## The second year
- Each day's new tree stands beside last year's tree for the same date, 1 to 5 metres away. Tapping either opens its own day.
- Each month raises a mountain in a second, higher range behind the first.
- Buildings keep their entries and go on filling.
- Not solved yet: trees have room for four years, but there is no third range of mountains. In year 3 the months would raise the first range again. There is time to decide this.

## A choice to check
You asked for no buildings on day one. The full stone library appearing after a single entry looked wrong next to one young tree. So the library, reading room, workshop, house and cinema begin as low walls and rise with their first entries. The library is finished after 30.

## Opening the valley
On this laptop. "Now" was measured in the built app with 260 days of made-up entries, "before" in the preview with a full year:

| | Before | Now |
|---|---|---|
| Longest freeze | 2 to 4 s in total, up to 1.4 s at once | 0.23 s |
| First picture | not measured the same way | about 2.4 s |

The sums now run in the background, shapes are made in small steps, and the ground is prepared once. The full year draws as fast as the version you approved. The longest freeze comes when the valley lowers its own quality, about two seconds after opening.

If the browser takes the graphics away while the World is open, the list is now offered. Before, the screen would have stayed dead.

## The database change (still not applied to the live project)
One word changed in `20261231000000_world.sql`: the World now also receives entries whose category has no place, so their days grow trees. No new table or column, and no existing data is touched.
