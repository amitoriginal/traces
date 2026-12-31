# Traces

*Where the days go.* A web app for one person's iPhone. Apple's Shortcuts app saves files to a `Traces` folder in
iCloud Drive. The person opens this page, taps **Load Traces folder** in the Data tab and picks that folder. The page
turns the files into a day replay, a diary, a map and trends. There is no server and no account.

## Where the context is

| Before you | Read |
|---|---|
| plan new work | [docs/status.md](docs/status.md): what works, what was never tried on the iPhone, what comes next |
| suggest another approach, library or service | [docs/decisions.md](docs/decisions.md): the reasons, and what was turned down |
| rely on something iOS does | [docs/iphone.md](docs/iphone.md): facts with sources, and which ones were tested |
| change a file format or a shortcut | [docs/files.md](docs/files.md): what the shortcuts write and the app reads |
| make or fix a shortcut | [docs/shortcuts.md](docs/shortcuts.md): how to make one with Siri, and what to check. The descriptions are in `src/siri` |

Details about one part of the code are in `.claude/rules/` and load when its files are opened.

**After every change, go through every Markdown file** (`README.md`, this file, `docs/` and `.claude/rules/`) and
correct whatever the change made untrue, in the same commit. That includes what the app does, how its owner uses it,
what was tried on an iPhone and what comes next, not only details of the code.

## How the code fits together

A file from the folder is read in `src/data/parse.ts`, combined with the others and stored in `src/data/db.ts`. From all of it
`src/model.ts` works out, once for the whole app, what the screens show, by the rules in `src/stats/`. The screens only draw it.

| Folder in `src` | Holds |
|---|---|
| `data/` | Reading files, storing, backups, settings, the list of cities, and the made-up person |
| `stats/` | Every rule that makes days, places, trips, stars and comparisons out of saves. No screen and no storage |
| `screens/` | One file for each tab and each page that is opened from one |
| `ui/` | What screens share: buttons, forms, the way back, loading files, updates |
| `map/`, `charts/` | Everything that deals with MapLibre and ECharts |
| `siri/` | What Siri makes each shortcut from, as plain text that the app copies |

The code has more words for places than the screen. A *point* is one line of a file with a position, and a *save* is a point in the
order of time. A *stop* is the saves in a row at one place, a *spot* a single place, and an *area* a city with its
surroundings. A *stretch* is the time between two saves, and a *part* the same, told as home, the other city or on the way.

## Commands

| Command | Use |
|---|---|
| `npm run dev` | Work on the app. The security rule and offline use don't exist here |
| `npm run phone` | Build it and serve it to an iPhone on the same Wi-Fi |
| `npm run lint`, `npm test`, `npm run build` | Run all three before a commit. `build` also checks types, and a warning counts as an error |
| `npm run test:browser` | Taps through the built app in the engines of Safari and Chrome, so `build` comes first. The first time, `npx playwright install webkit` gets the one of Safari |
| `node scripts/city-names.mjs <file>` | Renew the list of cities from GeoNames. The script says where the file comes from |
| `scripts/photos-from-iphone.cs` | Read when and where old photos were taken, from an iPhone on a cable. How to build and start it is in [docs/shortcuts.md](docs/shortcuts.md) |

A push to `main` publishes the app to https://amitoriginal.github.io/traces/ (`.github/workflows/publish.yml`), but only when
all of these pass there. So push only when the owner asks for it. It runs on the version of Node in `.node-version`.

## Rules

- **Data stays on the device.** The only outside address is `https://tiles.openfreemap.org`, and only while the
  street map is switched on. It is on unless the person turns it off, as the owner chose. Ask the owner before adding any other address. That includes
  analytics, web fonts and looking up place names, for which the app has a list of cities of its own. Such a change also touches `POLICY` in `vite.config.ts` and its
  check in `tests/privacy.test.ts`, `STREETS_NOTE` in `src/map/MapFrame.tsx` and the privacy promises in
  `src/ui/Privacy.tsx`, which the welcome and the page About Traces show. Every promise there must stay true. As the owner chose
  on 22 December 2026, the promises leave out the street map, which its card in the settings explains, and the app
  neither names GitHub nor links to its code.
- **Nothing personal in this repository.** It is public. Tests, sample data, screenshots and docs use made-up
  people and places. Never commit real files from a Traces folder. Each commit names the time zone of the computer, so commit
  in UTC (`TZ=UTC git commit`).
- **Libraries are at least a week old.** npm refuses newer releases (`.npmrc`), because a hacked one is usually found within
  days, and one in this app could read everything it knows. Steps of the publishing run are pinned to exact commits. Look up
  both with every update.
- **The recap cards are for others and hold less than the app** (`src/stats/cards.ts`): never home, work or a town next to them, single places,
  notes, moods, screen time or how far from home a trip went.
- **Never guess.** A missing day is missing, not zero. Between two saves there is a straight line and no invented
  route. A value based on few days says so. A pattern is never called a cause.
- **Plain words on screen.** Simple and professional: short sentences, no jargon and no jokes, except on the recap cards. A *save* is one entry from a shortcut, a *place* is a
  single spot, and an *area* is about the size of a city. *Names and notes* are everything the person enters in the
  app: names and kinds of places, places added to a day by hand, notes, moods, trip names, chosen days of trips and the home city.
- **One row of tabs per screen.** Tabs choose what to look at. A setting such as the period is a menu at the top right.
- **Loading lives in the Data tab only.** The other screens have no Load button.
- **The Data tab stays short.** It holds what is needed every week. Everything else belongs on one of the five pages behind
  its rows (`DATA_PAGES` in `src/ui/parts.tsx`), and each of them has one subject. The owner asked for that on 24 December
  2026, by the latest guidelines.
- **The list of shortcuts is always up to date.** The page Shortcuts says under *When each shortcut runs* which one to run
  when (`RUNS` in `src/ui/shortcuts.ts`). The owner asked on 24 December 2026 to keep it that way whenever a shortcut is
  added or changed. The guide in `src/screens/Shortcuts.tsx` and the table in [docs/shortcuts.md](docs/shortcuts.md) change
  with it. A test compares the names and times of all three.
- **Glass as in Apple's own apps.** Buttons, menus, bars and panels are glass: a frosted pane, a hairline and a soft shadow.
  No lines inside it, no colored rims, and nothing that swings past its place. All of that was tried and looked like
  plastic. Cards are frosted too, as the owner chose on 30 December 2026 (`--card-fill`). They have no blur, because only the soft
  color of the page lies behind them. The chosen item in a row stays solid, or its word shows twice. Only the one main button of a
  screen is blue (`.button.main`). The look comes from the `--glass-*` and `--card-*` values in `src/styles.css`, so change it there
  and not on single buttons or cards.
- **Words on buttons, a symbol only where everyone knows it.** A pencil beside a name is Rename, as in Apple's list (`NameButton`), and a plus
  is Add (both from `SymbolButton`). The owner chose the pencil on 29 and the plus on 30 December 2026. A button without words needs
  an `aria-label`.
- **The title of a card opens what is behind it** (`TitleRow`), with how many there are beside the arrow. No wide button below a card for that.
- **Maps run behind the controls.** Day, Map, the page of a trip, and naming places show their map over the
  full width (`src/ui/Stage.tsx`), because glass only looks like glass with something behind it.
- **Easy to touch and read.** Touch areas are 44 px, and never under 28. Text has 4.5:1 contrast, and bars, dots and
  circles have 3:1. Nothing is cut off with text at double size (`font-size: 34px` on `html`).
- **Light and dark.** Check both at 402 × 874, the size of an iPhone 17. Colors are defined once, in
  `src/styles.css`. Charts and maps get them through `src/charts/theme.ts`. A look chosen in the settings answers for the phone
  (`src/ui/look.ts`), so ask `isDark` there, and never `matchMedia` for the color scheme. In `styles.css`, each
  `@media (prefers-color-scheme: dark)` stands alone, not inside another rule and with nothing added, or a choice misses it.
  The map can stay light in a dark app (`data-look`), so check it on both.

## Style

- No semicolons, single quotes, two spaces.
- Comments explain why, in plain English.
- A few more lines are better than another dependency.
- Every rule about data or statistics has a test, and so does every bug that was fixed there. That includes the plain numbers on
  a screen: most of the wrong ones once went unnoticed, because only rare cases had tests.
- What the app and its tests need more than once is written once: words for numbers in `src/ui/format.ts`, days in
  `src/data/dates.ts`, a value outside of React in `src/ui/store.ts`, and the made-up people of the tests in `tests/madeUp.ts`.

## Checking a change

- `npm test` covers reading, combining, storing and statistics, the examples in `docs/files.md`, the links between
  the Markdown files and the security rule. It opens no browser.
- `npm run test:browser` covers what a person does: opening, also without a connection, loading, the way back, names and
  notes, updates, that nothing is sent anywhere else, and on every screen contrast, sizes and what fits, light and dark and with
  double text (`e2e/`). A new screen belongs into `e2e/looks.spec.ts`. Look at screens yourself as well.
- Before publishing, run all browser checks in Edge (`npx playwright test --project=chrome`). In Safari's engine, run only those for
  what changed (`--project=safari -g "…"`). All of them take ten minutes on Windows, and GitHub runs them again before it publishes
  anything. The owner chose that on 30 December 2026.
- Offline use, updates and the security rule exist only in the built app. Test them on the computer itself, with
  `npm run preview` or any server that serves `dist`. On an iPhone, only the published app has the first two.
- Check maps in a normal or headless browser such as Edge or Chrome. The Browser pane in the Claude app draws no
  map while it is hidden, and it can't store files for offline use.
- To test touch on charts, let the test browser use an iPhone's user agent. In Edge, ECharts ignores a moving finger.
- After a rewriting that should change nothing, compare what comes out before and after: the model of the made-up person and of
  `test-data`, line by line. The tests alone miss a part of it.
- `test-data/Traces` holds made-up files to load.
- Safari's engine on Windows takes 15.6 ms for every request to the database, a tick of Windows' clock, so a folder with
  a year of days loads for half a minute there. An iPhone has no such tick. Use a small folder, or measure in Edge.
- A first visit opens with a welcome screen over everything, while the sample data is shown. Close it, or set
  `welcomed` to `yes` in `localStorage` before the page loads, to test anything else.

## Traps

- A day is text such as `2026-12-16`, in the phone's local time. Calculate with `src/data/dates.ts` and not with
  `new Date(day)`, or clock changes add and drop days.
- City names can be long. Try one with 18 letters, also at double text size.
- `formatClock`, `formatDuration` and `formatSpan` use a space that never breaks, so `11:30 PM` stays on one line. Tests
  read such words through `plain` in `tests/madeUp.ts`.
- The newest day is usually unfinished. Averages end at `lastDay`, and places run on to `lastPlaceDay`.
- After publishing, an open app keeps running the old version, even after a reload. The new one is downloaded next to it
  and starts with a tap on **Update**, or once the app was closed completely (`src/ui/update.ts`, `src/sw.js`). To test that, serve one
  build and then another from the same address. The version in the last row of the Data tab, or on About Traces while an update waits, is the time the running copy was built, in the
  phone's own time, such as `2026.12.22.1012`.
- Each build carries its own time, so a local build never has the same file names as the published one. To check
  what is live, compare the version in the last row of the Data tab, not the file names.
- A page opened over plain Wi-Fi (`http://192.168…`) has no offline use, because that needs HTTPS.
- Loading skips files that haven't changed. When reading or storing a file gives something different, raise `READER`
  in `src/data/parse.ts`, or phones keep what the old reader made of their unchanged files.
- The app runs Save steps, Save steps year, Save screen time, Save photo places and Show photos by their names, and opens
  Save places (`src/ui/shortcuts.ts`). The setup guide and the descriptions in `src/siri` must use exactly
  those names, or the buttons find nothing.
- An area without a name of its own is called "Near Graz". In a sentence use `inSentence` from `src/stats/areas.ts`, and in
  a list `areaList`, or the app says "in Near Graz". Only the city itself goes into the search (`city`), because "30 km
  from Graz" would be found by its number.
- `scrollTo` returns a promise in newer browsers. An effect that hands it back, as in `useEffect(() => scrollTo(0, 0))`,
  breaks the page when it is left. Write it in braces.
- The app was called My Dashboard until 21 December 2026. Backups from then carry that name as their marker, so
  `parseBackup` keeps accepting it.
- A page that is opened from another one goes through `open` in `src/App.tsx`, and a tab through `go`. Whatever sets the
  state directly leaves the way back out of step, and a swipe then leads to the wrong place.
- The icon is drawn in `public/icon.svg`. The PNGs next to it are exported from it at 180, 192 and 512 px, and the
  maskable one has the drawing at 78%, so Android can cut a circle out of it. Change them together.
