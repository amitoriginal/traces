---
paths:
  - "e2e/**"
  - "playwright.config.ts"
  - ".github/workflows/publish.yml"
---

# Checks in a browser

Why they exist is in [docs/decisions.md](../../docs/decisions.md), under *What goes into the app is checked first*.

- They tap through `dist`, so run `npm run build` first. Each check has a website of its own (`e2e/app.ts`), which can publish
  a newer version or go away, as without a connection.
- The clock stands at the morning of 17 December 2026, the day after the newest made-up file in `test-data/Traces`.
- Do what a person does, such as tapping the button that opens the file picker. Putting a folder straight into the hidden
  field worked only once in Safari's engine, because it says nothing about a folder it already has.
- Wait for what is on the screen, not for a time. Where only a time helps, a comment says what it is for. Most often it is one of
  the app's own: Back counts two taps within a third of a second as one, so does naming places, the answer to deleting counts
  only after half a second, and the calendar takes a moment to unfold.
- Every check fails on an error on the page and on a request to any other address. The street map is always out of reach. What
  the map's background worker asks for shows up only in Chrome's engine.
- In Safari's engine a check can't answer for an address, or stop a request, once a service worker runs. So every other address
  goes to a place where nobody answers (`proxy` in `playwright.config.ts`), and a check that answers for the street map, or wants to
  know what was asked, blocks the service worker.
- Maps are drawn only where a check asks for it (`withMap`). Without a graphics card, as on GitHub, they take most of the time in
  Safari's engine. In the other checks the app says that the map could not be shown.
- A slow computer must not change what a check finds. So nothing happens "after 150 ms" there: a second tap comes the moment the
  next thing is on the page (`MutationObserver`), reading goes on when the check says so, and a page is only loaded again once
  what was tapped is stored. Four checks failed by chance before.
- While a check looks on, Edge and Chrome let no new version take over by itself. Only Safari's engine can show that it waits
  for a tap.
- The browser looks for a new version by itself, a moment after a page was loaded. A check of an update waits for that first
  (`website.looks`), or it fails by chance. Three checks did.
- The security rule forbids styles as text here too, so a check that changes the look adds a style sheet as an object.
- Before a check reloads the page and expects to be back in the same place, it waits for `app.noted`. The app writes the place down right
  after drawing it, and a check is faster than that now and then.
- Contrast, sizes and what fits are looked at in one engine only (`e2e/looks.spec.ts`), because it makes no difference there. Axe says nothing
  about text on a see-through card or on the soft color of the page, so this check makes both solid, in the least favorable color.
  `tests/rules.test.ts` works out which one that is, and measures bars and dots on all of them.
- Names of downloads have no spaces. On GitHub's Linux, Safari's engine turns each into an underscore, and a check of the name failed only there.
- Nothing may depend on when a file was changed, unless the check sets that time itself (`utimesSync`). A copy keeps the old time on
  Windows and gets a new one on Linux, and Safari's engine on Windows can be a second off. A check of the order failed only on GitHub.
- The two engines write a time in different ways, such as 15:00 and 3:00 PM, with a space that doesn't break. A check has to take both.
- Safari's engine on Windows draws no blur behind glass, so its checks say nothing about words on glass. Edge does.
- Leave the mouse alone while Safari's engine runs on Windows. Now and then a tap on the map did nothing there, at the moments
  when the laptop's own pointer moved: the map library took the tap for a drag and stopped the click (30 December 2026). Edge had none
  of that. Run such a check again before blaming the app.
- Safari's engine is slow on Windows, above all next to other work. Use `--workers=2` there before blaming the app.
- A check that passes says little until it fails with the app broken on purpose. Break it and look. Seven of the first ones still
  passed when what they are named after was broken, and so did ten of the later ones: they measured against the wrong part of
  the page, looked on a day where the two things don't meet, or a moment too early. Read why it failed, too. A run that a time
  limit cut off looks like a check that noticed something.
- **A check that takes more than half a minute on GitHub is split.** Every check has one minute, and the computers there differ: on 30 December 2026
  one needed 24 minutes for all of them instead of 15. The round through all days, years and trips ran into its limit, and nothing was published.
- When a check fails on GitHub, what it saw is kept for a week with the run (`browser-checks`).
