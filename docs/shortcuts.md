# The shortcuts

How the shortcuts are made, so any of them can be made again. What their files contain is in [files.md](files.md).
The app's Data tab also has step-by-step guides under **Show me how**, for building them by hand.

## What each one does

| Shortcut | Saves | Runs | State on 22 December 2026 |
|---|---|---|---|
| Save places | One line per save in `places-yyyy-MM.txt` | 9:00, 15:00 and 21:00, charger on and off, Do Not Disturb on and off, Arrive and Leave, and when another shortcut hands it an event | Built with Siri. Correct lines by hand and from Do Not Disturb. The fixed times, the charger, Arrive and Leave and saving while locked aren't confirmed yet |
| Save screen time | The day before, hour by hour, in `screentime-yyyy-MM-dd.txt` | 11:00 every day, or a day the Data tab hands it | Built with Siri. A correct file when run by hand. The 11:00 run isn't confirmed yet |
| Save steps | Every day of the last 20 years in `health-all.txt` | By hand, from the Data tab's button or the Shortcuts app | An earlier version found nothing. This version isn't built or confirmed yet |
| Save photo places | `photos-yyyy-MM-dd.txt` | Once a week | Not built. Use the guide in the app |
| Save calendar | `calendar-yyyy-MM-dd.txt` | Every evening | Not built. Use the guide in the app |

The Data tab runs Save steps and Save screen time by their names, so they must be named exactly as above.

## Making one with Siri

On iOS 27, Siri makes a new shortcut from a description. Whether it can change one that exists isn't known, so start
from a new one.

1. Delete the old shortcut of the same name.
2. Give Siri the description below.
3. Check what Siri built (see below), or share the shortcut as a file and have it checked.
4. Run it once by hand and choose **Always Allow** when asked. A shortcut that starts by itself can't ask.
5. For one that runs by itself, open it, tap **ⓘ**, and under **Privacy** turn on **Allow Running When Locked**.

### What Siri got wrong before, and what to check

These all happened on 22 December 2026, and the descriptions below are written to avoid them:

- **A Health search without a unit finds nothing.** Every Find Health Samples needs its unit: count for steps and
  stairs, km for distance.
- **A date handed from an If into a Health search's date filter finds nothing.** Save steps therefore uses a fixed
  "in the last 20 years". So far only "in the last 7 days" was tried, and it found the steps.
- **Lines collected in a variable were never saved.** Twice the final Combine took an empty list instead. Combining the
  results of a repeat, or writing one text with everything in it, works.
- **Hours numbered 1 to 24.** A repeat over the numbers 0 to 23 gives the right ones.
- **A variable meant to move from hour to hour wasn't used,** so every hour was midnight to 1:00. Working each hour out
  from the day itself works.

## Save places

```text
Create a shortcut named "Save places". It can receive text from other shortcuts, and if it gets no input, it continues without asking. First get my current location, the battery level, whether the iPhone is connected to a charger, and the current Focus. Then make one line of text in exactly this form: the current date in ISO 8601 format with the time, " | ", the latitude, " | ", the longitude, " | ", the city, " | battery ", the battery level, " | charger ", whether it is connected to a charger, " | focus ", the name of the current Focus, " | event ", and the shortcut input. Append this line as a new line to the text file named "places-" followed by the current year and month as yyyy-MM and ".txt", such as "places-2026-12.txt", in the folder "Traces" in iCloud Drive, and create the file if it doesn't exist. Run it by itself, without asking and without a notification: every day at 9:00, 15:00 and 21:00; when my iPhone is connected to a charger and when it is disconnected; and when Do Not Disturb turns on and when it turns off. Do nothing else: no questions, no notifications, and don't show the result.
```

Check that the month is written `yyyy-MM`, with a capital MM. A small mm means minutes and starts a new file every
minute. The app's own guide builds a simpler Save places, with other times and fewer details; the description here is
the one in use.

**Arrive and Leave, by hand.** Siri sets a place to wherever the phone is when the shortcut is made, so add them
yourself: open Save places, tap **Edit**, then **Automation**, then **Arrive**, choose the place by its address, and
set it to run without asking. Do the same with **Leave**. Add the places where weekly journeys start and end, such as
home and work in both cities.

**Events from other shortcuts.** Any other shortcut or automation can hand Save places a word, which lands after
`event` in the line. For example, for a Bluetooth device:

```text
Create a shortcut named "Car connected" that runs the shortcut "Save places" with the text "Car connected" as its input. Run it by itself, without asking and without a notification, when my iPhone connects to the Bluetooth device "<name of the device>". Do nothing else.
```

The same works for disconnecting, Airplane Mode, a stopped alarm, or a sleep and wake-up routine. A shortcut that
turns off Airplane Mode should wait about 20 seconds before it runs Save places, so the phone has a connection to look
up the city again.

## Save screen time

```text
Create a shortcut named "Save screen time" with exactly these steps, in this order:
1. Receive text as input, from other shortcuts or from a link. If there is no input, continue.
2. If the input is a date written as yyyy-MM-dd, get the date from the input, then get the start of that day. Otherwise, subtract 1 day from the current date, then get the start of that day.
3. Format the If result as yyyy-MM-dd.
4. Make a text with the numbers 0 to 23, one per line, and split it by new lines.
5. Repeat with each item in the split text. Inside the repeat, do these steps:
   a. Add Repeat Item hours to the If result, and set a variable named "hour start" to it.
   b. Add 1 hour to "hour start", and set a variable named "hour end" to it.
   c. Get the App & Website Activity for apps only, between "hour start" and "hour end".
   d. Make a text with "hour " and the Repeat Item on the first line, and that activity below it, one app per line. This text is the last step inside the repeat.
6. After the repeat, combine the Repeat Results with new lines.
7. Save the combined text as a file named "screentime-", then the formatted date from step 3, then ".txt", in the folder "Traces" in iCloud Drive, without asking where to save, and replace the file if it already exists.
Run it by itself every day at 11:00, without asking and without a notification, also when the iPhone is locked. Do nothing else: no questions, no notifications, and don't show the result.
```

Check that the automation repeats every day, and that the file lists `hour 0` to `hour 23`.

## Save steps

```text
Create a shortcut named "Save steps" with exactly these steps, in this order:
1. Find my Health samples of the type Steps with a start date in the last 20 years, grouped by day, without filling in missing days, with the unit set to count. Get the start dates of all these samples and format them as ISO 8601 with the time. Then get the values of all these samples.
2. Do the same for Walking + Running Distance, with the unit set to km.
3. Do the same for Flights Climbed, with the unit set to count.
4. Format the current date as ISO 8601 with the time.
5. Make one text, without any loop, with these lines in this order: "saved " and the formatted current date; "steps"; the formatted start dates of the steps; the values of the steps; "distance km"; the formatted start dates of the distance; the values of the distance; "floors"; the formatted start dates of the flights climbed; the values of the flights climbed.
6. Save the text as a file named "health-all.txt" in the folder "Traces" in iCloud Drive, without asking where to save, and replace the file if it already exists.
Don't add any automation: I will run it myself. Do nothing else: no questions, no notifications, and don't show the result.
```

Check that each of the three searches shows its unit: count, km and count. If the first run stops because of the
amount of data, turn on **Settings › Apps › Shortcuts › Advanced › Allow Sharing Large Amounts of Data**.
