# Where the project stands

Last updated on 22 December 2026. Correct this file whenever something below changes.

The app is called Traces and lives at https://amitoriginal.github.io/traces/, last published on 22 December 2026.

## What works, and where it was checked

| Part | Checked on |
|---|---|
| Touch sizes, double-size text, contrast and automatic accessibility checks | A laptop, with simulated touch |
| Opening the live app, and loading a folder with the made-up files | An iPhone |
| The look of the glass design | An iPhone |
| The update with the Cities view, and opening it | An iPhone |
| Saving a backup of names and notes to the app's folder in iCloud Drive, through the share menu | An iPhone |
| Day, Map, Trends and Data, light and dark | A laptop, at iPhone size |
| Street map in 2D and 3D, also when it is slow, missing or altered | A laptop |
| The glass, the gliding highlight and the map that bends below it | A laptop, and Safari's engine on Windows, which draws no blur |
| Opening the published app without internet, with its data, maps and charts | A laptop |
| Reading made-up files in every format | Automatic tests |
| Cities: weeks in colors, two main cities and a third, journeys and stops, and choosing the home city | Automatic tests, and a laptop at iPhone size with made-up files |
| The welcome screen of a first visit with the privacy promises, the welcome above the made-up data, and About Traces at the end of the Data tab: the version, which is the time of the build, and the privacy card | A laptop at iPhone size, light and dark and with double text |
| The Data tab's catch-up line: steps that are behind and missing days of screen time, with a button that runs the shortcut from the right day | Automatic tests, and a laptop at iPhone size, light and dark and with double text |
| The day's map on a day with a journey: stops that would cover each other show as one, with how many more, and a tap zooms in | Automatic tests, and a laptop at iPhone size, light and dark and with double text, by touch and keyboard |
| Names and notes: kinds of places, notes, marked days, trip names, and the backup that brings them back | Automatic tests, and a laptop at iPhone size with made-up files, light and dark and with double text, with the share menu stood in for |

## Not tried on an iPhone yet

- **The buttons in the Data tab that run Save steps and Save screen time,** and the day they hand over. The link
  follows Apple's guide, but Safari may ask before it opens Shortcuts.
- **The five shortcuts,** and loading the files they save to iCloud Drive. Their steps come from Apple's guides and
  other people's reports, and nobody has built them from the app's instructions yet. Expect to correct some of them.
  Save places was built with Siri from a description instead, and on 18 December it wrote correct lines when run by
  hand. On the same day the monthly file, the Do Not Disturb trigger and a save without internet worked. Not confirmed
  yet: the fixed times, the charger, Arrive and Leave, saving while the phone is locked, and Airplane Mode.
- The app on the Home Screen, including opening it without internet.
- The street map, and how smoothly 3D and the bending glass on top of it run.
- Apple's screen reader VoiceOver, and the iPhone's own larger text setting.
- The hour-by-hour version of the screen time shortcut.
- A photo library with many thousands of places.
- **Bringing names and notes back** from a backup on the phone, after deleting the loaded data or on a new phone.
- **The move to Traces:** the new name and icon on the Home Screen, the renamed folder, and loading it at the new address.

## Next

1. Move to Traces on the iPhone: save a backup in the old app, rename the iCloud folder to Traces, check the folder in
   Save places, add the app again from its new address and load the folder.
2. Build **Save screen time** next, from a description for Siri as Save places was, because the iPhone keeps only
   about four weeks of screen time. It runs by itself at 11:00 and saves the day before. If a day goes missing, the
   Data tab offers to save it.
3. Build **Save steps** the same way. It runs by hand, from the Data tab's button, which starts it from the right day.
   The first run brings every step since the Health app began.
4. Load the first real files and correct the instructions where they were wrong.
5. Build the photos and calendar shortcuts, and run them once for past years.

## Ideas for later, best first

Chosen because they need no daily effort and Apple doesn't offer them.

- **My weather effect:** how rain and temperature change how much you walk. Compare within the same season.
- **Month and year in review:** totals, records, trips and firsts, with the number of days behind them.
- **Meetings and movement:** which kinds of workday keep you sitting.
- **How I walk:** walking speed and step length over months. Needs two more measures in the steps shortcut.
- **Likely sleep window:** when the phone goes quiet and wakes up. Timing only, never sleep quality. Needs
  hour-by-hour screen time.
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
- Hours at a kind of place count only between two saves there. A place with one save a day shows no hours.
- Text fits up to double size. Above that, which only the iPhone's largest accessibility sizes reach, some numbers and
  labels stick out of their cards.
