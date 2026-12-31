---
paths:
  - "src/App.tsx"
  - "src/ui/wayBack.ts"
  - "src/ui/place.ts"
  - "src/ui/kept.ts"
  - "src/ui/drafts.ts"
  - "src/ui/closeOutside.ts"
  - "src/screens/NamePlaces.tsx"
  - "src/screens/DataPages.tsx"
---

# Tabs, pages and the way back

Why it works this way is in [docs/decisions.md](../../docs/decisions.md), under *The way back is the browser's*.

- **A tab goes through `go`, an opened page through `open`** (`src/App.tsx`). A step within a page, such as the next day,
  sets its state directly and adds nothing.
- **Everything that makes up a page is one state** (`View`), and `change` replaces a part of it in one step. It used to be nine
  states, and the diary's list flashed up on the way back from a trip, or the newest day on the way back from an older one.
- **A page is drawn from `page` and never from `view`.** `view` is where someone wants to be, and `page` what can already be shown.
  Until the next page is built, the old one stays with everything that belongs to it.
- **The pages behind the Data tab are in `DATA_PAGES`** (`src/ui/parts.tsx`), which names the row and the title. They are
  drawn in `src/screens/DataPages.tsx` and opened with `open`, like any other page.
- **Nothing opens and nothing goes back while the next page is being built** (`isHere`). The old page is still on the
  screen then, and a second tap on it would open the same day twice or skip a page.
- **A new thing that belongs to where someone is goes into `View`,** and the way back brings it along by itself. If it makes
  another page, it also goes into `isSamePage`, and into `place.ts` if it should outlast the app being closed. Never a place or a
  position: what is written there lies outside the database.
- **What is stored next to the data comes from `StoredHere`** (`src/ui/stored.ts`): the loaded files, the times of the last
  change and backup, and the places that need no name. It is read once for the whole app. A page that read it on its own
  appeared without it first and then jumped, also on the way back.
- **What someone unfolds or picks on a page uses `useKept`** instead of `useState`, with a name of its own. Each opened page
  has a `Kept` that belongs to it, so a list is still unfolded on the way back, and the page as high as it was. The part of the
  Map on screen is kept there, too, and the time on the slider (`useReplay`). An arrow to another day or trip stays on the same page, so
  what belongs to one of them is kept together with it, and starts afresh on the next.
- **An entry in the browser's history holds only a number.** Days and places never go there, because it may be written down.
- **Saving an added place closes all its pages at once** (`close(pages)`), so no swipe leads into a form that is done, backwards or
  forwards. The browser keeps an entry for each of them, and whoever goes forward to one is led back at once. With `back`, that swipe
  opened the form again, and Save there added the place twice. Its steps are pages of their own (`adding` in `View`), and `depth` counts them.
- **Going back takes the browser a moment** (`asked`). Until it answers, a page that is opened from a tab has to wait, or it
  would land in the wrong place. A tab that is tapped during a step back goes the rest of the way after it: both at once
  can lead out of the app. If the browser never answers, the app goes on after a moment.
- **The Update button loads the page again,** and then it is too late to write into the database. So does a new version that takes over, also
  from another window. A form that keeps what was typed registers with `keepDraft`, and its function returns only once everything is stored, also from an earlier call.
- **Whatever must not be cut off by the Update button registers with `keepDraft`,** and that includes a load of files. Its function
  returns once everything is stored.
- **A page where something is entered uses `EditPage`** (`src/ui/EditPage.tsx`): Save at the top right, nothing stored before it, and Back
  throws away what was entered. `useStoring` stores it and closes the page, `useNaming` holds a name and a kind until then. What it is
  about is looked up when it is shown and not taken from when it was opened, because a swipe forward leads to it again. Keep its title
  short, or Save moves below it, which `e2e/looks.spec.ts` checks.
- **What could not be stored stays in its form,** which says so. A phone that is full must not cost a note that someone just wrote.
- **What opens for a moment closes with `useCloseOutside`,** as the calendar and the five faces do. It listens
  for the tap and not for the finger coming down, or the page moves before the tap lands. When buttons make room for others at the
  same spot, call `ignoreSecondTap`, and give one of the new ones the focus.
- **The list of the diary scrolls by itself** (`diaryScroll`), and every other page through `arrive`. It comes back to the row that
  was tapped (`data-day`) and not to a height, because a new name can make the rows above it taller.
- **Two answers in a row need a third of a second between them** when the next page has the same buttons in the same spots, as when
  naming places. A double tap on Needs no name skipped a place without a word. Measure it from the moment the next page is there
  (`useLayoutEffect`) and by when the finger touched (`timeStamp`), because a busy phone can be late with both.
- **A form that closes calls `ignoreSecondTap`** (`src/ui/doubleTap.ts`), because what stands below it moves up under the finger. `open`
  calls it for every page, because the next one can be there before the second tap. In a browser check, wait 400 ms before a tap at
  the same place.
- **A page that is waited for says so after eight seconds** (`useStuck`). A storage that never answers left an empty screen.
- **An opened page puts the focus on its title, but takes it from nobody.** On a busy phone the page can be done a second
  later, and then someone may already type a name. In a test, the title took the focus and the name was lost.

## Check after a change

Use the built app in Edge and in Safari's engine, with the browser's own Back: from a day deep in the diary, from a trip
opened from its year on the Map, from the full lists there, from the days at a place to the Map, a day or a trip, from the guide, and after switching tabs with a trip open. Tap
twice within 60 and 150 ms, on Back and on a day. Watch every state with a `MutationObserver`, because a wrong page can be
there for a tenth of a second. A real swipe can only be tried on an iPhone.
