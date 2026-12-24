# Where the project stands

Last updated on 24 December 2026. Correct this file whenever something below changes.

The app is called Traces and lives at https://amitoriginal.github.io/traces/, last published on 24 December 2026.

## What works, and where it was checked

| Part | Checked on |
|---|---|
| Touch sizes, double-size text, contrast and automatic accessibility checks | A laptop, with simulated touch |
| Opening the live app, and loading a folder with the made-up files | An iPhone |
| Traces on the Home Screen, and loading the real Traces folder there | An iPhone |
| The look of the glass design | An iPhone |
| The update with the Cities view, and opening it | An iPhone |
| Saving a backup of names and notes to the app's folder in iCloud Drive, through the share menu | An iPhone |
| Day, Diary, Map, Trends and Data, light and dark | A laptop, at iPhone size |
| Street map in 2D and 3D, also when it is slow, missing or altered | A laptop |
| The glass, the gliding highlight and the map that bends below it | A laptop, and Safari's engine on Windows, which draws no blur |
| Opening the published app without internet, with its data, maps and charts | A laptop |
| The Update button and Check for updates, with a real change from one version to the next | Safari's engine and Edge on a laptop, light and dark and with double text |
| Reading made-up files in every format | Automatic tests |
| Cities: weeks in colors, two main cities and a third, journeys and stops, and choosing the home city | Automatic tests, and a laptop at iPhone size with made-up files |
| The welcome screen of a first visit with the privacy promises, the welcome above the sample data, and the page About Traces with the version, which is the time of the build, and the Private by design card | A laptop at iPhone size, light and dark and with double text |
| Progress while files load, with a bar, also for a made-up folder of 813 files | A laptop at iPhone size |
| Loading a whole folder forgets files deleted from it, and an empty year file of steps is no problem | Automatic tests, and the published app on a laptop with made-up files |
| Loading skips files that haven't changed, Read all files again, and the backup reminder in the Data tab | Automatic tests, and a laptop at iPhone size, light and dark |
| The blue box at the top of the Data tab: steps that are behind, with a button that runs Save steps, or Save steps year, with the year to type, when no steps are saved or the gap is over two months, and a missing day of screen time, with a button that hands Save screen time that day. Once a button was tapped, its row says to load the folder | Automatic tests, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text |
| The look of the short Data tab with its rows | An iPhone |
| The Data tab and the five pages behind it: every row and way back, loading from there, a backup, both switches, deleting with a question, and a phone that can't hand over a folder | Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text |
| What happened on a day in a few lines, with each hour on the screen on demand, and one button for the name of each place | Automatic tests, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text |
| When each shortcut runs, the list on the page Shortcuts | Automatic tests, which compare it with the guides and the notes |
| Run Save steps in that box starts the shortcut, and once the folder is loaded, the box no longer asks for steps | An iPhone, with the owner's real files |
| Tidy screen time app names: invisible marks removed, User Authentication, CoreServicesUIAgent and Setup left out, InCallService counted as Phone | Automatic tests, and a real file from the iPhone |
| The day's map on a day with a journey: stops that would cover each other show as one, with how many more, and a tap zooms in | Automatic tests, and a laptop at iPhone size, light and dark and with double text, by touch and keyboard |
| The diary: every day in a list, the search, the month menu, trips and a trip's page, all days at a place from the Map, and coming back to where the list was left | Automatic tests, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text. The owner's real steps and photo files gave no problem in the tests |
| Five independent reviews, of the diary, the names of cities, of what looks back, of years, the way back and naming places, and of the short Data tab, by sessions that hadn't seen how they were made: they found 75 mistakes, all fixed but one, which stands below under Known limits | Automatic tests for each that a test can reach, and Safari's engine and Edge on a laptop for the others |
| The tests of what looks back: 97 single breaks in copies of the code, and every one made a test fail | A laptop |
| The tests of years, the way back and naming places: 56 single breaks, and every one that changed anything made a test fail | A laptop |
| The tests of the list of shortcuts, the story of a day and what is stored: 28 single breaks, and every one made a test fail | A laptop |
| Switching to a new version when that fails, without internet, and in the very first session | Safari's engine and Edge on a laptop, with errors made on purpose |
| A screen that can't be drawn says so and offers a way back | Safari's engine and Edge on a laptop, with an error made on purpose |
| The diary's list of trips, from the real photo files | An iPhone |
| Names of cities for places that only photos know, on every tab, in the search and without internet | Automatic tests, and Safari's engine and Edge on a laptop. In the tests every trip in the owner's real photos got a name |
| Ten years of days in the diary | Edge on a laptop: it opens in a tenth of a second, and the app itself in 0.7 s |
| What made a day different, with a star in the diary and up to three lines on the Day tab, and the search for it | Automatic tests for every check, the owner's real steps and photo files in temporary tests, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text. Sleep, the car, screen time, whole days at home and weekends only with made-up files |
| On this day | The same |
| Compared with the same weeks a year earlier, in Trends | The same |
| A page for each year, with its map, trips, most, first times and days that stood out, also on 1 January and with nothing but steps | Automatic tests, the owner's real files in a temporary test, and Safari's engine and Edge on a laptop at iPhone size, light and dark and with double text |
| Going back from every opened page to exactly where someone was, with the browser's Back, also with lists unfolded and a day picked in a chart, and after double taps | Automatic tests, and Safari's engine and Edge on a laptop |
| Swiping back from the left edge | An iPhone |
| Naming places one after the other on the Map, skipping some for good, and coming back from one of their days | Automatic tests, and Safari's engine and Edge on a laptop, light and dark and with double text |
| A note that isn't saved yet is kept when the tab is left, the app is put away or a new version is switched to, also from another window, and Cancel still throws it away | Safari's engine and Edge on a laptop |
| The Map starts with all time and offers each year, and Cities leaves out what has no data | Automatic tests, and Edge on a laptop at iPhone size, light and dark and with double text |
| An update keeps the loaded files, names and notes, also when the storage gets a new table or loses one, and with the app open in two windows | Safari's engine and Edge on a laptop, from the published versions of 23 and 24 December |
| The day up to which a photo file goes | Automatic tests, and Safari's engine and Edge on a laptop |
| The app says when its storage can't be opened or another window holds it, and has everything again afterwards | Safari's engine and Edge on a laptop, with both made to happen on purpose |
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
- **A page for each year,** naming places one after the other, and a note that is kept without Save.
- **On this day,** the stars in the diary, What made it different on the Day tab, and the comparison with last year.
- **The Update button** and Check for updates. The version before them still needs the app to be opened, closed completely
  and opened again, once.
- **Loading a large folder** and its progress notice. The 813 made-up files were loaded on a laptop only.
- **The buttons in the Data tab that run Save steps year and Save screen time,** the day the screen time button hands over,
  and Save steps year's question when a link starts it. The one that runs Save steps works.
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
    its run on Sundays. The first Save photos year wrote a correct file for 2025 the same day, after a long run. For
    2026 it ran for about an hour on 24 December and then ended with an error. It saved only at the end, so nothing was
    left. The version that saves each photo at once isn't tried yet, and what the error said isn't known.
  - Save calendar isn't built, because the owner hardly uses one. Its steps in the app come from Apple's guides and other people's reports, so expect
    to correct some of them.
- Opening the app on the Home Screen without internet.
- The street map, and how smoothly 3D and the bending glass on top of it run.
- Apple's screen reader VoiceOver, and the iPhone's own larger text setting.
- A photo library with many thousands of places.
- **Bringing names and notes back** from a backup on the phone, after deleting the loaded data or on a new phone.

## Next

1. Check that the move to Traces left nothing behind on the iPhone: files that are still in the old folder belong into
   Traces, Save places has to save there too, and names and notes from the old app come over with a backup.
2. Check that **Save screen time** runs by itself at 11:00 and saves the day before. If a day goes missing, the Data
   tab offers to save it.
3. Run **Save steps year** for 2026, which fills this year's distance, then for 2024 and earlier, until a file comes
   out empty ([shortcuts.md](shortcuts.md)). Delete Save steps history and its file, `health-history-2026-12-22.txt`.
4. Make **Save photos year** again from its new description ([shortcuts.md](shortcuts.md)). Run it from 2026-01-01, then
   from 1 January of 2024 and of each earlier year. The file for 2025 is fine.
5. Build **Show photos** ([shortcuts.md](shortcuts.md)) and try its button on a day and on a trip.
6. Look at a day with `sleep`, `wake up` or the car on the Day tab, and see whether every word there makes sense. From
   February 2027 on, read the first stars about sleep, the car and screen time, which need a month or two of saves.

## Ideas for later, best first

Chosen because they need no daily effort and Apple doesn't offer them. The order comes from research on 23 December 2026
into web apps, apps that log a life by themselves, and travel and diary apps.

**Looking back:**

- **A line below each month** in the diary that says what its page would say about the year: trips, most steps, days away.
- **Last here:** when and how often before, below each stop of a day.
- **Share a trip or a year as a picture,** without home, exact places and notes.

**Easier to use:**

- **Offer to undo** after a note, a name or a mark was taken away.
- **Load the charts only for Trends.** They are half of the first file.

**More to find out:**

- **Sleep over the weeks:** when the person goes to sleep and gets up, from the words `sleep` and `wake up`, which the Day
  tab already shows for single days. Where a word is missing, hour-by-hour screen time could tell when the phone went
  quiet. Timing only, never sleep quality.
- **How I walk:** walking speed and step length over months. Needs two more measures in the steps shortcut.
- **Mood by place:** needs a shortcut that asks for a mood with one tap.
- **Workdays:** when they begin and end, and the way home. Needs Arrive and Leave at home and at work.

**Turned down by the owner** on 23 December 2026: anything about the weather, which everyone can look up, and about the
calendar, which they hardly use. The app still shows both for anyone whose files have them.

**Better not:** streaks and daily reminders, texts written by AI, words that cheer or judge, and maps that need the position
all day. Research and reviews of other apps speak against each of them.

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
- On a very first visit, before the app has a copy of its own, a part that wasn't opened yet can't be loaded any more once
  a new version is published. The Map did that in a test. The app then says so and offers to open again.
- In Safari's engine on a laptop, a new version took over by itself right after a page load, in one of eight tries, instead
  of waiting for a tap on Update. The page loaded again and showed the new version. A note that was open is kept.
- After the app was closed or updated, a swipe back does nothing on a page that was open before. Its Back button works.
- What made a day different only knows the days in Traces. A return is "last on" the last day with a save or a photo there,
  so a visit without either is missed.
- A day on which the phone wasn't used at all counts as missing screen time until the next day of use, and "least screen
  time" leaves it out. The file of such a day holds no app, and only apps are kept.
- On this day can show the same day on several dates of one week, when that week has only one day with something to tell.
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
