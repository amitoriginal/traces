# Where the project stands

Last updated on 31 December 2026. Correct this file whenever something below changes.

The app is called Traces and lives at https://amitoriginal.github.io/traces/, last published on 31 December 2026.

## Seen on the iPhone

- Opening Traces from its address and from the Home Screen, and loading the owner's real folder there. A later update opened well.
- The look of the glass, since 30 December 2026 with frosted cards and a lighter bar at the bottom, the Cities view, and the short
  Data tab with its rows.
- The list of trips from the real photo files.
- Loading all years of old photos at once, on 25 December 2026.
- Swiping back from the left edge.
- The kind of a place saves as soon as it is picked. Since 30 December 2026 only in the row of places without a name.
- The blue-gray street map in dark mode, on 30 December 2026, and a whole year on the Map the day before.
- Saving a backup of names and notes through the share menu to the folder in iCloud Drive.
- **Run Save steps** in the Data tab starts the shortcut. Once the folder is loaded, the tab no longer asks for steps.
- The recap cards, on 31 December 2026: all of them for 2025 and 2026, and two for the years of which only photos are saved.
- The recap of a trip, and a tap on the dot of a photo that opens its place, on 31 December 2026 in version 2026.12.31.1735.
- **Save places works while the iPhone is locked,** on 31 December 2026. Its owner tried it and sent the shortcut, and every step in it is right.

## Not tried on the iPhone, the worst first

What would hurt most if it didn't work stands at the top.

1. **Save places at every moment it should run:** each of its fixed times, the charger, Arrive and Leave, and in Airplane Mode.
   A place that isn't saved is missing until someone adds it on the Day tab.
2. **Bringing names and notes back** from a backup, on a new phone or after deleting everything.
3. **What runs by itself:** Save screen time at 11:00 while the phone is locked, and Save photo places on Sundays.
4. **Opening Traces from the Home Screen without internet.**
5. **The Update button** and Check for updates, with a real new version.
6. **Notes without Save,** and names in the row of places: they are stored when the page is left or the app is put away.
7. **A map after the app was in the background,** where an iPhone takes its graphics away, and how smoothly the street map, 3D and the
   bending glass run.
8. **The other buttons of the Data tab:** Save steps year and its question for the year, Save screen time with the day it is handed, Save
   photo places, and Open Save places.
9. **Skipping the files that haven't changed** in a large folder. That needs Safari to give the moment of their last change. Without
   it, every file is read.
10. **The diary with the real folder:** a trip's page and changing its days, moments, the stars, On this day, the years next to each
    other, a year or a month on the Map with its short and full lists, the recap cards of all time, and whether a recap card
    goes through the share menu to Photos or a friend. Also naming places one after the other. The words in the real places files haven't been
    seen, so some may show up that nobody planned.
11. **The taller maps,** and scrolling on the Map tab, where a finger on the map moves the map. In Edge, a swipe that starts at the title, the
    box, the edge of the card or the tabs scrolls the page. A place there closes with another tap on its circle or with one beside it, and a
    double tap beside it only zooms in.
12. **A tap on a number on the map of a day or a trip,** which opens its place, and from there **Last here**, **See all days here** and the way back. Also the page
    for a name behind its pencil: whether the keyboard comes up by itself, whether Save stays in sight above it, and whether Back leads to the
    same spot. Then a tap on a name in use, and Separate for two places that share a name by mistake.
13. **The mood of a day:** the blank face, the five faces, a tap beside them that closes them, and opening today before its files are loaded.
14. **Adding a place:** it worked there on 30 December 2026, before the row got its one pencil and the card its plus. Still to see are those two,
    the pin with the map moving under it, and the two fields for the times, which are the iPhone's own.
15. **Light or dark** chosen in the settings against the iPhone's own look: whether the time and the battery at the top can still be read,
    and what is shown while the app opens. Also **Always keep the map light**, the dark street map in bright sun, and whether pages
    still scroll smoothly with the frosted cards. In Trends › Movement › Show table, the rows have to be blurred where they scroll
    under the heading: Safari's engine on Windows draws no blur, so no check here can tell.
16. **VoiceOver,** the iPhone's own larger text, and Reduce Motion.
17. **Photo files from a trip to another time zone.** That Shortcuts writes a photo's time in the phone's current zone is assumed.
18. **The page Shortcuts:** whether **Copy** hands the whole description to the Shortcuts app, and the steps by hand. All that works was
    built from the descriptions for Siri.
19. **Loaded files by kind,** with a year of files behind a row.

## The shortcuts

How to make each one is in [shortcuts.md](shortcuts.md), and what went wrong on the way there too.

| Shortcut | Works | Not known yet |
|---|---|---|
| Save places | Correct lines by hand on 18 December, a file for each month, the Do Not Disturb trigger, and a save without internet | See 1 above |
| Save screen time | A correct file hour by hour, by hand on 22 December | Its run at 11:00 |
| Save steps | Steps, distance and floors of 60 days, by hand on 22 December and from the Data tab | |
| Save steps year | All 365 days of 2025, 1 January kept | Other years |
| Save photo places | A correct file by hand on 23 December. All its steps and its time were checked on 25 December | Its run on Sundays |
| Save photos year | 2025, with the first version, after a long run | The second version saves each photo at once and wrote files for two start days in 2026. The first one ran for about an hour for that year and ended with an error, and nothing was left. The one that also asks for the last day was never built, because old photos came over a cable |
| Old photos, over a cable | Read on 25 December, all years in one go. For 2025, they match the file of the shortcut. Loaded on the iPhone the same evening | |
| Show photos | | Not built. Its last action, Open Photo, is new in iOS 27, and nobody knows whether Photos can be swiped from the picture it opens |
| Save calendar | | Not built, because the owner hardly uses one |

## How the app is checked

- **Automatic tests** for every rule about data, and **checks that tap through the built app** in the engines of Safari and Chrome, light and
  dark and with double text. Both run before every publish.
- **The owner's real files** went through temporary tests: trips, stars, places and photos gave no problem.
- **Reviews by someone who hadn't seen how it was made:** five of single parts, and on 24 December 2026 one of the whole project, by ten
  reviewers, each for one part. They had 150 findings. Three more then looked only at the fixes and found 26. What was right is
  fixed, and the rest stands below or in [decisions.md](decisions.md).
- **Breaking it on purpose:** 2,263 small breaks, one at a time, in the calculations that the review had changed. The tests notice
  1,991 of them. The others mostly move a limit a little, or change nothing that anyone could see. More than 40 fixes that only a
  browser can show were taken back one at a time as well. A check fails for each of them, except for one guard of the map that
  couldn't be provoked.

## Next

1. Add **Arrive and Leave** to Save places for the places of every week, by hand ([shortcuts.md](shortcuts.md), under Save places). The
   shortcut its owner sent on 31 December 2026 has five fixed times, the charger and Do Not Disturb, but not these two.
2. Check that the move to Traces left nothing behind on the iPhone: files that are still in the old folder belong into
   Traces, and names and notes from the old app come over with a backup. Save places saves into Traces.
3. Check that **Save screen time** runs by itself at 11:00 and saves the day before. If a day goes missing, the Data
   tab offers to save it.
4. Run **Save steps year** for 2026, which fills this year's distance, then for 2024 and earlier, until a file comes
   out empty. Each of these years then has all its recap cards, and the steps of all time reach back as far. Delete Save steps history and its file, `health-history-2026-12-22.txt`.
5. Build **Show photos** with **Copy** on the page Shortcuts, then tap the number of photos on a day and on a trip.
6. Make the two automations for the car, one for Connected and one for Disconnected ([shortcuts.md](shortcuts.md), under Save places).
   Then look at a day with the car, `sleep` or `wake up` on the Day tab, and see whether every word there makes sense. From
   February 2027 on, read the first stars about Sleep mode, the car and screen time, which need a month or two of saves.
7. Take newer libraries in the next round: Playwright 1.66.1, version 6.4 of the React plugin for Vite, and Oxlint 1.100 from 4 January 2027.
   TypeScript 7.1, Oxlint 1.99, MapLibre 6.23 and Vite 8.4.6 were taken on 31 December 2026.
8. **After the version with the program of its own for offline use:** a backup before it, then **Update**, and Traces once in Airplane Mode with
   every tab. If anything looks wrong, leave Traces on the Home Screen. Deleting it there deletes the names and notes since the last backup.
   The way back is to publish the version before it again.

## Ideas for later, best first

Chosen because they need no daily effort and Apple doesn't offer them. The order comes from research on 23 December 2026
into web apps, apps that log a life by themselves, and travel and diary apps.

**More to find out:**

- **Sleep mode over the weeks:** when it goes on and off, from the words `sleep` and `wake up`, which the Day tab already shows
  for single days. Where a word is missing, hour-by-hour screen time could tell when the phone went quiet. It isn't the time
  of sleeping, and must not be called so.
- **How I walk:** walking speed and step length over months. Needs two more measures in the steps shortcut.
- **Mood next to steps, places or screen time,** once there are a few months of moods. Never as a cause.
- **In the car:** how many rides and hours a month or a year had, on the Map and in Trends. And where the car was left, which is the
  place of the last `Car disconnected`.
- **Workdays:** when they begin and end, and the way home. Needs Arrive and Leave at home and at work.

**For the project itself:**

- **Someone who taps at random,** as a check. A script that did this found a card that stayed on top of every other tab, which no other
  check had seen.

**Turned down by the owner** on 23 December 2026: anything about the weather, which everyone can look up, and about the
calendar, which they hardly use. The app still shows both for anyone whose files have them.
On 31 December 2026 also a way to undo, after a note or a name was taken away.

**Better not:** streaks and daily reminders, texts written by AI, words that cheer or judge, and maps that need the position
all day. Research and reviews of other apps speak against each of them.

## Known limits

- A refresh takes about four taps, because a web page can't keep access to a folder.
- The line on the day map joins saves. It isn't the way that was really taken.
- In dark mode, the small pictures on the street map, such as the numbers of roads and the symbols of shops, keep their colors by day.
- Times in Cities are only as exact as the saves. Without one when leaving and arriving, a journey looks longer than it was.
- Glass bends only what is on a map. Over a page of cards it only blurs.
- Where cities lie close together on the map, the name of a smaller one can be missing. Zooming in shows it.
- The map credits fold one second after they appear, which is shorter than the five seconds OpenStreetMap's attribution
  rules name. The owner chose this on 21 December 2026.
- Names and notes live only in the app until a backup is saved. A web page can't write into iCloud Drive by itself,
  so the backup goes through the share menu, and it is saved only when the person taps the button.
- A place can only be added with a time, and by its spot on the map or its name. There is no search for shops or addresses, because the app has
  no list of them and asks nobody else.
- The number of photos counts only those with a location. Photos can show more for the same day, such as pictures that
  someone sent.
- The diary's search finds a single place only once it has a name, or by its town.
- In the first seconds of a very first visit, a tab that wasn't opened yet can't be shown when the connection goes. The app then says
  so and offers to open again.
- On a laptop, a new version sometimes took over by itself right after a page load instead of waiting for a tap on Update: in one of eight
  tries in Safari's engine, and in Edge when it had just been started again. The page loaded again and showed the new version. A note that was open is kept.
- After the app was closed or updated, a swipe back does nothing on a page that was open before. Its Back button works.
- What made a day different only knows the days in Traces. A return is "last on" the last day with a save or a photo there,
  so a visit without either is missed.
- A day on which the phone wasn't used at all counts as missing screen time, so the Data tab offers to save it for up to
  four weeks, once no other day is missing, and "least screen time" leaves it out. The file of such a day holds no app, and only
  apps are kept.
- Where the clock goes back at a border on the road, the places of that hour stand in the wrong order on the Day tab.
- On this day can show the same day on several dates of one week, when that week has only one day with something to tell.
- A place that only photos know is called by a city nearby. In a small town that can be the name of a larger neighbor.
- Hours at a kind of place count only between two saves there. A place with one save a day shows no hours.
- Text fits up to double size. Above that, which only the iPhone's largest accessibility sizes reach, some numbers and
  labels stick out of their cards.
- A run of Save steps leaves its own day unfinished. After an evening run, the Data tab asks again only once a whole
  day is missing.
- After more than two weeks without Save photo places, the Data tab names the day from which Save photos year has to run as well. It
  only does so until the folder is loaded again.
- After a long break, Save steps year asks you to type the year. A break across New Year needs two runs, in the order
  the Data tab names them: running this year first hides the gap at the end of last year.
- A note or a name that was taken away in one place can come back from the backup of another, because the two are joined. Where both chose
  other days for the same trip, a part of it can be left over as a trip of its own. **Change days** on its page puts that right.
- Photos alone don't tell when a journey began, or whether a whole day was spent somewhere. Such days are missing in Cities.
- A photo that was saved in two time zones keeps the time that fits its place best. Where clocks follow a zone far from the sun, that
  can be the wrong one of the two.
- A flight that takes less time than the clocks differ by looks as if it had ended before it began, so it isn't shown.
