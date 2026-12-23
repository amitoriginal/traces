---
paths:
  - "src/screens/Diary.tsx"
  - "src/screens/Trip.tsx"
  - "src/ui/DayRow.tsx"
  - "src/stats/diary.ts"
  - "src/stats/moments.ts"
---

# The diary

Why it works this way is in [docs/decisions.md](../../docs/decisions.md), under *A diary that writes itself*.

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
- **Hours come from real moments, places on the timeline from the clock on the phone** (`moment` and `minute` in
  `moments.ts`). They differ after a flight and when the clocks change.
- **Names of months and weekdays are made once.** Asking the browser for each of thousands of days is slow.

## Also

- `tests/review4.test.ts` holds everything an independent review found here. Each test fails without its fix.
- The days at a place must be the ones the Map counts. `tests/diary.test.ts` compares the two for every place of the sample.
- Everything that leads into the diary goes through `showTrip` and `showPlace` in `src/App.tsx`. A tap on the open tab
  leaves a trip or a place first, and goes to the top after that.
- A day's line stays short: areas, named places, numbers, and the note cut to a few lines. Of many names only four are
  listed, and the rest is counted.

## Check after a change

Use the built app in Edge and in Safari's engine: open a day from deep in the list and come back, jump to an old month,
go through the trips with the arrows, and open a place from the Map.
