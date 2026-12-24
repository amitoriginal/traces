---
paths:
  - "src/App.tsx"
  - "src/ui/wayBack.ts"
  - "src/ui/place.ts"
  - "src/ui/kept.ts"
  - "src/ui/drafts.ts"
  - "src/screens/NamePlaces.tsx"
  - "src/screens/DataPages.tsx"
---

# Tabs, pages and the way back

Why it works this way is in [docs/decisions.md](../../docs/decisions.md), under *The way back is the browser's*.

- **A tab goes through `go`, an opened page through `open`** (`src/App.tsx`). A step within a page, such as the next day,
  sets its state directly and adds nothing.
- **Everything that makes up a page changes in one step** (`target` and `page`), and until then the old page keeps its own
  values (`held`). Without that, the diary's list flashed up on the way back from a trip, and the newest day on the way
  back from an older one. Give a page what is in `held`, never the newest state.
- **The pages behind the Data tab are in `DATA_PAGES`** (`src/ui/parts.tsx`), which names the row and the title. They are
  drawn in `src/screens/DataPages.tsx` and opened with `open`, like any other page.
- **Nothing opens and nothing goes back while the next page is being built** (`isHere`). The old page is still on the
  screen then, and a second tap on it would open the same day twice or skip a page.
- **What someone comes back to is in `Here`.** A new thing that belongs to where someone is goes there too, into `now` and
  into `goTo`, and into `place.ts` if it should outlast the app being closed.
- **What is stored next to the data comes from `StoredHere`** (`src/ui/stored.ts`): the loaded files, the times of the last
  change and backup, and the places that need no name. It is read once for the whole app. A page that read it on its own
  appeared without it first and then jumped, also on the way back.
- **What someone unfolds or picks on a page uses `useKept`** instead of `useState`, with a name of its own. Each opened page
  has a `Kept` that belongs to it, so a list is still unfolded on the way back, and the page as high as it was.
- **An entry in the browser's history holds only a number.** Days and places never go there, because it may be written down.
- **Going back takes the browser a moment** (`asked`). Until it answers, a page that is opened from a tab has to wait, or it
  would land in the wrong place. A tab that is tapped during a step back goes the rest of the way after it: both at once
  can lead out of the app. If the browser never answers, the app goes on after a moment.
- **The Update button loads the page again,** and then it is too late to write into the database. So does a new version that takes over, also
  from another window. A form that keeps what was typed registers with `keepDraft`, and its function returns only once everything is stored, also from an earlier call.
- **The list of the diary scrolls by itself** (`diaryScroll`), and every other page through `arrive`.
- **An opened page puts the focus on its title, but takes it from nobody.** On a busy phone the page can be done a second
  later, and then someone may already type a name. In a test, the title took the focus and the name was lost.

## Check after a change

Use the built app in Edge and in Safari's engine, with the browser's own Back: from a day deep in the diary, from a trip
opened from its year, from the days at a place to the Map, from the guide, and after switching tabs with a trip open. Tap
twice within 60 and 150 ms, on Back and on a day. Watch every state with a `MutationObserver`, because a wrong page can be
there for a tenth of a second. A real swipe can only be tried on an iPhone.
