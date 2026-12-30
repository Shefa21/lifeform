# Light by the clock

Built on the branch `valley` with the local test database only. Nothing here is live. All entries in the pictures are made up.

![](world-light/hours.webp)

## How it works
- The valley has the same four lights as Today, at the same hours in the user's own time zone: morning from 5, day from 9, evening from 17, night from 20.
- If the hour changes while the World is open, or while the phone was asleep, the light moves on over 8 seconds. With reduced motion it changes at once.
- **Before the first entry** it is always first light. From the first entry on, the clock decides. This replaces the slow change from first light to dusk over two months, which could not be true together with a clock.
- The light says nothing about what was logged.

## What changed besides the sky
![](world-light/close.webp)

- **Lamps, windows, candles and the cinema screen** are strong in the evening and at night. At noon, lanterns are mostly paper, windows are dark glass, and the film is washed out.
- **The library** gets daylight through its windows. Without a roof it gets the light of the sky.
- **At night, close up**, the dark is a little lighter, as when eyes get used to it. The whole valley stays as dark as before. Before this, a day's tree could hardly be seen.
- **By day** it is brighter under the trees.
- At night no sunset is left on the horizon.

## Speed
On this laptop at 1280 by 800, medium quality, a full year, in a hidden window: 56 to 58 ms for a picture, before 51 to 57. It compares old with new and does not say how many pictures a second you will see.

## Not the same yet
The pictures of the valley that come with Today were taken before this, so their lamps are still bright at noon. A visit to the World replaces them with your own valley in the new light.

The code is `src/world/light.ts`, with tests in `tests/unit/light.test.ts`.
