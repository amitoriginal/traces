# The shortcuts

How the shortcuts are made, so any of them can be made again. What their files contain is in [files.md](files.md).
The page **Shortcuts** behind the app's Data tab starts with **When each shortcut runs**, and then has a guide for each of them:
the steps for building it by hand and, for all but Save calendar, a button that copies its description for Siri. That list is `RUNS` in
`src/ui/shortcuts.ts`. A test compares it with the table below and with the guides, so change all three together.

The descriptions for Siri are files of their own in [src/siri](../src/siri), one for each shortcut except Save calendar and named after it. The app copies
what stands in them, so there is no second copy to keep up to date.

## What each one does

| Shortcut | Saves | Runs | State on 24 December 2026 |
|---|---|---|---|
| Save places | One line per save in `places-yyyy-MM.txt` | Several times a day, and when you arrive or leave: 9:00, 12:30, 15:00, 19:30 and 21:30, charger on and off, Do Not Disturb on and off, Arrive and Leave, and when another shortcut hands it an event | Built with Siri. Correct lines by hand and from Do Not Disturb, and it saves while the iPhone is locked. On 31 December all its steps were checked. The file its owner shared had no Arrive and Leave, and nobody has looked at each of its times |
| Save screen time | The day before, hour by hour, in `screentime-yyyy-MM-dd.txt` | Every morning at 11:00, or for a day the Data tab hands it | Built with Siri. A correct file when run by hand. The 11:00 run isn't confirmed yet |
| Save steps | The last 60 days in `health-yyyy-MM-dd.txt`, a new file on each run | About once a week, when the Data tab asks, from its button or in the Shortcuts app | Built with Siri on 22 December. A correct file when run by hand and from the Data tab. A 20-year version ran for over 2 minutes, then failed |
| Save steps year | One calendar year, asked for when it runs, in `health-yyyy.txt` | Once for each year you want to see, and when the Data tab asks after a long break, which is one of more than two months | Built with Siri on 22 December. A correct file for 2025 |
| Save photo places | Date and position of the photos of the last 14 days in `photos-yyyy-MM-dd.txt` | Every Sunday morning at 11:30 | Built with Siri on 23 December. A correct file when run by hand. On 25 December all its steps were checked, and its time is right. The Sunday run isn't confirmed yet |
| Save photos year | The same from a day that you type, for one year or up to another day, saved photo by photo in `photos-from-yyyy-MM-dd.txt` | Once for each year you want to see, and after two weeks without Save photo places | The first version, built with Siri on 23 December, wrote a correct file for 2025, but failed for 2026 after about an hour. The second one, which saves each photo at once, had written files for two start days in 2026 by 25 December. The one below also asks for the last day and isn't built |
| Save calendar | `calendar-yyyy-MM-dd.txt` | Every evening, if you use the calendar | Not built. Use the guide in the app |
| Show photos | Nothing. It opens Photos at the first picture of a day | When you tap the number of photos on a day or a trip | Not built yet |

The app runs Save steps, Save steps year, Save screen time, Save photo places and Show photos by their names, and opens Save
places, so they must be named exactly as above.

## Making one with Siri

On iOS 27, Shortcuts makes a new shortcut from a description.

1. If there is an old one of the same name, rename it, such as to "Save places old". It stays until the new one works.
2. In Traces, open **Data › Shortcuts** and the guide of the shortcut, and tap **Copy**. In Shortcuts, tap **+** and paste it into the
   field that asks what the shortcut should do.
3. Check what Siri built (see below), or share the shortcut as a file and have it checked.
4. Run it once by hand and choose **Always Allow** when asked. A shortcut that starts by itself can't ask.
5. For one that runs by itself, tap the arrow next to when it runs. **Automation** has to be on, and **Confirm Before
   Run** off if it is there. Then tap **ⓘ**, and under **Privacy** turn on **Allow Running When Locked**.
6. Look at its file, and then delete the old one. Otherwise both save.

To change one that works, duplicate it, open the copy and describe only the change. The copy may also run by itself like its
original, so remove that until it takes its place. Nobody has tried this here yet.

### What Siri got wrong before, and what to check

These all happened on 22 and 24 December 2026, and the descriptions are written to avoid them:

- **A Health search without a unit finds nothing.** Every Find Health Samples needs its unit: count for steps and
  stairs, km for distance.
- **A date handed from an If into a Health search's date filter finds nothing.** "In the last 7 days" found the
  steps, and so did dates made from a year typed when Save steps year asks, so the trouble was the If.
- **A search over 20 years ran for over 2 minutes and then failed** with "A problem occurred". The steps shortcuts
  search 60 days or one calendar year instead.
- **An hour of work was lost at its end.** Save photos year looked up a year of photos one by one and saved only after the
  last one, so an error on the way left nothing. A long shortcut saves as it goes, and can go on from where it stopped.
- **A search whose type didn't fit its unit.** Running Save steps asked to select a unit for the distance search and
  offered only count. Check each search: Steps and Flights Climbed with count, Walking + Running Distance with km.
- **The same description doesn't give the same shortcut.** A 12-month version of Save steps, since dropped, differed
  only in its range and file name, yet Siri left its dates under distance km empty, so Traces skipped the distance.
  Once one shortcut works, a copy of it is safer than a new description.
- **Lines collected in a variable were never saved.** Twice the final Combine took an empty list instead. Combining the
  results of a repeat, or writing one text with everything in it, works.
- **Hours numbered 1 to 24.** A repeat over the numbers 0 to 23 gives the right ones.
- **A variable meant to move from hour to hour wasn't used,** so every hour was midnight to 1:00. Working each hour out
  from the day itself works.

## On a new iPhone

1. Open Traces in Safari and add it to the Home Screen, before anything is loaded. In Safari alone everything goes after a week
   without a visit, and the app on the Home Screen has a storage of its own anyway.
2. Load the Traces folder. Everything comes back, with the names and notes of the last backup.
3. The shortcuts come along through iCloud, but [whatever runs by itself arrives turned
   off](https://support.apple.com/guide/shortcuts/intro-to-automation-shortcuts-apd690170742/ios). Turn it on for Save places
   first, because no shortcut can save a missed place later, then for Save screen time and Save photo places. Check the switches in
   step 5 above, and run each of them once by hand, so it can ask for its permissions.

## Save places

**[The description for Siri](../src/siri/save-places.txt)**

Check that the month is written `yyyy-MM`, with a capital MM. A small mm means minutes and starts a new file every
minute. The app's own guide builds a simpler Save places, with fewer details; the description here is the one in use.

**To see whether it works on a locked iPhone,** lock the iPhone, plug it in, wait ten seconds and unplug it. The file of this month then ends
with two lines from that minute. Without a charger, set one of its times to two minutes from now and lock the iPhone until then. If the lines
are missing, look at the three switches in step 5 above.

**Arrive and Leave, by hand.** Siri sets a place to wherever the phone is when the shortcut is made, so add them
yourself: open Save places, tap **Edit**, then **Automation**, then **Arrive**, choose the place by its address, and
set it to run without asking. Do the same with **Leave**. Add the places where weekly journeys start and end, such as
home and work in both cities.

Set the circle on the map to 100 meters for both, the smallest that Shortcuts allows, as its owner saw on 31 December 2026. Traces counts
saves within 200 meters as one place, and Leave only runs once the phone is outside the circle, so a larger one brings saves that look
like another place. If Arrive doesn't run every time, try 150. How well 100 works hasn't been seen on an iPhone yet.

Leave **Get Current Location** in Save places at **Nearest Hundred Meters**, as the owner decided on the same day. It is quick and exact enough
for places that are 200 meters wide. Nearest Ten Meters waits longer for the position, which can fail inside a building. It is
worth a try only if Leave often shows as a place of its own.

Traces doesn't need to know which of the two it was. The first save at a place is when someone came, and the last one when they
left. Leave can run a little late, though. Up to 200 meters away its save still counts as the place. Further off it shows as a place
of its own, and giving that one the same name joins the two, up to 500 meters apart.

**Events from other shortcuts.** Any other shortcut or automation can hand Save places a word, which lands after
`event` in the line. For example, for a Bluetooth device:

```text
Create a shortcut named "Car connected" that runs the shortcut "Save places" with the text "Car connected" as its input. Run it by itself, without asking and without a notification, when my iPhone connects to the Bluetooth device "<name of the device>". Do nothing else.
```

**A car needs two of these,** one for connecting and one for disconnecting, each with its own word. One automation can run for
both, but nobody has confirmed that it can tell the shortcut which of the two it was. By hand, under Automation: choose
**Bluetooth**, the device and only **Connected**, add a **Text** with `Car connected`, then **Run Shortcut** with Save places, and as its
**Input** choose the variable **Text**. Do the same for **Disconnected** with `Car disconnected`. Both also save the place, so the times
of leaving and arriving are exact.

The Day tab shows these words on its timeline. `sleep` and `wake up` show how long Sleep mode was on, and a pair such as
`Car connected` and `Car disconnected` becomes one ride ([files.md](files.md)). So keep each word short, and always the
same.

The same works for disconnecting, Airplane Mode, a stopped alarm, or a sleep and wake-up routine. A shortcut that
turns off Airplane Mode should wait about 20 seconds before it runs Save places, so the phone has a connection to look
up the city again.

## Save screen time

**[The description for Siri](../src/siri/save-screen-time.txt)**

Check that the automation repeats every day, and that the file lists `hour 0` to `hour 23`.

## Save steps and Save steps year

Two shortcuts, because one search over 20 years ran for over 2 minutes and then failed. Each run writes a file of
its own, or replaces the file of the same year, so no run loses days that only an older file holds.

**Save steps**, the last 60 days. Run it whenever the Data tab says your steps are behind.

**[The description for Siri](../src/siri/save-steps.txt)**

**Save steps year**, one calendar year at a time. It asks which year, then saves it from 1 January to 1 January of
the next year as `health-2025.txt` and so on. Run it once for each year, newest first, until a file comes out empty.
Keep it: after a break of more than two months, the Data tab runs it and names the years, oldest first. Run them in
that order: the Data tab only knows the newest saved day, so running this year first would hide a gap at the end of
last year.
A file named after its year alone keeps its first day, because its search starts at midnight on 1 January. It asks
for text rather than a number, so the name never becomes `health-2,025.txt`. Spaces around the year are fine.

**[The description for Siri](../src/siri/save-steps-year.txt)**

Check that each of the three searches shows its unit: count, km and count, and that Save steps year searches
between year start and year end. If a run stops because of the amount of data, turn on **Settings › Apps › Shortcuts ›
Advanced › Allow Sharing Large Amounts of Data**.

## Save photo places

When and where photos were taken, never the pictures. On days without a saved place, Traces takes a photo's place
instead, so this also fills in the past. It looks back 14 days every week, so one missed run loses nothing.

**[The description for Siri](../src/siri/save-photo-places.txt)**

It has no If for photos without a location, because extra steps are where Siri went wrong before. Those lines come out
with an empty position, which Traces takes as normal. Check that the search says **the last 14 days** and has no limit,
and that latitude and longitude come from the location of the Repeat Item. On its first run, allow all photos and choose
**Always Allow**.

### Old photos, from a laptop with Windows

This is the easiest way for the past, and the one that the owner chose on 25 December 2026. The iPhone hangs on a cable, and
[photos-from-iphone.cs](../scripts/photos-from-iphone.cs) writes down when and where each picture and video was taken, one file for
each year, such as `photos-2024.txt`. All years come in one go, at about 400 photos a minute. The pictures only pass through the
memory of the laptop and are stored nowhere.

1. On the iPhone, look under **Settings › your name › iCloud › Photos**. With **Optimize iPhone Storage**, some originals may
   be only in iCloud, and [a cable doesn't reach those](https://support.apple.com/en-us/120267).
2. Get **Apple Devices** from the Microsoft Store, connect the iPhone, unlock it and tap **Trust**. Close whatever else looks at
   its photos, because only one program can at a time.
3. In PowerShell, in the folder of this project, build the program. Windows has the compiler:

   ```powershell
   & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /platform:x64 "/out:$env:TEMP\photos-from-iphone.exe" scripts\photos-from-iphone.cs
   ```

4. Start it with a folder for the files, and with the first and the last day if not everything is wanted. The folder has to lie
   outside this project, because the project is public and the files are personal:

   ```powershell
   & "$env:TEMP\photos-from-iphone.exe" "D:\Old photos" 2010-01-01 2024-12-31
   ```

5. It begins with the newest month. If the cable comes off, start it again, and it goes on where it stopped. A video of more than
   150 MB is left out, unless another size stands behind the last day.
6. On icloud.com, put the `photos-` files into **iCloud Drive › Traces**, and load the folder in Traces. The folder `progress` stays on
   the laptop.

Leave out the days that Save photo places has saved already. They would do no harm, because a photo counts once, but there is no use
in having them twice.

### Old photos, with a shortcut

Without such a laptop, **Save photos year** does the same. The owner has the version of 24 December, which saves each photo at
once, and never built the one below, which also asks for the last day, because the cable was faster.
It asks for the first day and for the last one, and offers the day one year
later as the answer to the second question, so a tap on Done covers a whole year. It saves each photo at once, so nothing is
lost when it stops, and it leaves out videos, which may be what takes long.

**[The description for Siri](../src/siri/save-photos-year.txt)**

Check that the second question has the formatted date as its **Default Answer** (tap Show More), and that 1 day is added to
what it returns, so that the last day is included. Check that the search has Media Type is Image, sorts by Date Taken with
**Oldest First** and has no limit, that Append to Text File is the last step inside the repeat, and that nothing follows the
repeat. The order matters most: with the newest photos
first, a run that stopped would leave a gap that nobody sees.

To run it:

1. Try it with one day of last week first, typed for both questions. That is quick, and shows whether the file is right.
2. Plug in the iPhone, and set **Settings › Display & Brightness › Auto-Lock** to Never until it is done. It looks up the
   location of each photo one by one, so a year with many photos can take more than an hour.
3. Type the first day, such as 2026-01-01. For a whole year, tap Done at the second question. For a part of it, such as two
   or three months, type its last day there. Then keep Shortcuts open.
4. If it stops with an error, load the Traces folder. In **Loaded files**, tap **Photos** and look beside the file that begins with `photos-from-`: it
   says up to which day the file goes. The day in the row **Photos** itself is the newest one of all photo files. Without a day beside the file, its photos aren't in order. Run it again from that day. A photo that is saved twice counts once.
5. If it stops there again, the next picture in Photos may be the reason. Go on from the day after that picture, which skips
   the rest of its day.

A typed day starts at midnight, as Save steps year showed with the same step. Parts can be saved in any order. Where two of
them overlap, the photos are looked up twice, which only takes time, because each of them counts once.

The first version asked for a year and saved one file at the end. It wrote a correct file for 2025 on 23 December, after a
long run for fewer than a thousand photos. For 2026 it ran for about an hour on 24 December and then stopped with an
error, so nothing was saved. What the error said isn't known.

## Show photos

The way from a day in Traces to its pictures. The Day tab and a trip's page hand it the first moment of the day, with the
time zone, such as `2026-12-05T00:00:00+01:00`. It opens the Photos app at the first picture from then on. It saves
nothing, and no picture comes into Traces.

**[The description for Siri](../src/siri/show-photos.txt)**

Check that the search uses the date from step 2 and has a limit of 1 with the oldest first, and that the last action is
**Open Photo**, which is new in iOS 27. Then open a day with photos in the Day tab and tap the number of photos.
If Photos shows only that one picture and no others when swiping, the next try is a version that finds all photos of the
day and shows them with **Quick Look**.
