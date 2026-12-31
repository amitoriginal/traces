---
paths:
  - "src/data/**"
  - "src/screens/Shortcuts.tsx"
  - "src/siri/**"
  - "docs/files.md"
  - "docs/shortcuts.md"
  - "test-data/**"
---

# Reading and storing files

- [docs/files.md](../../docs/files.md) is the agreement between the shortcuts and the app. A new format changes five
  things together: the parser, the steps in `src/screens/Shortcuts.tsx`, the description for Siri in `src/siri`,
  the examples in `docs/files.md` and the files in `test-data/Traces`.
  `tests/docs.test.ts` reads the last two.
- **A description for Siri stands once,** in `src/siri`, in a file named after its shortcut. The page Shortcuts copies it, and
  [docs/shortcuts.md](../../docs/shortcuts.md) links to it. A file that is added shows up in the guide by itself.
- **Loaded files stand by kind** (`KINDS` in `src/screens/DataPages.tsx`). The day they go up to comes from the loaded data and not
  from the names of the files, because a file of a month or a year doesn't say it. A new kind of file needs a row there.
- Keep reading older formats. Old files stay in the person's folder, and Read all files again reads them.
- A steps file drops its oldest day in case it was cut short, except a file named after its year alone, such as
  `health-2025.txt` (`WHOLE_YEAR` in `parse.ts`), whose search starts at midnight on 1 January. An empty year file
  is a year without steps, not a problem.
- Loading skips a file read before when its size, its last change and the reader are the same. One with a problem too: read again on its
  own, an older copy of a day would replace the newer one. A file that couldn't be opened is tried again (it has no `reader`).
  Raise `READER` in `parse.ts` with every change to what reading or storing a file gives, as the tidy app names did,
  or unchanged files keep the old result.
- When a backup can hold something new, raise `VERSION` in `entries.ts` and `READER` with it. An app without the update then leaves
  it alone instead of saving it again without that, and what an older backup can't know about stays in the app (`unknownTo`).
- Loading a whole folder (`whole` in `loadFiles`) forgets the notes of files that are gone from it. What they added
  stays, because loading only ever adds. A folder without a single file of Traces was picked by mistake, so it changes nothing.
- Files are read in groups, and in the order of their last change, so the newer one of two for the same day counts. A file
  that can't be opened is asked for again (`textOf`), because Safari's engine sometimes refuses one for no reason.
- Store in bulk, in the one transaction of `loadFiles`. Screen time has one record for each day with all its apps (`screenDays`).
  With one for each app it would be 77,000 after ten years, and all of them are read at every start. `onProgress` tells the page how far it is, at most every
  tenth of a second, and only the loading notice listens.
- Never drop a line silently. Count it and add a sentence to `problems`, with what to change in the shortcut. The
  Data tab shows it.
- The words after `event` in a places file become moments on the Day tab (`src/stats/moments.ts`). A new word with a
  meaning of its own changes that file, its tests, the list in `docs/files.md` and the guide for Save places.
- The same photo can come with two positions, about a meter apart, when a shortcut wrote one and the picture itself the other. So
  photos of the same moment are one within ten meters. Compared by their fifth digit, one in seven would have counted twice.
- The same photo can come with two times, because Shortcuts writes them in the phone's current time zone. `mergePhotos` in
  `merge.ts` keeps one, chosen by its position and not by the order of the files. It also compares with stored photos. Clocks run
  about 25 minutes ahead of the sun, and in Europe and North America one hour more in summer. Counting that hour everywhere
  was tried and gave more wrong times, as for Dubai, where nobody changes a clock.
- `cityNames.txt` is made by `scripts/city-names.mjs` and never edited by hand. Its first line is the credit that GeoNames'
  license asks for, so it stays. The list is loaded only when a save or photo came without a city (`useNameNear` in
  `model.ts`), and the first screen waits for it, so no coordinates flash up.
- Points with the same key are merged within a load, so an event survives another save in the same second.
- Phones write numbers and dates in their region's way. `parseNumber` needs to know what it reads, because `5,321`
  is five thousand steps but five and a bit kilometers.
- Loading the same folder again must change nothing, in any order of files. When files disagree, compare their
  `savedAt` as moments and not as text, because the phone may have changed time zones in between.
- Clock times come from the text itself (`minutesOf`), so a trip shows the time that was on the phone there.
  Overland tracks are the exception. They are written in UTC.
- The phone holds real data in the `traces` database. To change its tables, add a new `this.version(n)` in
  `db.ts` and leave the older ones alone. Never rename it: the app's storage would start empty, as it did once, when
  the app moved to its new address and name. A table that is no longer needed goes with `stores({ name: null })`, as
  `hidden` did. A build from before that brings it back, and this version wouldn't delete what is in it then.
- The storage can fail to open, above all when its tables change, and Safari can lose its connection to it at any time. Then
  `useDataset` or `useStored` says so (`failed`), and `useHeldElsewhere` when another window holds it. The app shows a page about
  that and nothing else. Never let it look like an app without data.
- What came from files, names, and notes are read apart (`readLoaded`, `readNames`, `readNotes`), and Dexie keeps no copy of its own
  (`cache: 'disabled'`). So a saved note reads and works out nothing again of what came from files.
- `db.meta` also holds settings, and deleting the loaded data keeps those. The home city, the places that need no name
  and whether files are gone from the folder are there too, but they belong to the data, so they are deleted with it. Compare tables by name, because
  `db.tables` does not contain the same object as `db.meta`.
- Names and notes (`areaNames`, `spotNames`, `dayNotes`, `tripDays`, `addedPlaces` and the home city) change only through the writers
  in `db.ts`. Each one calls `touch()`, and the time it keeps (`entriesChangedAt`) says whether something here is in no
  backup yet. Then a backup from elsewhere is joined with it (`join`), and never takes its place. They are deleted with the
  loaded data, and so are both of their times.
- **What someone says about a day is one entry** (`DayNote`): note and mood. `SAID` in `entries.ts` lists them once, for counting,
  the words of a backup and whether anything is left of a day. The moods, their order and their names stand there as well.
  A day of a trip (`TripDay`) works the same way, with `SAID_OF_TRIPS`: a name, and what the day was chosen to be. Its table is still
  called `tripNames`, because renaming one means copying it on every phone.
- **A place that was added by hand is no line of a file** (`addedPlaces`). `withAdded` in `src/stats/added.ts` puts it among the saves when the
  model is made, as one or two points with the source `added`. So whatever asks for points counts it, and only what asks how the
  shortcuts are doing (`CatchUpLines` in `src/screens/DataScreen.tsx`) must leave it out.
- **Who asks how long someone was where asks `model.saves`** (`savesOf` in `src/stats/cities.ts`), and never the points. Only there, a
  stay that was added ends when they left, overlaps nothing, and gives no hour to a save elsewhere. The day itself tells its own
  story in `tellDay`, by the same rules.
- **In the same minute, someone leaves first and arrives last.** `withAdded` puts the points in that order, and sorting by minute keeps
  it. Times that people enter are often round ones, so two things in one minute are normal.
- **What an older backup can't know is no news** (`unknownTo`). Whatever is new in the format goes there, or such a backup takes it away.
- `backup.json` is a file format like the others: a change to it also changes `docs/files.md` and `parseBackup`, which must
  keep reading older backups, also the ones with the old name, My Dashboard, and with marks of days, which `noteWithMark`
  turns into words of the note. The one in `test-data/Traces` stays at version 1, so every check in a browser reads an old one.
