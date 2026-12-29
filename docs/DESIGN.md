# LIFEFORM: design

STATUS: APPROVED (December 29, 2026).

## Main idea
Quiet every day, expressive at Wrapped. The log is a plain notebook. Wrapped is where colour and large type appear.

## Simplicity rules
- Each screen has one purpose and one main button.
- Tabs: **Today, Goals, Wrapped**. **World** appears as a fourth tab only when turned on.
- Settings is behind the profile picture, which is the user's initial in a circle.
- Hide anything unfinished or empty.
- No statistics on Today, apart from that day's list.
- No red badges, streaks or "you missed a day" messages.
- Before building a screen, list everything on it and say what could be removed.

## Screens

**Today** (opens first)
- The date, with arrows to other days
- That day's activities as a simple list
- One **Add** button

**Add activity**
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
- One small landscape filling the screen, with little text
- A list view with the same information, for weak phones and screen readers

## Colour
| Name | Hex | Use |
|---|---|---|
| Forest ink | `#1F2D27` | Text, dark Wrapped screens |
| Mist | `#F5F7F2` | Background |
| Lichen | `#D8E0CF` | Quiet surfaces |
| River | `#2B6675` | Main button and links |
| Marigold | `#DFA126` | Wrapped, new growth |
| Hibiscus | `#AE3448` | Wrapped |

On daily screens, use only the first four. Check text contrast on every Wrapped combination.

## Type
- **Tiro Bangla**: Wrapped text and large titles
- **Anek Latin with Anek Bangla**: everything else

Both choices are meant to cover Latin and Bangla. Confirm coverage and licences before use. Body text is at least 16px.

Show time as people say it: "45 minutes", "3 hours 20 minutes".

## Motion
Almost none on daily screens. Wrapped can animate numbers and transitions. Respect reduced-motion settings.

## Avoid
Purple-blue gradients, glass effects, rows of identical rounded cards, icons above every heading, pill badges everywhere, untouched component-library defaults.

## Words
Short, plain and kind. Empty Today screen: "Nothing here yet. What did you do today?" The founder reviews all Wrapped wording.
