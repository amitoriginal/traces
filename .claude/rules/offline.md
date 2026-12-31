---
paths:
  - "src/sw.js"
  - "src/ui/update.ts"
  - "vite.config.ts"
  - "e2e/update.spec.ts"
  - "tests/offline.test.ts"
---

# The copy for offline use, and updates

Why it is made this way is in [docs/decisions.md](../../docs/decisions.md), under *A program of its own keeps the copy*. A mistake here can
keep a phone on an old version or on an empty page, and nobody can reach into that phone. So change little, and test all of it.

- `src/sw.js` runs next to the app and not in it. The build puts `VERSION` and `FILES` above it (`offlineCopy` in `vite.config.ts`), so it
  exists only in `dist`. It has no types, and it can't import anything.
- **Never change the address `sw.js`, nor the message `SKIP_WAITING`.** The version that runs on a phone looks for the next one there, and
  talks to it that way. A new address would leave that phone on its old version for good.
- `version.json` and `sw.js` are never part of the copy. The app asks for the first to learn whether a newer version is really there and
  whether there is a connection.
- `VERSION` is the moment of building, and a copy counts as older when its text comes first. So an old version comes back only as a new build.
- A file that is stored may still be missing (Safari's engine). Count what is there before a version counts as ready.
- The same version can be installed again while it runs, because Safari does that after a new certificate. So `fill` never deletes a copy that is
  complete. No engine on a computer does this by itself, so the check in `e2e/update.spec.ts` adds a word to the program (`publishAgain`).
- When a published version doesn't open at all, publish a repaired one. The browser finds it although the page is empty, and it is there
  after the app was closed completely and opened twice. Nothing stored is lost, as long as nobody deletes the app from the Home Screen.
- `tests/offline.test.ts` runs the program with a website and a storage made of maps. `e2e/update.spec.ts` and `e2e/start.spec.ts` do it in
  both engines, so run them in Safari's as well. After a larger change, also go from the published version to the new one with files, a name
  and a note in it.
