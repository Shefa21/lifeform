# LIFEFORM: design

STATUS: APPROVED (December 29, 2026). The new Today page is being designed on the branch `valley`: the founder still has to choose its type. After that, Add, Goals, Wrapped and Settings get the same style. Until then they look as described in "Colour" and "Type" under "The other pages".

## Main idea
Today is a view of your valley right now, with what you did written across it. The picture and your own sentences are the design. Everything else is small and quiet.

## Simplicity rules
- Each screen has one purpose and one main action.
- Tabs: **Today, Goals, Wrapped**. **World** appears as a fourth tab only when turned on.
- On Today, Settings is the last word in the row of tabs. On the other pages it is still behind the user's initial.
- Hide anything unfinished or empty.
- No statistics on Today, apart from that day's entries.
- No cards, boxes, borders or pill shapes on Today.
- No red badges, streaks or "you missed a day" messages.
- Before building a screen, list everything on it and say what could be removed.

## Screens

**Today** (opens first)
- The valley fills the screen in the light of the user's own clock: morning from 5, day from 9, evening from 17, night from 20. It is a still picture, never live 3D
- After a visit to the World it is the user's own valley, kept on that phone only and removed at sign-out. Before that, it is the stage of growth that fits the number of entries
- Words begin where the picture turns into calm, dark water. The water goes on in the same colour for as long as the day is
- The date is small, with arrows to other days. Tapping it opens a calendar
- The sentences are the largest thing on the page. Fewer and shorter ones are larger. A word is never broken
- Beside each sentence stands the object it made in the World, larger for more minutes. No minutes is the smallest. An entry without a place shows the tree of its day
- Tapping the object goes to it in the valley. Tapping the text edits the entry. With the World off, objects are shown but lead nowhere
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

**Wrapped**
- Finished ones as covers, newest first
- Opens as a full-screen story. Tap to move, hold to pause, with a visible close button
- One fact per screen, in very large type
- Each month has its own colour combination from the palette
- The chart is a plain bar list with labels and times

**World**
- A realistic 3D valley filling the screen, with little text. Not a map, a dollhouse or a city-building game
- Seen from low on the shore: reeds and wet stones in front, the library in the middle, hazy peaks behind. Nothing centred
- The empty valley is a beginning, not an unfinished page: warm first light that slowly becomes dusk over the first two months, and one line saying the first entry plants the first tree
- Real-world scale, in metres. No rows of identical trees, rooms or windows
- Realistic sky light, soft shadows, lake reflections broken by ripples, layered mist, and restrained glow from windows and lamps
- Opening never freezes the page for more than about a quarter of a second on a laptop. Heavy sums run in the background
- The valley loads only when World opens. Rooms load separately
- High, medium and low quality, chosen automatically. Aim for 30 frames a second on a mid-range phone. Reduce reflections, grass and fog first
- Drawn or scanned assets must be CC0. Each source and licence is listed in `docs/ASSETS.md`
- Reduced motion is respected
- A list view with the same information, for weak phones and screen readers

## Today: limits
- One picture is loaded, under 200 KB. `src/world/still.ts` makes every picture, and darkens the water until white text on it has a contrast of at least 7 to 1
- Object pictures are 4 to 7 KB each
- Phone and laptop have their own picture and their own layout
- With reduced motion, nothing moves: a new object is simply there

## Today: colour
| Name | Hex | Use |
|---|---|---|
| Paper | `#F7F1E5` | All words |
| Lamp | `#F4BD6E` | Time, the open tab, the waiting cursor, Save. The colour of the lanterns |
| Water, morning | `#1D2325` | Under the words |
| Water, day | `#16302F` | Under the words |
| Water, evening | `#131B25` | Under the words |
| Water, night | `#04070F` | Under the words |

## Today: type
Not chosen yet. Three options, each with matching Bangla, all under the SIL Open Font License:
1. **Anek Latin and Anek Bangla**: sentences at weight 800 and 75% width, details at weight 300
2. **Alkatra**: one slanted, brush-cut design in both scripts, sentences at 500, details at 400
3. **Ysabeau with Noto Serif Bengali**: sentences light (300) and quiet, details at 500

The branch uses option 1 until then. Only the weights in use are loaded. The files are in `src/fonts`. Bangla gets more room between lines than Latin. Numbers are always full height, so 30 never reads as "3o". When one is chosen, delete the others.

## The other pages: colour
| Name | Hex | Use |
|---|---|---|
| Forest ink | `#1F2D27` | Text, dark Wrapped screens |
| Mist | `#F5F7F2` | Background |
| Lichen | `#D8E0CF` | Quiet surfaces |
| River | `#2B6675` | Main button and links |
| Marigold | `#DFA126` | Wrapped, new growth |
| Hibiscus | `#AE3448` | Wrapped |

On Goals, Settings and forms, use only the first four. Check text contrast on every Wrapped combination.

## The other pages: type
- **Tiro Bangla**: Wrapped text and large titles
- **Anek Latin with Anek Bangla**: everything else

Both choices are meant to cover Latin and Bangla. Confirm coverage and licences before use. Body text is at least 16px.

On Today, show time short and always on one line: "45m", "2h", "1h 30m". Elsewhere, as people say it: "45 minutes", "3 hours 20 minutes".

## Motion
Almost none on daily screens. The one exception is a new object settling into place on Today, a little over a second. Wrapped can animate numbers and transitions. Respect reduced-motion settings.

## Avoid
Purple-blue gradients, glass effects, rows of identical rounded cards, icons above every heading, pill badges everywhere, untouched component-library defaults.

## Words
Short, plain and kind. An empty Today only asks "What did you do?" The founder reviews all Wrapped wording.
