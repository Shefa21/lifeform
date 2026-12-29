# Town prototype

Four places drawn from made-up entries: library, bridge, friends' table and fog. No database, no login, no added packages.

- Run: `npx vite prototype/town --port 5178`
- `data.js` made-up entries, `ink.js` pen and brush, `land.js` the land, `places.js` entries to objects, `engine.js` camera, light, fog and flying books, `main.js` the page
- A place is a pure function of its entries, so the same data always builds the same town
- An entry without minutes gets a small, pale piece. Its minutes are never guessed
