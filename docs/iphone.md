# What an iPhone allows

Checked on 16 December 2026 for iOS 26 to 27.3, and again on 24 December. **Apple** means Apple or the maker of the tool says so. **Reported**
means other people wrote about it. **Tested** means it was tried with this app on a real iPhone.

## Web pages

| Fact | What it means here | How sure |
|---|---|---|
| A page can't open iCloud Drive by itself or remember a folder | The person picks the folder for every refresh | [Not supported](https://caniuse.com/native-filesystem-api) up to 27.3, and Safari's makers [oppose it](https://github.com/WebKit/standards-positions/issues/28) |
| A page can ask for a whole folder | **Load** reads all files in one go | **Tested** on 17 December 2026. Supported [since iOS 18.4](https://caniuse.com/input-file-directory) |
| The page gets a copy from the moment of picking | Newer files need a new pick | [Safari's source code](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm) |
| Safari deletes a site's data after 7 days of using Safari without a visit there. Apps on the Home Screen are exempt | Add the app to the Home Screen. In Safari on an iPhone, the Data tab says so | [Apple](https://webkit.org/tracking-prevention/), whose engineers would call a loss there [a serious bug](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/) |
| When space runs out, iOS can clear the storage of a page that never asked to keep it. An app on the Home Screen may keep it when it asks | The app asks on every load that reads a file (`persist` in `src/data/db.ts`), but doesn't look at the answer | [Apple](https://webkit.org/blog/14403/updates-to-storage-policy/). [One app](https://github.com/sisyphuslabs/doriterm/issues/2759) that didn't ask lost everything in November 2026. Why isn't proven |
| Deleting the app from the Home Screen deletes everything in it, names and notes too | Save a backup before that | [Reported](https://daftplug.com/blog/progressive-web-app-pwa/uninstall-pwa-iphone-android/). Apple doesn't say |
| iCloud Backup holds what Home Screen apps store | A new iPhone made from a backup may have it all. It is also a second copy at Apple | [Reported](https://www.kryogenix.org/days/2024/09/17/on-ios-home-screen-web-apps-are-part-of-your-icloud-backup/) once, in 2024 |
| An app on the Home Screen has no reload button, and a new version waits until the old one was closed | The app has an Update button of its own | **Seen** by the owner on 23 December 2026. That a version waits is [how it works everywhere](https://web.dev/articles/service-worker-lifecycle) |
| Swiping back from the left edge works in a Home Screen app, but only through entries in the browser's history | Every page that is opened from another one adds an entry (`src/ui/wayBack.ts`) | **Tested** by the owner on 24 December 2026, after [others](https://github.com/coder/coder/pull/31299) in Safari 27.0.1. iOS [skips entries](https://bugs.webkit.org/show_bug.cgi?id=248303) that no tap caused |
| Code can't make the phone tick. Only a finger on a real switch does | No haptics for buttons | [Closed](https://github.com/WebKit/WebKit/pull/65327) in iOS 26.5 |
| An app on the Home Screen has its own storage, separate from Safari | Load the folder again after adding it | [Apple](https://webkit.org/tracking-prevention/) |
| A web page can hand a file to the share menu, where Save to Files puts it in iCloud Drive | The backup of names and notes | **Tested** on 21 December 2026. [Documented](https://web.dev/articles/web-share) for Safari, from iOS 15 by [reports](https://bugs.webkit.org/show_bug.cgi?id=198606) |
| Files can still be in the cloud and not on the phone | The setup steps ask for **Keep Downloaded** | Not documented. Safari [copies the whole folder](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm) and hands over nothing if that fails. It [leaves out hidden files](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/html/DirectoryFileListCreator.cpp), so the older stand-ins named `.name.icloud` never reach the app |
| An empty folder gives the page nothing, not even a word | The app can't answer | [Safari's source code](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/html/FileInputType.cpp), and seen in its engine on Windows |
| A picked file brings the moment of its last change | Loading skips files that haven't changed | [Safari's source code](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/fileapi/File.cpp). On the iPhone, a second load has to say that files had not changed |

## Shortcuts

| Fact | What it means here | How sure |
|---|---|---|
| Twenty triggers can run without asking, among them Time of Day, Arrive, Leave, Charger, Do Not Disturb and Bluetooth | Shortcuts can save by themselves | [Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios) |
| **Health can't be read from 10 minutes after locking until the next unlock** | Steps are saved by hand, from the Data tab, never at a fixed time | [Apple](https://support.apple.com/guide/security/sec88be9900f/web) |
| A link can run a shortcut by its name and hand it text: `shortcuts://run-shortcut` | The Data tab's buttons run Save steps, Save steps year after a long break, Save screen time for a missing day, and Save photo places after a missed Sunday. One opens Save places. A day and a trip have one that runs Show photos. Others [started a shortcut](https://github.com/blackpenguin-labs/liam-e/issues/358) from an installed web app this way | **Tested** by the owner on 24 December 2026 with Run Save steps. [Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios) describes it for iOS 27 |
| The page isn't told when a shortcut is done, and it can't see the new file | After a tap on such a button, its row says to load the Traces folder | **Seen** by the owner on 24 December 2026: back from Shortcuts, the steps were still missing |
| A locked iPhone can't show permission questions, so the shortcut just stops | Run every shortcut once by hand | [Reported](https://note.com/corestudio/n/nc13765a3c47e?hl=en) |
| iOS 27 has a switch for each shortcut named Allow Running When Locked | It is part of the setup steps | [Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios) |
| On iOS 27 a trigger has switches of its own. Automation has to be on, and Confirm Before Run off | The first place to look when a shortcut doesn't run by itself | [Reported](https://www.fwrdsms.com/blog/shortcuts-automation-not-running-when-locked). Triggers made by hand come right, those of a shared or synced shortcut come [switched off](https://support.apple.com/guide/shortcuts/intro-to-automation-shortcuts-apd690170742/ios) |
| Shortcuts come along to another iPhone through iCloud, but whatever runs by itself arrives turned off | On a new iPhone nothing is saved until someone turns it on ([shortcuts.md](shortcuts.md)) | [Apple](https://support.apple.com/guide/shortcuts/intro-to-automation-shortcuts-apd690170742/ios) |
| Location works from a locked phone | Places are saved at fixed times | [Reported](https://note.com/corestudio/n/nc13765a3c47e?hl=en) on iOS 27.0. **Tested** on 31 December 2026 with Save places |
| A shortcut can append to a file whose name it makes from the date, one save per line | One places file per month | **Tested** on 18 December 2026 |
| Switching Do Not Disturb from another shortcut also starts its trigger | Sleep mode and Wake up each leave two lines, seconds apart | **Tested** on 18 December 2026 |
| With Wi-Fi and mobile data off, a save still gets a position but no city | Nights offline still count, and the place's name comes from its other saves | **Tested** on 18 December 2026, without Airplane Mode. The position matched the save before, so it may be the last known one |
| Files can be saved to iCloud Drive from a locked phone | Everything that runs at a fixed time depends on it | **Tested** on 31 December 2026: Save places adds its line while the iPhone is locked. Before that it was reported to work in [2023](https://talk.macpowerusers.com/t/shortcut-wont-run-unless-iphone-is-unlocked/34878) and [2024](https://talk.automators.fm/t/how-run-file-actions-while-phone-is-locked/17646), and to fail on [iOS 14](https://macmost.com/run-personal-automation-shortcuts-automatically-in-ios-14.html). How to see it in a minute is in [shortcuts.md](shortcuts.md), under Save places |
| "Get App & Website Activity" gives the time per app | Screen time works without another app | [Apple](https://support.apple.com/en-us/125148), since iOS 26. **Tested** on 22 December 2026 |
| It can also return a single hour, also 24 times in a loop | Save screen time works hour by hour | **Tested** on 22 December 2026: a loop over the hours 0 to 23 wrote a correct file |
| Find Health Samples needs its unit set. Left without one, it found nothing | Every search in Save steps sets its unit | **Tested** on 22 December 2026 |
| A date handed from an If into the date filter of Find Health Samples found nothing. Fixed "in the last 7 days" and "in the last 60 days" worked. "In the last 20 years" ran for over 2 minutes and then failed with "A problem occurred" | Save steps searches the last 60 days, and Save steps year one calendar year at a time | **Tested** on 22 December 2026 |
| A date made inside a shortcut, from a year typed when it asks, works in the date filter of Find Health Samples. The date that found nothing came out of an If | Save steps year asks for the year and searches from 1 January of it to 1 January of the next | **Tested** on 22 December 2026. The search starts at midnight, not at noon as a forum said: the file has a sample from the morning of 1 January |
| Grouped by day, each day carries the time of its first sample, such as 9:16, not midnight. The first day of "the last 60 days" began hours before the moment 60 days earlier, so the search seems to start at midnight | The app reads only the date. It still drops a file's first day, which an overlapping file has | **Tested** on 22 December 2026 |
| Find Photos, with a repeat over the photos, gives the date and position of each. A photo without a location leaves its position empty | Save photo places needs no If, and the app takes such photos as normal | **Tested** on 23 December 2026. A year with fewer than a thousand photos took long, but finished. On 24 December, another year ran for about an hour and then ended with an error |
| Append to Text File works inside a repeat, so each photo is saved at once | Save photos year loses nothing when it stops, and goes on from the day it reached | **Seen** on 25 December 2026: the shortcut had written files for two start days this way. Whether they are complete wasn't checked |
| Ask for Input can come with an answer that is already filled in and can be changed | Save photos year offers the day one year later as its last day, so that question can be skipped without an If | [Apple](https://support.apple.com/guide/shortcuts/apd68b5c9161/ios). Not tried yet with a date from an earlier step |
| A laptop with Windows can read the photos over a cable, sorted into months such as `202411_a`. [Apple](https://support.apple.com/en-us/120267) names the app Apple Devices for that, and says that originals have to be on the iPhone | [photos-from-iphone.cs](../scripts/photos-from-iphone.cs) writes down when and where all of them were taken | **Tested** on 25 December 2026. For a year that the shortcut had saved as well, each photo stood there at the same second and the same place. Each file has to be read to its end, or the iPhone refuses the ones after it, and only one program can look at a time |
| Find Photos can leave out videos, with Media Type is Image | Save photos year looks up photos only, because fetching a video may take long | [Reported](https://www.cleverfiles.com/howto/sort-videos-by-size-on-iphone.html) for finding videos. Not tried yet |
| Siri builds a shortcut from a description, but gets loops with variables wrong | Describe each hour from the day itself, and combine the repeat's results | **Tested** on 22 December 2026: twice it used the day for every hour and combined an empty list, and once numbered the hours 1 to 24 |
| Siri builds a new shortcut from a description, and can change one that exists | Change a copy, and keep what works until the copy does too ([shortcuts.md](shortcuts.md)) | Building was seen on 18 and 22 December 2026. Changing is described by [Apple](https://support.apple.com/guide/shortcuts/create-a-custom-shortcut-apd84c576f8c/ios) and [MacRumors](https://www.macrumors.com/guide/ios-27-shortcuts/), and not tried yet |
| A search that follows another one can look through its result instead of everything. The action Nothing between them prevents that | The guide for Save steps puts it before the second and third search | [Apple](https://support.apple.com/guide/shortcuts/add-filter-parameters-apdbdab3433f/ios) |
| A shortcut that started by itself may be stopped after about 4 minutes. With the screen off and no cable, any of them gets slow | Long runs are started by hand, plugged in and with the screen on. After a trip with many photos, Save photo places could be too long | [Reported](https://talk.automators.fm/t/tip-running-shortcuts-consistently-for-a-long-time/19013) for iOS 26 and before |
| The action Open Photo, new in iOS 27, opens one photo in the Photos app | Show photos leads from a day to its pictures, and they stay in Photos | Listed by [Apple](https://support.apple.com/en-us/149045). Not tried yet, nor whether the pictures around it can be reached from there |
| The iPhone keeps about four weeks of screen time, and writes it in the phone's language. Turning Screen Time off deletes it | Start early, and expect other unit names | [Reported](https://getfinit.com/blog/export-screen-time-data), and the deleting [tried by others](https://getfinit.com/blog/turn-off-screen-time) on iOS 26 |
| Large amounts of data need a switch in Settings, Apps, Shortcuts, Advanced | May be needed for a run that saves a long history of steps | [Apple](https://support.apple.com/guide/shortcuts/adjust-privacy-settings-apd961a4fc65/ios) |

## Not available

- **Sleep** needs an Apple Watch ([Apple](https://support.apple.com/en-us/108906)). The Day tab shows only how long Sleep
  mode was on, from two words, `sleep` and `wake up`, that other shortcuts hand to Save places. It says nothing about the sleep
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
