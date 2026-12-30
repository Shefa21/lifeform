# LIFEFORM: design

STATUS: APPROVED (December 30, 2026), for every page: the Today style, with Anek as the only type. Live since December 31, 2026, without the World. The World's own screens are in the code but turned off (`WORLD_READY`) until it is ready.

## Main idea
Today is a view of your valley right now, with what you did written across it. The picture and your own sentences are the design. Everything else is small and quiet. The other pages are the same place: less sky, more water, and the words you gave your goals and categories.

## Simplicity rules
- Each screen has one purpose and one main action.
- Tabs: **Today, Goals, Wrapped**. **World** appears as a fourth tab only when turned on.
- Settings is the last word in the row of tabs, on every page.
- Hide anything unfinished or empty.
- No statistics on Today, apart from that day's entries.
- No cards, boxes, borders or pill shapes, on any page. Only the few buttons in the World have a dark backing, because the view behind them moves. A field to write in is one line. A choice is a word, and the chosen one is lit and underlined. A button is a word.
- No red badges, streaks or "you missed a day" messages.
- Before building a screen, list everything on it and say what could be removed.

## Every page
- The valley above, dark water below, and the ways out at the foot. On a laptop the ways out stand on the left
- What people wrote or named is heavy and large. What the app says is light and small, also the title of a tab
- A page's one action stands where Today has its writing line
- Forms show only the water, so that nothing competes with what is being written
- All of it is in `src/app/globals.css` and `src/components/water.tsx`

## Screens

**Today** (opens first)
- The valley fills the screen in the light of the user's own clock: morning from 5, day from 9, evening from 17, night from 20. It is a still picture, never live 3D
- After a visit to the World it is the user's own valley, kept on that phone only and removed at sign-out. Before that, it is the stage of growth that fits the number of entries
- Words begin where the picture turns into calm, dark water. The water goes on in the same colour for as long as the day is
- The date is small, with arrows to other days. Tapping it opens a calendar
- The sentences are the largest thing on the page. Fewer and shorter ones are larger. A word is never broken
- Beside each sentence stands the object it made in the World, larger for more minutes. No minutes is the smallest. An entry without a place shows the tree of its day
- Tapping the object goes to it in the valley. Tapping the text edits the entry. With the World off, objects are shown but lead nowhere. Until its tables are live, a starting category shows the object of its own place, and any other shows the tree
- After saving, the new object comes down onto the water beside its sentence
- One line at the bottom, "What did you do?". It is the real text field, so the keyboard opens at once and the rest of the form opens around it
- Tabs are plain words over the water. On a laptop they stand on the left under the date, and the day is written on the right
- No entries: the valley, the date and the line, nothing else
- A past day: the same valley with its colours faded, as something remembered
- Not saved: the words wait in the line, with "Not saved yet" above them
- Offline: one sentence saying that what is written is kept

**Add activity** (opens from the line on Today)
- What did you do?
- Category and minutes, already suggested when possible
- Goal, already suggested when possible, with "No goal" as an equal choice
- "Add note" stays closed
- Between midnight and 4 AM: "Today or yesterday?" before saving
- Quick minute choices: 15, 30, 45, 60, 90, or type a number. Can be left empty
- Recent activities can be added again in two taps
- Target: a repeat activity in under 10 seconds, one-handed

**Sign in**
- Email, password, and "Forgot password"

**Goals**
- A short list with name and total time
- Opening one shows the starting point, target and activities
- The names are written as large as the sentences on Today

**Wrapped**
- The list is only their names, newest first, each in its own light. The longer the time, the larger the name
- Opens as a full-screen story. Tap to move, hold to pause, with a visible close button
- It begins and ends in the valley, as grown as it was when that time ended: at dusk for a month, at night for a half-year or year
- One fact per screen, in very large type, always standing where the cover's words stood
- Each month has its own colour combination from the palette
- The chart is a plain bar list with labels and times

**World**
- A realistic 3D valley filling the screen, with little text. Not a map, a dollhouse or a city-building game
- Seen from low on the shore: reeds and wet stones in front, the library in the middle, hazy peaks behind. Nothing centred
- The empty valley is a beginning, not an unfinished page: always warm first light, and one line saying the first entry plants the first tree
- From the first entry on, the valley has the light of the user's own clock, at the same hours as Today. Lamps look strong at night and weak at noon
- Real-world scale, in metres. No rows of identical trees, rooms or windows
- Realistic sky light, soft shadows, lake reflections broken by ripples, layered mist, and restrained glow from windows and lamps
- Opening never freezes the page for more than about a quarter of a second on a laptop. Heavy sums run in the background
- The valley loads only when World opens. Rooms load separately
- High, medium and low quality, chosen automatically. Aim for 30 frames a second on a mid-range phone. Reduce reflections, grass and fog first
- Drawn or scanned assets must be CC0. Each source and licence is listed in `docs/ASSETS.md`
- Reduced motion is respected
- A list view with the same information, for weak phones and screen readers

## Limits
- One picture is loaded, under 200 KB. `src/world/still.ts` makes every picture, and darkens the water until white text on it has a contrast of at least 7 to 1
- Object pictures are 4 to 7 KB each
- Phone and laptop have their own picture and their own layout
- With reduced motion, nothing moves: a new object is simply there

## Colour
| Name | Hex | Use |
|---|---|---|
| Paper | `#F7F1E5` | All words |
| Lamp | `#F4BD6E` | Time, the open tab, the waiting cursor, the chosen word, Save and links. The colour of the lanterns |
| Water, morning | `#1D2325` | Under the words |
| Water, day | `#16302F` | Under the words |
| Water, evening | `#131B25` | Under the words |
| Water, night | `#04070F` | Under the words |

Wrapped has colours of its own, taken from the same valley. A month is a combination of three.

| Name | Hex | From |
|---|---|---|
| Night | `#131B25` | The water in the evening |
| Lamp | `#F4BD6E` | The lanterns |
| Ember | `#A5362F` | The fire |
| Lake | `#1F5A5E` | The water by day |
| Dawn | `#EBC4AE` | The first light |

Every pair of text and ground is checked in the tests: words at least 4.5 to 1, bars at least 3 to 1.

## Type
One family in two voices, with Bangla drawn by the same designers: **Anek Latin and Anek Bangla**, under the SIL Open Font License.
- **Heavy**: weight 800, 75% width. Everything people wrote or named, the facts in Wrapped, and the one action
- **Light**: weight 300. Dates, times, categories, labels and help

Only these four files are loaded, 18 to 56 KB each, and Bangla only when there is some. They are in `src/fonts`. Bangla gets more room between lines than Latin. Numbers are always full height, so 30 never reads as "3o". Small text is at least 15px, and text in a form at least 16px.

Show time short and always on one line: "45m", "2h", "1h 30m". Only a sentence in Wrapped says it as people do: "You spent 3 hours 20 minutes reading".

## Motion
Almost none on daily screens. The one exception is a new object settling into place on Today, a little over a second. Wrapped can animate numbers and transitions. Respect reduced-motion settings.

## Avoid
Purple-blue gradients, glass effects, rows of identical rounded cards, icons above every heading, pill badges everywhere, untouched component-library defaults.

## Words
Short, plain and kind. An empty Today only asks "What did you do?" The founder reviews all Wrapped wording.
