---
paths:
  - "src/data/**"
  - "src/screens/Setup.tsx"
  - "docs/files.md"
  - "test-data/**"
---

# Reading and storing files

- [docs/files.md](../../docs/files.md) is the agreement between the shortcuts and the app. A new format changes four
  things together: the parser, the steps in `src/screens/Setup.tsx`, the examples in `docs/files.md` and the files
  in `test-data/Traces`. `tests/docs.test.ts` reads the last two.
- Keep reading older formats. Old files stay in the person's folder and are loaded again every time.
- Never drop a line silently. Count it and add a sentence to `problems`, with what to change in the shortcut. The
  Data tab shows it.
- Phones write numbers and dates in their region's way. `parseNumber` needs to know what it reads, because `5,321`
  is five thousand steps but five and a bit kilometers.
- Loading the same folder again must change nothing, in any order of files. When files disagree, compare their
  `savedAt` as moments and not as text, because the phone may have changed time zones in between.
- Clock times come from the text itself (`minutesOf`), so a trip shows the time that was on the phone there.
  Overland tracks are the exception. They are written in UTC.
- The phone holds real data in the `traces` database. To change its tables, add a new `this.version(n)` in
  `db.ts` and leave the older ones alone. Never rename it: the app's storage would start empty, as it did once, when
  the app moved to its new address and name.
- `db.meta` also holds settings, and deleting the loaded data keeps those. The home city is there too, but it says where
  someone lives, so it is deleted with the data. Compare tables by name, because
  `db.tables` does not contain the same object as `db.meta`.
- Names and notes (`areaNames`, `spotNames`, `dayNotes`, `tripNames` and the home city) change only through the writers
  in `db.ts`. Each one calls `touch()`, and the time it keeps (`entriesChangedAt`) decides whether a backup may replace
  them (`shouldRestore` in `entries.ts`). They are deleted with the loaded data, and so are both of their times.
- `backup.json` is a file format like the others: a change to it also changes `docs/files.md`, `test-data/Traces`
  and `parseBackup`, which must keep reading older backups, also the ones marked with the old name, My Dashboard.
