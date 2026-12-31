---
paths:
  - "src/map/**"
  - "src/screens/AddPlace.tsx"
  - "src/ui/OpenStop.tsx"
  - "src/stats/mapData.ts"
  - "src/screens/MapScreen.tsx"
  - "src/screens/Recap.tsx"
  - "src/screens/CardsPage.tsx"
  - "src/stats/cards.ts"
  - "src/ui/cardArt.ts"
  - "src/ui/drawCard.ts"
  - "src/ui/MoodDays.tsx"
  - "src/stats/year.ts"
  - "src/data/settings.ts"
  - "vite.config.ts"
---

# Maps

There are two base maps. Country outlines from Natural Earth (`world-atlas`) ship with the app, and only the README
credits them. The street map comes from OpenFreeMap (Liberty style)
and is loaded only while its switch is on. It is on unless the person turns it off.

## Keep these, they each fixed a real problem

- **Everything the map asks for goes through the page** (`VIA_PAGE` in `useBaseMap.ts`), not only tiles. The security rule is
  a meta tag, and that doesn't cover the map library's background worker. Without this detour the worker can contact any
  server that an altered map names.
- **The style is fetched with `cache: 'no-cache'`.** It may be remembered for a day. A remembered copy hides that
  the phone is offline, and the map stays empty without a word.
- **Drawing starts at `style.load`, not at `load`.** `load` waits for every tile, so a slow connection would hide
  the person's own places.
- **Outlines show after 1.5 seconds** (`PATIENCE`) when the street map hasn't answered yet, and streets that come later take their
  place. A connection that answered nothing left the map empty for eight seconds. A street map that comes without its streets
  counts as missing too: at once when they can't be fetched, and otherwise after 30 seconds (`TILES_TIMEOUT`). Many pieces are on their
  way at once, so on a weak connection none of them is early.
- **An iPhone takes the graphics away from an app in the background,** and gives them back later. The map library then throws its
  layers away and brings the style again. So `webglcontextlost` hides the map from everything that draws on it (`view`), and
  `draw` adds nothing while the layer of the glass is missing. Without that, the map stayed empty after coming back, or
  threw an error in the middle of a replay. When the graphics don't come back within three seconds, a new map asks for its own.
- **Waiting counts only while someone looks** (`afterWatching`). In the background a phone gets no answers and no graphics, so a
  timer that ran on there gave up right after someone came back.
- **Nothing is drawn anew while nobody looks** (`isDark` in `src/ui/look.ts`). An iPhone switches an app in the background to dark and back for the
  picture in its app switcher, and each time the map was built again.
- **The camera moves over to a new map.** Turning streets on or off and switching to dark mode create a new map
  object. The map is fitted again only when its days or areas change, or when something stands below the map from now on
  (`hasPanel` in `DataMap`), because the same places then have less room.
- **Someone who comes back to the Map gets the very same view** (`left`), with its zoom and tilt. It is kept with the page and never
  written down, because it is a position.
- **A tilted map stops before the zoom it was asked for,** because `fit` steps back by up to 0.45 so that everything fits. So whoever asks
  whether the map is as close as it goes needs that much room (`isClosest` in `DayMap`). A map without tilt never shows such a mistake.
- **A tilt set by hand stays** until the map moves by itself (`tiltedByHand`).
- **Markers have their own stacking context** (`isolation` in `styles.css`). Without it, circles cover the buttons.
- **`.map-canvas` is sized with width and height,** because the library's own styles reset its position.
- **`bend.ts` is the last layer,** because it bends everything that was drawn before it. `draw` puts new layers below it.
  It looks up names once and shares one picture, because asking the graphics chip on every frame is slow.
- **The map is fitted between the controls.** `covered` measures what floats on it, so no place hides below the glass. `fit`
  and `reveal` tell the library its new size first (`resize`), because a taller panel makes the map taller too. With large text and no
  connection, a stop hid below the notice in half of the tries, and a circle on the Map slid under it when its form opened.
- **Whatever makes the map taller by itself calls `resize`,** as `useBaseMap` does for the notice without a connection. The library
  notices by itself, but late, and a map that isn't fitted then jumped on the way back. It depends on the font too, so it showed only
  on GitHub's computer. To try it, use text of 22 px and a `ResizeObserver` that answers late (`e2e/ways.spec.ts`).
- **A map ends just above the tabs** (`--tabs-top` in `styles.css`, which goes by where the tabs are). The edge of the first card shows below
  it, so everyone sees that the page goes on. Whatever moves the tabs changes `--tabs-bottom`, and the maps follow.
- **A place that was closed comes into sight again when it is opened again** (`revealed` in `DataMap`). The map can have been moved
  meanwhile, and what opens covers more of it.
- **A tap beside every circle closes the open place** (`onLeave`), once it is clear that it wasn't the first of a double tap, which
  zooms in.
- **A tap on a circle or a number calls `ignoreSecondTap`,** or a double tap would open the place and close it again. A key doesn't
  (`event.detail`): it has no position, and the next one can be on another number.
- **Nothing that has to be read stands where the map fades out** (`--fade-out` in `styles.css`). The map's own signs stay above it, and
  `covered` counts it like a box.
- **A map on its way isn't stopped** (`reveal`). When naming places, the next one stood far outside the screen, because moving it into
  sight ended the way there.
- **The whole world fits** (`transformConstrain`). By itself, the library zooms in until the world is as high as the map, and then a
  trip to the other side is out of sight.
- **Maps come in parts of their own** (`src/ui/Maps.tsx`), and one that fails takes only its place on the page with it.
- **A trip uses the day's map** (`DayMap.tsx`), with its days run on in one line of time and finer lines (`fine`), because
  it has many more of them.
- **Stops that would cover each other show as one** (`together.ts`) on the day's map. On a day with a journey the map
  shows both cities, and one city's stops lay on top of each other. The first stop stays, or the place last tapped, on the
  map or in the day's list, and says how many more there are (`+2`). The room that `+2` takes counts too. A tap zooms in, as close as
  the map goes. Its spoken name starts with what it shows, so Voice Control finds it, and spaces between its parts
  make screen readers say "1 Home +2" rather than "1Home+2". The map library places markers absolutely, so a marker
  must never get `position: relative`.
- **A number opens its place below the map,** on a day and on a trip (`src/ui/OpenStop.tsx`). A finger needs 44 px, so touch
  areas are larger than the numbers and can cover a neighbor. What is nearest to the finger wins and not what lies on top
  (`under`, here and for the circles in `DataMap.tsx`). Photos count there too: they are drawn and have no element, so `dots.ts` finds the one below
  the finger, and a tap on the map itself asks it as well (`pressMap`). Its row **See all days here** opens the same list as the Map (`onPlace`), and is missing for a
  place with a single day.
- **The map makes room when the panel below it grows** for a place. It shows the whole day again as long as
  nobody moved the map (`moved`). After that it only keeps the open place in sight (`reveal`), and whoever comes back from another page
  sees the same part again (`useKept` in `DayMap`).
- **An open place is kept together with its day,** and found again by its place, or by its time once a new name joined it with
  one nearby (`sameStop` in `src/stats/day.ts`). Opened from a photo, it is found by where
  and when that was taken (`samePhotos`), because one position can belong to two places.
- **The place that is open on the Map,** and the one whose days the Diary lists, are kept by their id alone. `placeNow` in
  `src/stats/diary.ts` leads from there to the place that a common name joined them with.
- **A new name goes to all `pieces` of a place** (`nameSpot` in `db.ts`), or it falls apart. Everything gets its name on
  one page (`NamePage.tsx`, opened with `onName`), which also has Separate.
- **Names look for a free side** (`names.ts`): below their circle, above, right or left, wherever the least of them is covered.
  The largest place comes first, and two names never cover each other. Cities near each other made both unreadable. On the day's
  map a name at the right edge stands to the left of its stop (`toLeft` in `together.ts`), or the screen cut it off.
- **Of many places the Map shows the 40 with the most,** without a word about it (`inSight` in `mapData.ts`). Zooming in shows the others, also
  where whole areas stay. Names the person gave show on any of them.

- **The pin for a new place stands still, and the map moves under it** (`src/map/pin.ts`). It points at the middle of what is free of the
  map, not of the map itself. When that middle moves, because the panel gets another line, the map follows it, or the pin would point
  somewhere else without anyone touching it.
- **Nothing is read from a map without a size** (`hasSize` in `useBaseMap.ts`). While a page closes, its map shrinks to nothing and still says that it
  moved. A position was "not a number" then, and the page failed on the way back. It showed only with real streets.

## A year or a month

Why it looks this way is in [docs/decisions.md](../../docs/decisions.md), under *A year or a month on the Map*.

- **Years and months are one thing** (`Calendar` in `src/stats/daily.ts`, such as `2025` or `2025-03`). `isCalendar` tells them
  from the periods that end today. Whatever is new for a year has to work for a month too.
- **Ask `period` for the first and last day,** and never add up days by hand. The last full day belongs to the old year on the
  first of January. Use `lastPlaceIn` for the end of a period of places.
- **`map.opened` is the period of a map that lies on another page,** and `mapRange` the one of the tab. A menu on an opened map
  must not change the tab's own.
- **The number on a card is what its page has.** The full list of places goes by the part of the map that was in sight (`seen`),
  as the card does.
- **What a number means stands below it,** also below three rows. "11,905 steps a day" said nothing about being a middle value.
- **The page of a card can show more than its rows.** Mood has a calendar for a month and small squares for a year (`MoodDays.tsx`). The squares
  are too small for a finger, so the list below them leads to the days.
- **Which three are shown is a rule** (`shorten` in `stats/year.ts`), so it has a test.
- **Three rows and no link** when that is all there is (`Few` in `Recap.tsx`). A new list goes into `MAP_LISTS`, with the title of its page.
- **The recap cards are seen by others.** What stands on them comes only from `cardsOf` and `tripCards` in `src/stats/cards.ts`, and
  `src/ui/drawCard.ts` draws nothing else. Whatever is added there needs a line in the tests that look for private things, and in the sentence below the cards.
  A distance from home is private too, because three of them give away where it is.
- **A name on a card goes through `canName`.** An area without a name of its own is called by the next city, and that can be the one at home.
  `abroad` leaves out cities with a place marked as Home or Work, for a period and for a trip, so nothing on a card may ask `everydayOn` by itself.
- **A trip on a card has the name that someone gave it,** on every card that is about it. Only one without a name is told by its cities.
- **Two numbers next to each other on a card are about the same days.** Steps, distance and photos are each missing for other months, and
  "no photos" needs a year of which some are known. Only the photos of the days away can't be checked: a day without any looks like one
  whose file is missing. On a card of all time, `spanOf` says for which years its number is known.
- **All time is only told for its cards** (`told` in `MapScreen.tsx`). The Map starts with all time and shows none of its numbers, so it must not wait for them.
- **A joke on a card must be true for every year and month it can appear in, and for all time,** and fit into two lines. `tests/cards.test.ts` looks for text that
  leaves its card or lies on another. The first days of a year, a trip that isn't over and a year with nothing but photos are where a joke goes wrong.
  Changed art has to be looked at, also for years with other digits and months of four to six weeks.
- **A card is worked out once** (`sceneOf`) and then only drawn (`drawScene`), up to 120 times a second while its squares fall. Measuring text or
  looking for land belongs into the first.
- **Other cards get a new page** (the `key` in `CardsPage.tsx`), because files can be loaded while it is open. Resetting the state while
  drawing was not enough: React first finishes the drawing with the old state and the new cards, and that crashed.
- The security rule allows pictures only as `data:`, not as `blob:`.

## Also

- The credits must be readable without a tap, so they can't start folded
  ([OpenStreetMap's rules](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), which OpenFreeMap's terms
  rest on). They fold one second after they appear, or at the first touch, click or scroll on the map, and their own
  button opens them again. The rules name five seconds. One second is the owner's choice, made knowingly.
- The credits say only `© OpenMapTiles © OpenStreetMap`, the two parts the data requires. `CREDITS` in
  `useBaseMap.ts` is written into the style, which wins over the longer text the tiles bring along.
- **Liberty has no dark version, so `night.ts` turns its colors in dark mode.** It goes by the kind of a layer (`TURNS`) and by its color by
  day: green is a park, blue is water, and everything else blue-gray. It names no layer, so it goes on working when OpenFreeMap changes
  the style. Look at the real map after a change there, from the whole world down to single houses. `tests/night.test.ts` measures contrast.
- **The map can stay light in a dark app** (`lightMap` in the settings). Then `useTheme` hands it the light colors, and `data-look="light"` on
  `.map-canvas` gives them to everything inside. What belongs to the map stands in there, and the controls outside. The map waits until the
  setting is known, or a dark one would flash first.
- What is drawn on the map uses the app's own colors (`--ink`, `--surface`), as on the outlines. Fixed dark or light ones fit only one look.
- Outlines fade out close up. They are rough enough to put a coastal city in the sea.
- The street map writes city names itself. Names the person chose are shown there too, unless
  a larger place with a name is in the way.

- Switched off, the Day and Map maps show a **Show streets** button. It shows `STREETS_NOTE` first, with Turn on and
  Not now (`MapFrame.tsx`).

## Check after a change

Use the built app in Edge or Chrome. Switched off, it must contact no other address. Switched on, only
`tiles.openfreemap.org`. Then try it offline, in dark mode, and with streets turned on while zoomed in.

For a year or a month, try one that has just begun, one with few days, and one without steps. Open it from the Diary and from the menu.
