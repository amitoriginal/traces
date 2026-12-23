---
paths:
  - "src/map/**"
  - "src/stats/mapData.ts"
  - "src/data/settings.ts"
  - "vite.config.ts"
---

# Maps

There are two base maps. Country outlines from Natural Earth (`world-atlas`) ship with the app, and only the README
credits them. The street map comes from OpenFreeMap (Liberty style)
and is loaded only while its switch is on. It is on unless the person turns it off.

## Keep these, they each fixed a real problem

- **Tiles go through the page** (`VIA_PAGE` in `useBaseMap.ts`). The security rule is a meta tag, and that doesn't
  cover the map library's background worker. Without this detour the worker can contact any server.
- **The style is fetched with `cache: 'no-cache'`.** It may be remembered for a day. A remembered copy hides that
  the phone is offline, and the map stays empty without a word.
- **Drawing starts at `style.load`, not at `load`.** `load` waits for every tile, so a slow connection would hide
  the person's own places.
- **The camera moves over to a new map.** Turning streets on or off and switching to dark mode create a new map
  object. The map is fitted again only when its days or areas change.
- **A tilt set by hand stays** until the map moves by itself (`tiltedByHand`).
- **Markers have their own stacking context** (`isolation` in `styles.css`). Without it, circles cover the buttons.
- **`.map-canvas` is sized with width and height,** because the library's own styles reset its position.
- **`bend.ts` is the last layer,** because it bends everything that was drawn before it. `draw` puts new layers below it.
  It looks up names once and shares one picture, because asking the graphics chip on every frame is slow.
- **The map is fitted between the controls.** `covered` measures what floats on it, so no place hides below the glass.
- **A trip uses the day's map** (`DayMap.tsx`), with its days run on in one line of time and finer lines (`fine`), because
  it has many more of them.
- **Stops that would cover each other show as one** (`together.ts`) on the day's map. On a day with a journey the map
  shows both cities, and one city's stops lay on top of each other. The first stop stays, or the place last tapped in the
  day's list, and says how many more there are (`+2`). The room that `+2` takes counts too. A tap zooms in, as close as
  the map goes. Its spoken name starts with what it shows, so Voice Control finds it, and spaces between its parts
  make screen readers say "1 Home +2" rather than "1Home+2". The map library places markers absolutely, so a marker
  must never get `position: relative`.
- **Names look for a free side** (`names.ts`): below their circle, above, right or left, wherever the least of them is covered.
  The largest place comes first, and two names never cover each other. Cities near each other made both unreadable.

## Also

- The credits must be readable without a tap, so they can't start folded
  ([OpenStreetMap's rules](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), which OpenFreeMap's terms
  rest on). They fold one second after they appear, or at the first touch, click or scroll on the map, and their own
  button opens them again. The rules name five seconds. One second is the owner's choice, made knowingly.
- The credits say only `© OpenMapTiles © OpenStreetMap`, the two parts the data requires. `CREDITS` in
  `useBaseMap.ts` is written into the style, which wins over the longer text the tiles bring along.
- Liberty has no dark version, so text placed directly on it needs fixed dark colors (`.map.streets`).
- Outlines fade out close up. They are rough enough to put a coastal city in the sea.
- The street map writes city names itself. Names the person chose are shown there too, unless
  a larger place with a name is in the way.

- Switched off, the Day and Map maps show a **Show streets** button. It shows `STREETS_NOTE` first, with Turn on and
  Not now (`MapFrame.tsx`).

## Check after a change

Use the built app in Edge or Chrome. Switched off, it must contact no other address. Switched on, only
`tiles.openfreemap.org`. Then try it offline, in dark mode, and with streets turned on while zoomed in.
