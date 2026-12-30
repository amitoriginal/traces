---
paths:
  - "src/screens/Diary.tsx"
  - "src/screens/Trip.tsx"
  - "src/stats/year.ts"
  - "src/ui/DayRow.tsx"
  - "src/ui/YearBars.tsx"
  - "src/stats/diary.ts"
  - "src/stats/trips.ts"
  - "src/stats/moments.ts"
  - "src/stats/special.ts"
  - "src/stats/onThisDay.ts"
  - "src/ui/OnThisDay.tsx"
  - "src/ui/Mood*.tsx"
---

# The diary

Why it works this way is in [docs/decisions.md](../../docs/decisions.md), under *A diary that writes itself*, *What made a
day different* and *On this day*.

## Keep these, they each fixed a real problem

- **An effect never returns what `scrollTo` gives.** Newer browsers answer it with a promise, and React takes whatever an
  effect returns for its cleanup. In Edge the page went blank when a trip was left. Write the call in braces.
- **The list stops listening in a layout effect.** Its cleanup then runs before the next screen scrolls to its own top.
  With a normal effect that jump was noted as the place where the list was left.
- **The place to go back to is copied first** (`goBackTo`). While the list still grows back to its old length, it already
  notes where it is.
- **Months are drawn in steps** (`MONTHS`). The watcher at the end of the list is made anew after each step, because it
  only speaks up when the end comes near, not while it stays near.
- **Nothing dated after today counts.** A camera with a wrong clock dates photos years ahead. Such a trip had no days, and
  its page took the whole app away. Trips end today (`model.ts`), and so do the days at a place (`daysAt`).
- **Trips are made in one place** (`src/stats/trips.ts`), and `model.ts` hands them on. Whoever needs a trip asks `model.trips` or
  `tripOf`. A trip has no id: what is kept about it belongs to its days (`TripDay`), so a page finds its trip by any day of it.
  Changing its days goes through `changeTrip`, which says what every day becomes, and `setTripDays`, which stores it.
- **Hours come from real moments, places on the timeline from the clock on the phone** (`moment` and `minute` in
  `moments.ts`). They differ after a flight and when the clocks change.
- **Names of months and weekdays are made once.** Asking the browser for each of thousands of days is slow.

## What made a day different

- Most checks are one call of `record` in `special.ts`: the values of all known days, how long a gap may be, and the
  words. A new kind also goes into `ORDER`, and a word that people would search it by into `SPECIAL` in `diary.ts`.
- `what` holds the words without a date and is what the search reads. "Since 8 Feb" stays out, or a search for February
  would find days that only mention it.
- A value for a day that isn't over is only allowed when more of it can't make the line untrue. Photos can, steps can't.
- Test a new check on real files too, in a temporary test, and read every line. Checks that looked right on paper said
  the same thing three times in a week.
- A star must hold against everything Traces knows, also single saves and photos on days with saves. They bring no star,
  but they go into the comparison: `lastAt` for places, and the last argument of `record` for the most of all.
- `model.diary()` is worked out once and kept. The Day tab needs it when the app opens, so it has to stay fast. With ten
  years of days the app opens in 0.7 s on a laptop. `formatDay` keeps its formatters for the same reason.

## Also

- `tests/review4.test.ts` to `tests/review6.test.ts` hold what independent reviews found here. Each test fails without its
  fix. `tests/limits.test.ts` holds the limits below which a star says nothing, and `tests/madeUp.ts` the made-up person.
- A test that passes says little until it fails with the code broken on purpose. Break the line and look.
- What a place is comes from `kind` of a spot in `findSpots`, never from the stored names: there a kind can be missing that the name says.
  Whatever saves a name or a kind takes `picked` instead, or a kind that only the name said would outlive it.
- The days at a place must be the ones the Map counts. `tests/diary.test.ts` compares the two for every place of the sample.
- Everything that leads into the diary goes through `showTrip`, `showPlace` or `onOpen` in `src/App.tsx`, so a swipe leads
  back. A tap on the open Diary tab leaves a trip or a place first, and goes to the top after that.
- The heading of a year or a month opens it on the Map (`onPeriod`). The rules for that are in [map.md](map.md).
- **Moods are drawn in one place** (`src/ui/Mood.tsx`): the face, the one in the head of the Notes card that opens the others, and the
  bar with its numbers. Diary, trips, the days at a place and the Map all use them. The colors stand in `:root` as `--mood-…`, and
  `tests/rules.test.ts` watches their contrast. No screen writes a mood's name, and the Notes card not even the word Mood, so a `Face`
  that nothing around it names gets `named`, for screen readers.
- **`daysWithData` are the days that a file or the person knows, and `openDays` the ones that the arrows lead to,** which go on up to today.
  The calendar opens the days in between as well, to add a place there.
  `lastLoaded` is the newest day of the files, so a day after it can say that its files are missing.
- A day stays short: a line with its areas, one with its named places and numbers, and the note cut to a few lines. Of many names only four are
  listed, and the rest is counted.

## Check after a change

Use the built app in Edge and in Safari's engine: open a day from deep in the list and come back, jump to an old month,
go through the trips with the arrows, give one another first day and take that back, and open a place from the Map.
