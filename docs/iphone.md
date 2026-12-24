# What an iPhone allows

Checked on 16 December 2026 for iOS 26 to 27.3. **Apple** means Apple or the maker of the tool says so. **Reported**
means other people wrote about it. **Tested** means it was tried with this app on a real iPhone.

## Web pages

| Fact | What it means here | How sure |
|---|---|---|
| A page can't open iCloud Drive by itself or remember a folder | The person picks the folder for every refresh | [Not supported](https://caniuse.com/native-filesystem-api) up to 27.3, and Safari's makers [oppose it](https://github.com/WebKit/standards-positions/issues/28) |
| A page can ask for a whole folder | **Load** reads all files in one go | **Tested** on 17 December 2026. Supported [since iOS 18.4](https://caniuse.com/input-file-directory) |
| The page gets a copy from the moment of picking | Newer files need a new pick | [Safari's source code](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm) |
| Safari deletes a site's data after 7 days without a visit. Apps on the Home Screen are exempt | Add the app to the Home Screen | [Apple](https://webkit.org/tracking-prevention/) |
| An app on the Home Screen has no reload button, and a new version waits until the old one was closed | The app has an Update button of its own | **Seen** by the owner on 23 December 2026. That a version waits is [how it works everywhere](https://web.dev/articles/service-worker-lifecycle) |
| Swiping back from the left edge works in a Home Screen app, but only through entries in the browser's history | Every page that is opened from another one adds an entry (`src/ui/wayBack.ts`) | **Tested** by the owner on 24 December 2026, after [others](https://github.com/coder/coder/pull/31299) in Safari 27.0.1. iOS [skips entries](https://bugs.webkit.org/show_bug.cgi?id=248303) that no tap caused |
| Code can't make the phone tick. Only a finger on a real switch does | No haptics for buttons | [Closed](https://github.com/WebKit/WebKit/pull/65327) in iOS 26.5 |
| An app on the Home Screen has its own storage, separate from Safari | Load the folder again after adding it | [Apple](https://webkit.org/tracking-prevention/) |
| A web page can hand a file to the share menu, where Save to Files puts it in iCloud Drive | The backup of names and notes | **Tested** on 21 December 2026. [Documented](https://web.dev/articles/web-share) for Safari, from iOS 15 by [reports](https://bugs.webkit.org/show_bug.cgi?id=198606) |
| Files can still be in the cloud and not on the phone | The setup steps ask for **Keep Downloaded** | Not documented. The app also recognizes the older stand-ins named `.name.icloud` |

## Shortcuts

| Fact | What it means here | How sure |
|---|---|---|
| Most triggers can run without asking | Shortcuts can save by themselves | [Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios) |
| **Health can't be read from 10 minutes after locking until the next unlock** | Steps are saved by hand, from the Data tab, never at a fixed time | [Apple](https://support.apple.com/guide/security/sec88be9900f/web) |
| A link can run a shortcut by its name and hand it text: `shortcuts://run-shortcut` | The Data tab's buttons run Save steps, Save steps year after a long break, and Save screen time for a missing day. A day and a trip have one that runs Show photos. Others [started a shortcut](https://github.com/blackpenguin-labs/liam-e/issues/358) from an installed web app this way | **Tested** by the owner on 24 December 2026 with Run Save steps. [Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios) describes it for iOS 27 |
| The page isn't told when a shortcut is done, and it can't see the new file | After a tap on such a button, its row says to load the Traces folder | **Seen** by the owner on 24 December 2026: back from Shortcuts, the steps were still missing |
| A locked iPhone can't show permission questions, so the shortcut just stops | Run every shortcut once by hand | [Reported](https://note.com/corestudio/n/nc13765a3c47e?hl=en) |
| iOS 27 has a switch for each shortcut named Allow Running When Locked | It is part of the setup steps | [Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios) |
| Location works from a locked phone | Places are saved at fixed times | [Reported](https://note.com/corestudio/n/nc13765a3c47e?hl=en) on iOS 27.0 |
| A shortcut can append to a file whose name it makes from the date, one save per line | One places file per month | **Tested** on 18 December 2026 |
| Switching Do Not Disturb from another shortcut also starts its trigger | Sleep mode and Wake up each leave two lines, seconds apart | **Tested** on 18 December 2026 |
| With Wi-Fi and mobile data off, a save still gets a position but no city | Nights offline still count, and the place's name comes from its other saves | **Tested** on 18 December 2026, without Airplane Mode. The position matched the save before, so it may be the last known one |
| Files can be saved to iCloud Drive from a locked phone | Everything that runs at a fixed time depends on it | Reported only in [2023](https://talk.macpowerusers.com/t/shortcut-wont-run-unless-iphone-is-unlocked/34878) and [2024](https://talk.automators.fm/t/how-run-file-actions-while-phone-is-locked/17646) |
| "Get App & Website Activity" gives the time per app | Screen time works without another app | [Apple](https://support.apple.com/en-us/125148), since iOS 26. **Tested** on 22 December 2026 |
| It can also return a single hour, also 24 times in a loop | Save screen time works hour by hour | **Tested** on 22 December 2026: a loop over the hours 0 to 23 wrote a correct file |
| Find Health Samples needs its unit set. Left without one, it found nothing | Every search in Save steps sets its unit | **Tested** on 22 December 2026 |
| A date handed from an If into the date filter of Find Health Samples found nothing. Fixed "in the last 7 days" and "in the last 60 days" worked. "In the last 20 years" ran for over 2 minutes and then failed with "A problem occurred" | Save steps searches the last 60 days, and Save steps year one calendar year at a time | **Tested** on 22 December 2026 |
| A date made inside a shortcut, from a year typed when it asks, works in the date filter of Find Health Samples. The date that found nothing came out of an If | Save steps year asks for the year and searches from 1 January of it to 1 January of the next | **Tested** on 22 December 2026. The search starts at midnight, not at noon as a forum said: the file has a sample from the morning of 1 January |
| Grouped by day, each day carries the time of its first sample, such as 9:16, not midnight. The first day of "the last 60 days" began hours before the moment 60 days earlier, so the search seems to start at midnight | The app reads only the date. It still drops a file's first day, which an overlapping file has | **Tested** on 22 December 2026 |
| Find Photos, with a repeat over the photos, gives the date and position of each. A photo without a location leaves its position empty | Save photo places needs no If, and the app takes such photos as normal | **Tested** on 23 December 2026. A year with fewer than a thousand photos took long, but finished. On 24 December, another year ran for about an hour and then ended with an error |
| Append to Text File works inside a repeat, so each photo is saved at once | Save photos year loses nothing when it stops, and goes on from the day it reached | Not tried yet inside a repeat. One line per run works, as in Save places |
| Find Photos can leave out videos, with Media Type is Image | Save photos year looks up photos only, because fetching a video may take long | [Reported](https://www.cleverfiles.com/howto/sort-videos-by-size-on-iphone.html) for finding videos. Not tried yet |
| Siri builds a shortcut from a description, but gets loops with variables wrong | Describe each hour from the day itself, and combine the repeat's results | **Tested** on 22 December 2026: twice it used the day for every hour and combined an empty list, and once numbered the hours 1 to 24 |
| Siri builds a new shortcut from a description. Whether it can change one that exists isn't known | Delete the old shortcut first, then describe it again ([shortcuts.md](shortcuts.md)) | Seen on 18 and 22 December 2026 |
| The action Open Photo, new in iOS 27, opens one photo in the Photos app | Show photos leads from a day to its pictures, and they stay in Photos | Listed by [9to5Mac](https://9to5mac.com/2026/09/29/ios-27s-shortcuts-app-adds-35-new-improved-actions-heres-whats-new/) and [MacRumors](https://www.macrumors.com/guide/ios-27-shortcuts/). Not tried yet, nor whether the pictures around it can be reached from there |
| The iPhone keeps about four weeks of screen time, and writes it in the phone's language | Start early, and expect other unit names | [Reported](https://getfinit.com/blog/export-screen-time-data) |
| Large amounts of data need a switch in Settings, Apps, Shortcuts, Advanced | May be needed for a run that saves a long history of steps | [Apple](https://support.apple.com/guide/shortcuts/adjust-privacy-settings-apd961a4fc65/ios) |

## Not available

- **Sleep** needs an Apple Watch ([Apple](https://support.apple.com/en-us/108906)). What the Day tab shows as sleep is the
  time between two words, `sleep` and `wake up`, that other shortcuts hand to Save places. It says nothing about the sleep
  itself.
- **Heart rate, blood oxygen and cardio fitness** need a watch or another wearable
  ([Sahha](https://sahha.ai/blog/apple-health-without-apple-watch/)).
- **Mood entries in Health** can't be read by Shortcuts ([reported](https://github.com/huw/Emocore/pull/11)).

## Good to know

- **iCloud Drive isn't end-to-end encrypted** unless Advanced Data Protection is on
  ([Apple](https://support.apple.com/en-us/102651)). Health data in iCloud always is, so saving it to a file there
  lowers its protection.
- **Steps run low.** Two studies found iPhones 12% and 21.5% under the real number, probably because people put the
  phone down ([JMIR](https://doi.org/10.2196/10418),
  [Journal of Sports Sciences](https://doi.org/10.1080/02640414.2017.1409855)).
- **Apple's Health app** covers heart, sleep, fitness and vitals since iOS 27.3. Its announcement mentions no places,
  calendar, photos or app use ([Apple](https://www.apple.com/newsroom/2026/12/the-redesigned-apple-health-app-is-now-available/)).
  That is the gap this app fills.
