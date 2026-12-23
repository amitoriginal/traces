# Where the project stands

Last updated on 23 December 2026. Correct this file whenever something below changes.

The app is called Traces and lives at https://amitoriginal.github.io/traces/, last published on 23 December 2026.

## What works, and where it was checked

| Part | Checked on |
|---|---|
| Touch sizes, double-size text, contrast and automatic accessibility checks | A laptop, with simulated touch |
| Opening the live app, and loading a folder with the made-up files | An iPhone |
| The look of the glass design | An iPhone |
| The update with the Cities view, and opening it | An iPhone |
| Saving a backup of names and notes to the app's folder in iCloud Drive, through the share menu | An iPhone |
| Day, Diary, Map, Trends and Data, light and dark | A laptop, at iPhone size |
| Street map in 2D and 3D, also when it is slow, missing or altered | A laptop |
| The glass, the gliding highlight and the map that bends below it | A laptop, and Safari's engine on Windows, which draws no blur |
| Opening the published app without internet, with its data, maps and charts | A laptop |
| Reading made-up files in every format | Automatic tests |
| Cities: weeks in colors, two main cities and a third, journeys and stops, and choosing the home city | Automatic tests, and a laptop at iPhone size with made-up files |
| The welcome screen of a first visit with the privacy promises, the welcome above the sample data, and the end of the Data tab: About Traces with the version, which is the time of the build, and the Private by design card | A laptop at iPhone size, light and dark and with double text |
| Progress while files load, with a bar, also for a made-up folder of 813 files | A laptop at iPhone size |
| Loading a whole folder forgets files deleted from it, and an empty year file of steps is no problem | Automatic tests, and the published app on a laptop with made-up files |
| Loading skips files that haven't changed, Read all files again, and the backup reminder in the Data tab | Automatic tests, and a laptop at iPhone size, light and dark |
| The blue box at the top of the Data tab: steps that are behind, with a button that runs Save steps, or Save steps year, with the year to type, when no steps are saved or the gap is over two months, and a missing day of screen time, with a button that hands Save screen time that day | Automatic tests, and a laptop at iPhone size, light and dark and with double text |
| Tidy screen time app names: invisible marks removed, User Authentication, CoreServicesUIAgent and Setup left out, InCallService counted as Phone | Automatic tests, and a real file from the iPhone |
| The day's map on a day with a journey: stops that would cover each other show as one, with how many more, and a tap zooms in | Automatic tests, and a laptop at iPhone size, light and dark and with double text, by touch and keyboard |
| The diary: every day in a list, the search, the month menu, trips and a trip's page, all days at a place from the Map, and coming back to where the list was left | Automatic tests, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text. The owner's real steps and photo files gave no problem in the tests |
| Two independent reviews, of the diary and of the names of cities, by a session that hadn't seen how they were made: they found 15 mistakes, all fixed | Automatic tests, one for each |
| A screen that can't be drawn says so and offers a way back | Safari's engine and Edge on a laptop, with an error made on purpose |
| The diary's list of trips, from the real photo files | An iPhone |
| Names of cities for places that only photos know, on every tab, in the search and without internet | Automatic tests, and Safari's engine and Edge on a laptop. In the tests every trip in the owner's real photos got a name |
| Ten years of days in the diary | Edge on a laptop: it opens in a tenth of a second |
| Going to sleep, waking up and a ride in the car on the Day tab | Automatic tests, and a laptop at iPhone size with made-up files |
| The kind of a place saves as soon as it is picked | An iPhone, and Safari's engine and Edge on a laptop |
| Names and notes: kinds of places, notes, marked days, trip names, and the backup that brings them back | Automatic tests, and a laptop at iPhone size with made-up files, light and dark and with double text, with the share menu stood in for |

## Not tried on an iPhone yet

- **Skipping unchanged files** depends on Safari giving the moment each file last changed. Without it, every file is
  read, as before.
- **The rest of the diary** with the real folder: the list of days, a trip's page, and moments. The words in the real
  places files haven't been seen, so some may show up on the timeline that nobody planned.
- **Show photos,** the shortcut behind the buttons on a day and a trip. It isn't built yet, and its last action, Open
  Photo, is new in iOS 27. Nobody has checked whether Photos can be swiped from the picture it opens.
- **Photo files from a trip to another time zone.** That Shortcuts writes a photo's time in the phone's current zone is
  assumed, not tested. The app keeps each photo once either way.
- **Loading a large folder** and its progress notice. The 813 made-up files were loaded on a laptop only.
- **The buttons in the Data tab that run Save steps, Save steps year and Save screen time,** the day the screen time
  button hands over, and Save steps year's question when a link starts it. The link follows Apple's guide, but Safari may ask before it opens Shortcuts.
- **The shortcuts**, described in [shortcuts.md](shortcuts.md):
  - Save places was built with Siri, and on 18 December it wrote correct lines when run by hand. On the same day the
    monthly file, the Do Not Disturb trigger and a save without internet worked. Not confirmed yet: the fixed times,
    the charger, Arrive and Leave, saving while the phone is locked, and Airplane Mode.
  - Save screen time was built with Siri on 22 December and wrote a correct hour-by-hour file when run by hand. Not
    confirmed yet: its 11:00 run while the phone is locked.
  - Save steps: an earlier version found nothing. With a date handed over from an If, its Health searches came back
    empty, and so did searches without a unit. A fixed search "in the last 7 days" with the unit count found the steps.
    A version with three searches over the last 20 years ran for over 2 minutes on 22 December and then failed with
    "A problem occurred". Save steps over the last 60 days was built with Siri the same day and wrote a correct file
    when run by hand: steps, distance in km and floors for every day. A 12-month Save steps history, built from the
    same description with "1 year", lost its dates under distance, and was dropped. Save steps year, which asks for
    the year, wrote a correct file for 2025 the same day: all 365 days with steps, distance and floors, 1 January kept.
  - Save photo places was built with Siri on 23 December and wrote a correct file when run by hand. Not confirmed yet:
    its run on Sundays. Save photos year wrote a correct file for 2025 the same day, after a long run.
  - Save calendar isn't built yet. Its steps in the app come from Apple's guides and other people's reports, so expect
    to correct some of them.
- The app on the Home Screen, including opening it without internet.
- The street map, and how smoothly 3D and the bending glass on top of it run.
- Apple's screen reader VoiceOver, and the iPhone's own larger text setting.
- A photo library with many thousands of places.
- **Bringing names and notes back** from a backup on the phone, after deleting the loaded data or on a new phone.
- **The move to Traces:** the new name and icon on the Home Screen, and loading the Traces folder at the new address.
  The shortcuts built on 22 December already save to that folder.

## Next

1. Finish the move to Traces on the iPhone: save a backup in the old app, move the files from the old folder into
   Traces, which the new shortcuts already save to, and check the folder in Save places. Then add the app again from
   its new address and load the folder.
2. Check that **Save screen time** runs by itself at 11:00 and saves the day before. If a day goes missing, the Data
   tab offers to save it.
3. Run **Save steps year** for 2026, which fills this year's distance, then for 2024 and earlier, until a file comes
   out empty ([shortcuts.md](shortcuts.md)). Delete Save steps history and its file, `health-history-2026-12-22.txt`.
4. Load the first real files and correct the instructions where they were wrong.
5. Run **Save photos year** ([shortcuts.md](shortcuts.md)) for 2026, then for each earlier year.
6. Build **Show photos** ([shortcuts.md](shortcuts.md)) and try its button on a day and on a trip.
7. Look at a day with `sleep`, `wake up` or the car on the Day tab, and see whether every word there makes sense.
8. Perhaps later: Save calendar, and a Save weather of its own, so a missing connection can't stop Save places.

## Ideas for later, best first

Chosen because they need no daily effort and Apple doesn't offer them.

- **Sleep over the weeks:** when the person goes to sleep and gets up, from the words `sleep` and `wake up`, which the Day
  tab already shows for single days. Where a word is missing, hour-by-hour screen time could tell when the phone went
  quiet. Timing only, never sleep quality.
- **My weather effect:** how rain and temperature change how much you walk. Compare within the same season. It needs the
  weather saved with the places, which the Save places in use doesn't do, and it can't be filled in later.
- **Month and year in review:** totals, records, trips and firsts, with the number of days behind them.
- **Meetings and movement:** which kinds of workday keep you sitting.
- **How I walk:** walking speed and step length over months. Needs two more measures in the steps shortcut.
- **Mood by place:** needs a shortcut that asks for a mood with one tap.

## Known limits

- A refresh takes about four taps, because a web page can't keep access to a folder.
- The line on the day map joins saves. It isn't the way that was really taken.
- Liberty has no dark version, so the street map stays bright in dark mode.
- Times in Cities are only as exact as the saves. Without one when leaving and arriving, a journey looks longer than it was.
- Glass bends only what is on a map. Over cards and charts it is frosted.
- Where cities lie close together on the map, the name of a smaller one can be missing. Zooming in shows it.
- The map credits fold one second after they appear, which is shorter than the five seconds OpenStreetMap's attribution
  rules name. The owner chose this on 21 December 2026.
- Names and notes live only in the app until a backup is saved. A web page can't write into iCloud Drive by itself,
  so the backup goes through the share menu, and it is saved only when the person taps the button.
- The number of photos counts only those with a location. Photos can show more for the same day, such as pictures that
  someone sent.
- The diary's search finds a single place only once it has a name.
- A place that only photos know is called by a city nearby. In a small town that can be the name of a larger neighbor.
- Hours at a kind of place count only between two saves there. A place with one save a day shows no hours.
- Text fits up to double size. Above that, which only the iPhone's largest accessibility sizes reach, some numbers and
  labels stick out of their cards.
- The Data tab offers only the day after the newest saved screen time. An older missing day shows in Last 30 days, but
  gets no button.
- A run of Save steps leaves its own day unfinished. After an evening run, the Data tab asks again only once a whole
  day is missing.
- After a long break, Save steps year asks you to type the year. A break across New Year needs two runs, in the order
  the Data tab names them: running this year first hides the gap at the end of last year.
