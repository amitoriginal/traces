# Why it is built this way

What was decided in December 2026, why, and what was turned down. Open a decision again when its reason no longer
holds.

## No other app gets the data

Apple's own Shortcuts app saves the files, iCloud Drive carries them, and this page reads them. iOS gives a
permission to an app and not to the script inside it. An app that runs your scripts would therefore hold the access
to your health data and photos, and that defeats the purpose of building your own.

The price is a few taps. Safari never lets a page keep access to a folder, so the folder is picked again for every
refresh ([iphone.md](iphone.md)).

Turned down:

- **Scripting and Scriptable**, free apps that run your own code. Fewer taps, but the app holds the permissions.
- **A native app.** It stops working after 7 days with a free account, or needs the paid program
  ([Apple](https://developer.apple.com/support/compare-memberships/)). The usual way to install one from Windows also
  removes access to Health ([AltStore](https://github.com/altstoreio/AltStore/pull/1762)).
- **A computer at home as a server.** It would have to stay awake.

## It shows what Apple's Health app doesn't

Step charts alone are no reason to open another app. The app therefore opens on the day replay, the diary and the map
come next, and the step charts sit under Trends. Before adding a chart, check whether Health already has it.

## React, ECharts, MapLibre and Dexie

- **React** instead of Angular. The charts and maps would look the same, but React has more examples for both. Angular's
  offline tool only gets security fixes, and React needs none
  ([Angular](https://angular.dev/ecosystem/service-workers)).
- **ECharts** for charts, **MapLibre** for maps, and **Dexie** to store data in the browser's own database. None of
  them needs an account or a server.

## The street map is online, and on unless someone turns it off

It uses [OpenFreeMap](https://openfreemap.org) with the colorful Liberty style, tilted into 3D close up.

- **Online,** because offline maps are downloaded per region. Someone who changes cities often would have to download
  each one first.
- **OpenFreeMap,** because it needs no key or account. It stores no IP addresses by default
  ([privacy policy](https://openfreemap.org/privacy/)). Still, each request names the app's own address, so its maker could
  tell that all of them come from this app. It is run on donations and could disappear. The app
  then falls back to its own country outlines.
- **Dark in dark mode, made here** (`atNight` in `src/map/night.ts`). Until 29 December 2026 the map stayed bright, because Liberty has
  no dark version. OpenFreeMap's own dark style was tried: its streets and names were faint, and it has no buildings in 3D. So Traces
  turns the colors of Liberty itself. The map service is asked for nothing else and doesn't learn which look someone uses. The names
  of cities, the 3D and everything else stay the same.
- **Blue-gray land, blue water and green parks,** as the owner chose from pictures on 30 December 2026. The first dark map kept the hues
  of the day, so its land was a dark brown. The owner found Apple Maps lighter, and its colors on the web were measured: land is a
  blue-gray much lighter than black, and streets are lighter than land. Two things are not as there. Apple's parks are a bright teal,
  and the app's green for places would be lost on it (2.1 to 1). And water is a clear blue, because a grayer one looked off to the owner. Now places,
  steps, screen time and photos stand out from land, parks and water by 3 to 1, and names by 4.5 to 1. A test measures both.
- **The map can stay light** while everything else is dark (**Always keep the map light** in the settings). The owner asked for that one
  choice on 30 December 2026, and turned down a second dark look in gray. What stands on the map is light with it.
- **On from the start,** as the owner chose on 21 December 2026. Until then it was off at first, because the service
  sees which areas are viewed, with the time, the browser type and this app's web address. It sees squares of about 2 km, and
  by which of them are asked for together, a place where a day was spent to about half a kilometer.
  The settings say so next to the switch, and switching it off stops every request to it.
- **A weak connection gets its time.** The person's own places show after a second and a half, whatever the street map does. Its
  streets then have half a minute, counted only while someone looks. Eight seconds were too few: on a slow connection
  they threw away streets that were already on their way, and said that there was no connection.
- **The credits show first** and fold at the first touch of the map or after one second. OpenStreetMap's
  [attribution rules](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) don't allow them to start
  folded: "The attribution format should not require individuals to interact with the map … to see the attribution."
  The rules name five seconds for folding by itself. The owner chose one second on 21 December 2026, knowing that.
- **The credits are short:** `© OpenMapTiles © OpenStreetMap`. OpenFreeMap calls its own name optional, and the
  settings name it next to the street map switch.

Turned down: MapTiler, Protomaps' own service and Mapbox, which all need an account or a key.

On the street map, borders come from OpenStreetMap. The country outlines that ship with the app come from Natural
Earth. Both can look different from a country's official maps.

## The security rule covers everything, including the map

The published page carries a rule that blocks every outside address except the street map. The map library loads its data
in a background worker that this rule doesn't reach, so the page fetches all of it instead. First only tiles took that way,
and a map that had been altered could still name a file with points on another server. This was tested with such maps: before
each change requests arrived there, and after it none did.

The rule also forbids styles written as text and pictures that the page makes itself, because nothing needs them. It can't
stop a page from opening another address, so it protects against mistakes and altered data, and not against a hacked library
that is already in the app. Against that help few libraries, and the week that each release has to wait.

## Privacy is what it says first

Privacy is why Traces exists, so the app says so before anything else. Three promises are written once, in
`src/ui/Privacy.tsx`: the files are never uploaded, they lie in the person's own folder, and nothing tracks them. The
welcome of a first visit leads with them, and they come back in the **Private by design** card on the page **About
Traces**. That card also says that Apple can open files in iCloud Drive unless Advanced Data Protection is on. The first
promise said "Stays on your iPhone" until two reviews on 24 December 2026 pointed at that. The card and the row that leads to it, at the end of the Data tab, are the only ones tinted in the app's green, so
privacy stays in sight there.

The street map, the one outside address, is explained in the Street map card of the settings and not among the promises,
as the owner chose on 22 December 2026. A map whose streets were switched off shows the same text when it offers to
turn them on (`src/map/MapFrame.tsx`). So no promise says that every other website is blocked, which wouldn't be true next to a street map
that is on from the start. The app doesn't link to its code or name GitHub Pages, also the owner's choice; the README
says what GitHub sees. `tests/privacy.test.ts` compares the security rule word for word, so no other address slips in.

Streets stay off when the storage can't say whether they were switched off. Otherwise a broken storage would switch them on.

## Names of places come from the person

City names arrive with the shortcut. A single place such as home has no name until the person gives it one. An online
address lookup would send exact positions to a server.

**Photos bring only a position,** so for them the app has a list of about 32,000 cities of its own
(`src/data/cityNames.txt`). It says "near Graz", or "60 km from Graz" where no city is closer than 30 km. The first list
of trips on the owner's iPhone was full of coordinates, so the owner chose this on 23 December 2026.

- **"Near", because it is not more than that.** A large city is preferred to a village next to it, by its size and
  distance (`src/data/cityNames.ts`), so a small town can get the name of its larger neighbor. A name from a shortcut or
  from the person always wins, and such an area still offers **Name this area**.
- **Two areas can be near the same large city.** Where someone has to tell them apart, on the Map, in Cities and when
  choosing a home city, the second one is called by the next best city. A trip or a day names the large city once.
- **A single place says where it lies itself.** An area reaches 30 km and more, so its own text would be wrong at the rim.
- **From [GeoNames](https://www.geonames.org),** whose list has every city with more than 15,000 people. Its license, CC
  BY 4.0, asks for a credit, which is in the README and in the list itself. Natural Earth needs none, but its list has only
  about 7,000 places, too few outside the large cities.
- **In the usual spelling.** GeoNames writes long vowels in many countries, as in "Ōta". Those marks are left out where
  they only help to say a name (`scripts/city-names.mjs`, which also renews the list).
- **Loaded only when a place needs it,** because it is about 320 KB. The sample needs none. It is kept for offline use like
  the rest of the app, and nothing is sent anywhere.

Turned down: letting the shortcut ask for the city of each photo. It would look up every photo online, and a year of
photos already takes long.

So does what a place is: home, work, family, friends or sport. Hours at each kind are counted like a city, between two
saves there. The app never guesses a kind from the time of day, because an office at night and a home office look alike.
A name that is the word itself, such as Home or work, does say it (`kindIn` in `src/data/entries.ts`). The owner had called a place
Home without picking the kind, and expected no more than that. A kind that was picked counts more, and None isn't offered beside such a name.
Only a picked kind is ever stored (`picked` of a spot). Otherwise a place called Home would stay a home after it was renamed to Work.

**A name given once is a button the next time** (`namesNear` in `src/stats/spots.ts`). The owner saw that in another app, called
Timeline, and asked for it on 28 December 2026. A tap saves the name and the kind that comes with it, without Save.

- **The three nearest names, each once.** Saves can be so far off that one home looks like two, and then the right name is next
  door. The owner found four too many (30 December 2026). Who renames a place gets none of them, because they have a name in mind.
- **Small and light, not like Save** (the owner, the same day). They look 32 px high and take a touch over 44, like all small buttons.
- **A tapped name replaces what is typed.** Otherwise the row of places, which keeps what was typed, would save that over it.
- **A page finds its place again** when the name joined it with one nearby (`joined`, `placeNow` in `src/stats/diary.ts`). One tap
  makes that common, and the Map lost the place that was open.
- **Places that share a name are renamed together** (`pieces` in `src/stats/spots.ts`). Only the older one was, so after a wrong
  tap the real home got the name of the bakery next door, and one home that was saved as two fell apart again. In the row of
  places without a name, another name counts only for the place that is shown.
- **Separate takes them apart again,** on the page behind Rename (`src/screens/NamePage.tsx`). The place with the most saves keeps the name,
  and the others have none. An Undo right after the tap was the other way, but it helps only someone who notices at once.
- **The second tap of a double tap does nothing** where the name was (`src/ui/doubleTap.ts`). Another page or the next place stands there by
  then, and that tap started the replay. Elsewhere on the screen, taps count as always.

Not taken over from Timeline: **how long each stay was.** Nothing records when someone goes. Apart from Leave, which works only for
the places where it is set up, a stay ends here with the last save, so "1h" could mean four. The panel names the times of the
saves and no length.

## Between two saves, only what both agree on

Places are saved a few times a day, so most hours lie between two saves (`src/stats/cities.ts`).

- **The same city twice** means that the time in between was spent there, for at most 18 hours. That covers a night and a
  missed save. After a longer gap nothing is known, and nothing is shown.
- **Two different cities** mean that the journey was somewhere in between. It is counted from the last save in one city to
  the first in the other, and the app says that the real one can be shorter.
- **A long stop is a stay.** After three hours in a place between two cities, someone was there and not on the way. Without
  this rule a night at a friend's house halfway would look like one journey of 22 hours, and spoil the total of a year.
- **Photos need a save next to them,** because a photo can come from someone else's phone. On a day with saves they count
  for the area of that day only where one of its saves was made too. Otherwise a friend's pictures made a trip that nobody
  had taken. On a day without any save they are all there is, so they count. The Map shows every photo either way.
- **Journeys and whole days come only from saves.** A photo in each city says that there was a journey, but not when it
  began. In made-up lives with journeys of 2h 40m, the usual one took up to 8 hours once photos were in it. A photo or
  two don't tell either whether someone spent the whole day in a city, so Side by side waits for saves.
- **A habit takes more than once.** A usual weekday for journeys needs two of them and more than any other weekday, and "most
  weekends" needs four weekends and seven in ten of all weekends, also those on trips.

**Two main cities, and a third.** They come from the days of the last twelve months and not from the period on screen.
Otherwise two weeks somewhere else would push a main city out as soon as someone chooses 30 days. The third one has its own
color, and joins the comparison from 10 whole days on. The average of one short trip says more about the trip than about the
city. All other places share one color and are named in the week they belong to.

Someone who works in one city and spends the weekends in another can't tell whether a difference comes from the city or from
the weekend. The app says so, and compares weekdays in both cities on their own.

**Which city is home is chosen by the person.** Until then it is the one with the most days, which is the wrong one for
someone who works elsewhere during the week. The choice is stored as a position on the device only, and deleting the
loaded data deletes it too.

## Overlapping saves repair gaps

An iPhone regularly skips a run, so saves overlap or can be repeated. Save steps saves the last 60 days on every run,
Save photo places the last 14 days each week, and Save calendar the last seven days, not only today. Save places adds one line per save,
and a missing day of screen time gets a button in the Data tab. The rules for files that disagree are in
[files.md](files.md).

## It looks like Liquid Glass

Buttons, bars and panels look like Apple's Liquid Glass, and follow
[Apple's rule](https://developer.apple.com/design/human-interface-guidelines/materials) that it belongs to controls and
not to content. For content, Apple offers plainer, frosted materials, and the cards look like those.

The first version had shade, reflections and a colored rim on every button, and a highlight that sprang to its place. It
looked like plastic, and the spring looked like a shake. The values now come from the pictures in Apple's guidelines: a
frosted pane, a hairline of half a pixel, a thin line of light inside it and a wide, soft shadow.

- **Something behind the glass.** On a plain page glass has nothing to show. So Day and Map let their map run over the
  full width, and the controls float on it. Everywhere else a soft color lies behind the whole page. It is the reason why the same
  glass looks rich over a map and nearly plain over a dark page.
- **Cards are frosted.** Until 30 December 2026 they were solid. The owner found that they looked less like glass than the date
  picker on the map, and chose this from pictures. A card covers three quarters of the color behind it in light mode and half of it
  in dark mode, and has the hairline and the light of glass at its edge. In light mode more see-through cards looked gray. There is
  no blur, since a soft color has nothing to blur, so scrolling takes as long as before.
- **What stands on a card has to be seen on all of them.** The color behind a card changes with its place on the screen. The checks ask
  for the contrast on the least favorable one. For that, the blue of links and buttons, the calendar of steps, the green of places, the
  orange of screen time and the gray of a day without a mood became a little stronger in light mode. In dark mode, the small gray text and the four darker steps
  of that calendar became lighter.
- **The heading of a table is the one place on a card with a blur,** because the rows scroll under it. With the glass of a card it
  stood out as a white strip. With less blur the rows took away the contrast of its words.
- **The panel on the map is as clear as its small text allows.** The date picker is clearer still, because it holds one line of
  large text. Behind a map that stays light in a dark app, the panel has to darken what shines through. The bars of a day have a ground
  of their own there, white in light mode and black in dark mode, or they would be hard to see where water lies behind them.
- **The bar at the bottom lets color through, but no words.** It once covered 60% of what lies behind it, with twice the blur and a
  darker page below, and hardly looked like glass. With less blur than now, the text behind it got in the way of its own words. In dark
  mode a clearer bar alone still looked like a dark strip, so its glass is lighter than the page. What shines through is darker, or a
  bright mood behind a word would take away its contrast. The chosen tab is lighter still.
- **Real bending, but only on maps.** Safari can't distort what is behind an element
  ([WebKit bug](https://bugs.webkit.org/show_bug.cgi?id=245510)), and Apple doesn't offer its own glass to websites. The
  map is a picture this app draws itself, so it can be bent there (`src/map/bend.ts`). Over a page of cards the glass only blurs.
- **The highlight glides and never swings** (`src/ui/LensRow.tsx`). Inside it the row is shown a second time, in the color
  of a chosen item and a little larger. Only transforms move it, so it stays smooth while the next screen is being built.
- **Apple's own parts stay.** The period menu, the switches and the slider are the iPhone's own controls, so they look
  like the rest of the phone.
- **A switch for no glass.** Safari doesn't tell a page about Reduce Transparency, so there is a switch in the settings. It makes
  bars, panels and cards solid. Increase Contrast is respected by itself.
- **Light or dark can be chosen.** Until 29 December 2026 the app always followed the phone. Then the owner asked for a choice, so the
  settings offer Automatic, Light and Dark (`src/ui/look.ts`). Automatic is where everyone starts, and it works as before: the styles ask the
  phone, so the pictures an iPhone takes for its list of open apps are right too. A choice only answers in the phone's place. That is why the
  dark colors still stand in one spot of `styles.css`, where a class on the page would have needed them twice or taken Automatic away from
  the styles. Nothing is shown until the choice is known (`noFlash` in `vite.config.ts`), or a dark app would start with a bright moment
  on a light phone. Safari has known that since 18.2. The picture an iPhone shows while a Home Screen app opens can't be changed from here.

The highlight that travels and magnifies is inspired by [Liquid Glass UI](https://liquidglass.onemorethink.dev/) and by
Apple's tab bars. None of that kit's code is used. It bends a picture it takes of the page, and it was tried in a copy of
this app: over white cards it looked gray, and on a slowed-down processor it needed 11 ms for every frame while scrolling,
against less than 1 ms now. It would also bring about 1 MB of source code, Tailwind and packages that are still in beta.

## It follows Apple's guidelines and WCAG 2.2 AA

The sizes and contrasts come from Apple's
[accessibility guidelines](https://developer.apple.com/design/human-interface-guidelines/accessibility) and from
[WCAG 2.2](https://www.w3.org/TR/WCAG22/). Two choices follow from them:

- **Day leaves one finger to the page.** A swipe on its map scrolls on, and two fingers move the map. On the Map screen
  the map is the point, so one finger moves it.
- **No swipe to change the day.** Apple advises against extra gestures where buttons already do the job.
- **The focus is never lost.** A button that goes away or is switched off takes it along, and a screen reader then starts
  again at the top. So an opened page starts at its title, and the arrow at the end of a row turns gray but stays a button
  (`Arrow` in `src/ui/parts.tsx`).

## A few fixed questions instead of every possible pattern

Trends asks a short list of questions, such as weekends against weekdays. Checking everything against everything would
mostly find coincidences. The likely range comes from redrawing whole weeks, because neighboring days resemble each other
(`compare` in `src/stats/daily.ts`).

- **At least 10 days of each kind, from five stretches or more.** All days of one trip share its weather and its company.
  With one or two trips a year, made-up steps without any pattern got a claim in up to half of the cases.
- **It is clear only when 99 of 100 draws agree,** although the range that is shown holds 95. The same questions are asked
  again every week, and with 95 most people without any pattern would have read a false one within a year.
- **No difference found is no proof that there is none,** so the app says "No clear difference", and not "look alike".
- **The middle day, and not the average,** so "On a typical day". The two can differ when some days are very long, and Cities
  shows the average.
- **The newest week is named by its last day,** because the files can be weeks old when someone reads it.
- **Worked out when the Overview asks for them.** They took most of the time in which the app works out its model.

## Compared with the same weeks a year earlier

A change in Trends is measured against the period just before. Whoever had a gap there read "Not enough data", even with
all of last year loaded. Now the same weeks of the year before take its place (`changeOf` in `src/stats/daily.ts`), and a
card in the Overview shows the numbers of both years. The owner chose this on 23 December 2026.

- **52 weeks back** and not 365 days, so that every weekend meets a weekend.
- **Only days known in both years count.** Otherwise a gap in one of them would compare autumn with winter.
- **At least half of the period** has to be known in both years, or nothing is said.
- **No distance,** because it rises and falls with the steps.

## Published with GitHub Pages

The code is public and the data isn't part of it. Pages is free for public code and has the HTTPS that offline use
needs. On 21 December 2026 the owner looked at making the repository private and kept it public: a private one needs
GitHub Pro for Pages, and the website would stay public anyway.

Everything under one `github.io` account shares a single storage area in the browser. Another page published by the
same account could read what this app stored. Publish nothing there that you don't trust, or give the app its own
domain.

## An Update button at the top of every tab

The app runs from a copy on the phone, so it works without internet. A new version is downloaded next to that copy and
waits until the old one was closed completely, because the files of two versions must not mix. On the Home Screen that
hardly ever happens, and there is no reload button. The owner missed it on 23 December 2026, and chose the place for it.

- **The button stands next to the title of every tab, and only when a new version waits.** One tap switches to it and
  loads the page again, on the same tab and with the same data (`src/ui/update.ts`). Pages with a way back, such as a
  trip, go without it.
- **It is a small capsule,** as in the App Store: 32 px high, without an icon, with a touch area of 44. The first one was
  as high as the menus at the edge, and next to a title that shrinks while scrolling the owner found it too big.
- **Check for updates** stands below the version on the page About Traces. It says when this is the newest version, and
  when there is no connection. The row that leads there shows the version, or that a new one is ready.
- **It compares the versions first** (`version.json`). Safari downloads an app again when only the certificate of its
  website has changed, and then the button would change nothing.
- **If the switch fails,** which others have seen in Safari, the copy on the phone is thrown away after four seconds and
  the page comes from the network. The loaded data lies elsewhere and stays. Without internet the copy is kept, because it
  is the only one. `version.json` tells whether there is a connection, since it is never part of the copy.
- **It looks by itself** when the app starts, and when someone comes back to it after a quarter of an hour or more.
- **Nothing switches by itself.** The page would load again under someone's fingers, and a form could lose what was typed.
- **A new version comes whole or not at all.** For ten minutes after a publish, the website can still give out old files next to
  new ones. A phone that kept such a mix opened on a white page until the version after that. So the list of files has a
  checksum for every part of the app (`vite.config.ts`). What doesn't fit is thrown away, and the app tries again later. Until
  then, About Traces says that the new version could not be downloaded completely.

## A program of its own keeps the copy

Until 31 December 2026, a library made the program that keeps the copy for offline use (vite-plugin-pwa with Workbox). It brought 342 of
the project's 496 packages, all four security notices of npm came from it, and it held back a newer version of Vite's React plugin. The
app needs very little of what it can do, so its own program is about 60 lines (`src/sw.js`), and the build adds the list of files.

- **One rule for every file:** give out the copy, and without one download the file, check it and keep it. So the app repairs itself when
  the phone throws something away, and opens from the network when its storage fails.
- **Each version has a copy of its own,** and the older ones go once the new one runs. What hasn't changed is taken over from the copy before.
- **A try after a broken one starts anew, and the copy is counted before the version counts as ready.** The first design went on from where a broken download
  had stopped. In Safari's engine, the files of the broken try were then missing, although the engine had said that they were stored: the
  app offered the new version, and without a connection its tabs stayed empty. The library hides such things, and a program of our own has to
  be tested for them.
- **A copy that is complete is never touched again.** Safari installs the same version once more when only the certificate of the website has
  changed, which GitHub's does every few months. The review before publishing found that this emptied the copy in use first, so a
  connection that broke then would have left Traces without its offline copy.
- **The address stays the same** (`sw.js`), and so does the word that lets a new version take over. That is what makes the way from
  the library to the own program an update like any other, and the way back too.

Tested on that day in the engines of Safari and Edge, from the very files that were published to the new ones, with loaded files, a name
and a note: the switch, the next version after it, a connection that breaks, a version that is only half published, one that doesn't open at all, and
the way back to the library. Each time, everything stored was still there and every tab opened without a connection. After a version that
doesn't open, the repaired one is there once the app was closed completely and opened twice.

## Steps by hand, screen time at 11:00

The Health app keeps every step for years, so steps don't need saving on a schedule: any later run catches up. The
owner chose on 22 December 2026 to save them by hand. Once yesterday is missing, the Data tab says so, with a button
that runs Save steps. The button is a `shortcuts://` link, which only opens the Shortcuts app on the same iPhone
([Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios)).

Coming back from Shortcuts, the steps are still missing, because the page can't look into iCloud and isn't told how the
run went. The owner took that for a failure on 24 December 2026. Since then the row says so itself: once Save steps is
done, load the Traces folder. It says that until the folder was loaded or the day is over, also when the iPhone closed the
app in between (`Started` in `src/ui/shortcuts.ts`). The words don't claim that anything was saved, because the app can't
know.

Save steps takes nothing in and searches a fixed window: the last 60 days, three searches each with its unit set,
into a new file on each run, `health-<day>.txt`. Two other designs failed on the iPhone. One took the day to start
from, but a date handed from an If into the Health search came out empty, and so did searches without a unit. The
other saved all 20 years into one file on every run, which ran for over 2 minutes and then failed. A fixed "in the
last 7 days" with the unit count worked.

Past days don't change, so they are saved once, as the owner suggested on 22 December 2026. Save steps year
asks for a year and saves it as `health-2025.txt`, as the owner suggested too. A file named after its year keeps its
first day, because its search starts at midnight on 1 January, while every other steps file drops it in case it was
cut short. Each run of Save steps writes a file of its own, and Save steps year replaces only the file of its own
year, with everything Health has for it, so no run loses days that only an older file holds.
When no steps are saved yet, or the newest is about two months old, the Data tab's button runs Save steps year
instead of Save steps, and names the years to type, oldest first. The Data tab only knows the newest saved day, so a
break across New Year needs both years in that order, and an unfinished newest day counts as missing, so its year is
saved again. A first run in early January also takes last year. A Save steps history over the last 12 months did this
first, until the owner dropped it on 22 December 2026, because Save steps year already covers it with one shortcut
fewer.

Save photos year saves each photo at once, into one file for each day it is started from. Its first version saved after
the last photo, like Save steps year, but it looks up every photo one by one. On 24 December 2026 it ran for about an
hour and then failed, and nothing was left. Now a run can stop anywhere: Loaded files says up to which day its file
goes, and the next run starts there. It lists the file that changed last first, or that one would stand below hundreds of
screen time. It only names a day when the photos are in order, because otherwise the way on could skip most of a year without
a word. Photos that come twice count once. One file for each month was the other way, but
Siri gets loops wrong that work out dates, and one that asks for a month needs twelve runs a year.

Screen time is different, because the iPhone keeps only about four weeks of it. It saves itself every day at 11:00,
when the phone is more likely to be in use than at 6:00. The Data tab shows the oldest day that is missing and still kept,
with a button that hands Save screen time that day.

Places save themselves too, and they are the one thing that nobody can save later. So when the day before the last load has
none, the Data tab says since when, with a button that opens Save places in the Shortcuts app. Photos don't count as saved
places there, nor in Last 30 days, or they would hide that Save places has stopped.

Photo places save themselves every Sunday and look back 14 days. Not every day has a photo, so only the names of their files
tell whether they are still saved. After a missed Sunday the Data tab says so, with a button that runs Save photo places. After
more than 14 days it also names the day from which Save photos year has to run.

What saves itself can lie in the folder for days before someone loads it. So a day of it is only called missing when it
already was at the last load of the whole folder (`loadedAt`). Before, the Data tab asked for screen time a week after every load, although the
files were there. The logic is `catchUp` in `src/data/catchUp.ts`.

**Last 30 days** below it runs up to yesterday, and says when the folder was last loaded. It ended with the last loaded day before,
so right before each weekly load everything looked complete, next to a box that said steps were missing.

With all of them on the phone, the owner no longer knew which one to run when, and asked for an overview on 24 December
2026. The page **Shortcuts** behind the Data tab starts with **When each shortcut runs**, sorted by who runs them, because
the answer is short: most run by themselves, and only Save steps comes up again and again.

Turned down: starting either one whenever an everyday app is opened. The phone is surely unlocked then, but the
shortcut runs many times a day.

## The Data tab holds what is needed every week
Old photos came over a cable in the end. On 25 December 2026 the owner asked for the easiest way to save them, and a shortcut
that needs an hour of open screen for each year wasn't it. From a laptop with Windows, all years come in one go
(`scripts/photos-from-iphone.cs`), and a month in which the shortcut may have given up took two minutes. It also knows more: a picture
holds the time of the clocks where it was taken, while a shortcut writes the time of where the phone is now. And it doesn't know
what was changed in Photos later, such as the date of a scan. So a print from 1987 doesn't put someone into the room with the
scanner in that year. Reading only the start of each file would have been quicker still, but the iPhone then refused the next ones.
Turned down: copying the pictures to the laptop first, which nobody needs, and picking them in the app, which would load every one.

Save photos year stays for whoever has no such laptop. It asks for the last day too, as the owner suggested on the same day.
Before, a run always covered a year, so whoever saved October first and August later looked up October twice. The last day can
be skipped: the day one year later is already filled in. Leaving the answer empty would need an If, and dates that came out of
one found nothing before. The typed day is included, because nobody would notice that the photos of one day are missing.


It had grown to ten parts on more than three screens, from loading files to deleting everything. On 24 December 2026 the
owner asked to arrange it by the latest guidelines. Read that day:

| Guideline | What it says | Here |
|---|---|---|
| Apple on [layout](https://developer.apple.com/design/human-interface-guidelines/layout), renewed on 9 September 2026 | The most important first, related things together, the rest in nested views | The tab loads the folder, says what is missing, and shows how complete the last 30 days are |
| Apple on [settings](https://developer.apple.com/design/human-interface-guidelines/settings) | Options that rarely change have an area of their own, and there are few of them | Settings, with three switches and the choice of light or dark |
| Nielsen Norman Group on [showing details later](https://www.nngroup.com/articles/progressive-disclosure/) | A few things first, no more than two levels, and labels that tell what lies behind them | Five rows that lead to pages: Shortcuts, Loaded files, Names and notes, Settings, About Traces |
| Android on [settings](https://developer.android.com/design/ui/mobile/guides/patterns/settings) | A row shows how things stand, its page has the same name, and what is about the app stands apart | "7 files, 1 with a problem", and About Traces in a card of its own |
| Nielsen Norman Group on [confirming](https://www.nngroup.com/articles/confirmation-dialog/), reviewed in August 2026 | The question names what goes, and the buttons say what they do | Deleting counts the files, names and notes, and offers **Delete everything** and **Keep my data** |

- **Pages and not folds.** What unfolds in the middle of a long page pushes everything else away. A page has a title, room,
  and a way back that a swipe already knows.
- **Loaded files unfold on their page.** One row for each kind says how many there are and up to which day they go, which is what
  someone looks for among hundreds. A page for each kind would be a third level, and the open list scrolls in a box of its own, so it
  pushes little away. Built on 31 December 2026.
- **The descriptions for Siri are on the page Shortcuts, each behind a button that copies it.** They are needed on the phone, and every
  shortcut that works was made from one. Before, they stood only in the notes of this project.
- **One button to load.** Whoever can pick the folder never needs to choose single files, so that moved to Loaded files. An
  iPhone needs iOS 18.4 to hand over a folder.
- **Safari is told about the Home Screen.** Only there does an iPhone keep everything. In Safari alone it goes after a week without a
  visit, names and notes too. Someone on a new iPhone would have found that out too late.
- **Deleting promises nothing.** The app can't know whether a backup reached the folder, so the question says *if* it is
  there. Days that only stood in files someone removed from the folder can't come back at all. The app notes when a load
  finds files gone (`filesGone`) and says so. An independent review caught both on 24 December 2026.
- **The answer has to be meant.** It counts only after half a second, or a double tap would give it, and not while files
  are being read, because those would be stored right after.
- **The names of pages are written once** (`DATA_PAGES` in `src/ui/parts.tsx`), for the row and the title.
- **Titles keep small letters after the first word,** as everywhere in the app, although Apple's own lists capitalize each
  word since iOS 26.

## Loading skips files that haven't changed

A year of shortcuts leaves about 850 small files in the folder, and every load read all of them again. Since
22 December 2026 a file read before is skipped when its size and the moment of its last change are the same, the reader
is the same (`READER` in `src/data/parse.ts`), and it could be opened. Every save changes the size or that moment, so an
updated file is always read. A file with a problem is skipped as well. It was read on every load before, and then an older copy of
a day took the place of the newer one, which was skipped. A browser that gives no moment of change gets every file read, and
**Read all files again** under Loaded files reads them all anyway. Loading a whole folder also forgets the files deleted from it, so
Loaded files stops listing them, while what they added stays. Files are read in groups of 16, which makes a first load about four
times as fast.

The blue box at the top of the Data tab also says when names and notes changed since the last backup, or have no backup yet, with the button
that saves one, because the page Names and notes is hardly ever opened.

While files load, a notice shows how many are read, with a bar, and then that what was found is stored. Only that
notice follows the count, and the list of loaded files is drawn again only when it changes, so a large folder never
stalls the page. A made-up folder of 813 files loaded in under a second and a half on a laptop, and the page never
stopped for more than a tenth of a second.

## Still fast after ten years

Everything is read from the phone's storage at each start, and that grows with every year. A review on 24 December 2026 measured
it with ten made-up years: 3,643 days, 40,013 places and 77,122 records of screen time.

- **Screen time is one record for each day,** with all its apps. Before, each app had its own, and those were most of what was
  read. The browser reads the days 7 to 16 times faster. The change was made after the first month of screen time, because
  moving ten years would take the better part of a minute.
- **Notes stay apart from the rest** (`withNotes` in `src/model.ts`). A saved note worked out everything again, which took
  0.4 seconds with one full year and more than one with ten, although it changes nothing else. Now it takes a twentieth.
- **The library for the storage keeps no second copy** of what it reads. The app needs half as much memory without it.
- **What only one screen needs is worked out when it asks:** the stars and the diary, and the findings of Trends.

## One places file per month

Save places adds to `places-2026-12.txt`, then `places-2027-01.txt` and so on. Each file stays small, a month that is
over is never written again, and a mistake such as Save File instead of Append can cost one month at most. Files
starting with `location` are read too, so earlier saves still count.

## Names and notes stay in the app, with a backup file

Everything the person enters is stored only in this browser: names and kinds of places, places added to a day, notes, moods, trip names,
chosen days of trips and the home city. A web page can't write into iCloud Drive, so **Save a backup** hands `backup.json` to the share menu,
and Save to Files puts it in the Traces folder. Loading the folder reads it like any other file.

- **A backup from elsewhere is joined with what was entered here,** and never taken or refused as a whole. Before, it only
  replaced older entries. On a new phone whose first load came before the backup was there, a single new note made the app
  refuse that backup for good, and then ask to replace it. In 60 made-up lives, 31 of 458 notes were lost that way. Where both
  know the same day or place, what only one of them has stays as well: a day that only has a mood here keeps the note of the
  backup. The price: a note that was removed in one place can come back from the other.
- **The app's own last backup changes nothing.** So a change made since is never undone, not even one that removed everything.
- **Every backup holds everything,** so the app says to choose Replace when the iPhone asks. Keep Both does no harm
  either, because of two backups the newest counts. Only an app that has never seen a backup says to cancel then and to
  load the folder first, because the one that is there holds things this app doesn't know.
- **Deleting the loaded data deletes them too,** like the home city. The backup in the folder brings them back.
- **In the row of places, a kind saves as soon as it is picked,** as the owner chose on 23 December 2026. It needed Save
  before, and a kind picked without it was lost. A typed name still needs Save there, but one that is typed when a kind is picked is
  saved along with it. On the page for a name, both wait for Save ([why](#a-name-is-given-on-a-page-of-its-own)). Of
  places that share a name, a kind given to one of them counts for all.
- **A note is kept when its field or its page is left,** or when the app is put away, because an iPhone may close it there
  without a word. The Update button waits until it is stored (`src/ui/drafts.ts`). Only Cancel throws away what was typed,
  and it brings back the note that was there when the form was opened. A draft of its own was the other way, but then there
  would be two versions of one note.
- **A note keeps its day in the diary,** also when no file knows that day any more. Otherwise it would be counted, but
  nobody could find it.
- **A place without a name is called by its kind.** That name follows to another kind, and None takes it away. A name the person
  gave always stays (`nameWithKind` in `src/data/entries.ts`).

## Rename is a pencil, other buttons are words

The owner asked on 29 December 2026 whether icons should take the place of the small buttons, and what the guidelines say. They chose
this after seeing three versions side by side.

- **A pencil means Rename** in Apple's own list of [standard icons](https://developer.apple.com/design/human-interface-guidelines/icons). It
  stands beside the name it changes, and VoiceOver reads "Rename". One button does it for places, areas and trips (`NameButton` in
  `src/ui/NameForm.tsx`).
- **The row of a place that was added by hand has one pencil for everything** since 30 December 2026: its name, its kind, its times, and
  removing it. The owner found two or three buttons there too many. VoiceOver reads "Change this place", since it is more than the name.
- **A plus means Add** in the same list. It stands beside **Show each hour** at the top of What happened, for **Add a place**. On a day
  with nothing saved, no list explains it, so there the button keeps its words. Both symbols are drawn by `SymbolButton` in `src/ui/parts.tsx`.
- **A missing name is asked for in words,** as in **Name this place.** A pencil wouldn't say that something is missing.
- **Everything else keeps its words.** Apple prefers symbols people know, except for
  [actions like edit](https://developer.apple.com/design/human-interface-guidelines/toolbars) that no symbol shows well. With a pencil for
  **Change days** too, a trip's page had two equal buttons that did different things.

## A name is given on a page of its own

The pencil opened a form right in the list or below the map: the name with a large Save, up to four names of other places, and the kind.
On 30 December 2026 the owner found that too many buttons, with no way to close it again. They looked at three ways, and chose
the page (`src/screens/NamePage.tsx`). It is the same for places, areas and trips, and what is added by hand is changed on one like it.

- **Save is small and stands at the top right,** as Done does in Apple's apps. No keyboard covers it there. The titles are short, so both
  fit in one line.
- **Back and a swipe save nothing.** Before, only another name or a reload got rid of the form. So the kind also waits for Save here, while in
  the row of places it is saved as soon as it is picked, because there the arrow means done.
- **Nothing is lost on the way.** The list, the open place, the time on the slider, open menus and the part of the map are as they were,
  also when the open place was moved out of sight. A review found the last three missing on the same day.
- **The name counts for what is there now.** A swipe forward can lead to an old page of a trip whose days have changed since.
- **A place that is only called by its kind** has an empty field, with that name in gray. None takes it away again.
- **Not in a bottom sheet,** which was the other way. It looks more like an app, but since iOS 26 what is fixed to the bottom of a web app
  can stay at the wrong height once the keyboard closes ([one of the reports](https://developer.apple.com/forums/thread/800125)). It would also
  need a swipe down of its own, next to the one that scrolls.
- **The row of places without a name keeps its form,** because it is a page for naming already, with the map above it.

## A mood is one face

The owner asked on 29 December 2026 for a mood next to the note, with five levels and just as optional.

- **Only a day has a mood.** A trip, a month, a year and the days at a place show how many of their days had which one. A mood of
  a trip next to those of its days could say something else.
- **One blank face, not five.** Five faces on every day without a mood asked for an answer every day. Now there is a gray outline, and
  only a tap on it shows the five. The next tap saves, as with a kind.
- **It stands beside the title Notes,** without the word Mood before it. The owner found it obvious, and it saves a row.
- **No face has its name beside it,** neither the chosen one nor those with a number, because face and color say it. The owner asked
  for that twice. Each mood has a mouth of its own, and VoiceOver reads the name. The search still finds a day by it, such as "great". The numbers
  below the faces are light and a little smaller, and gray for a zero, so the color is what stands out.
- **A splash of color** in an app that has little. Days without a mood stay gray or empty, and nothing asks for one or counts them as
  missing. "On 9 of 17 days" stands on the same card, so nobody takes a few days for a month.
- **The five colors differ for color-blind eyes too,** which the first, softer ones didn't: their Low and Bad looked the same. They are
  light, so a face or a number always stands with them. The same ones serve light and dark.
- **It is no average.** "3.8 out of 5" says less than five numbers, and nothing here is a grade.
- **A great day is a memory** for On this day. A low or a bad one only comes back with the person's own words. The owner asked why
  on 29 December 2026, and found that good enough.
- **A backup with moods is of a new kind** (version 2). A window that still showed the app from before would have read the old kind
  without a word and saved it again without the moods. Now it asks for an update, and a backup of the old kind takes no mood away.
- **Today opens before its files are there,** because the evening is when someone knows how it was. Before, a day could only be
  opened once a file knew it, so a note about today had to wait as well. The app still opens on the newest finished day, and
  **Today** leads on. Gaps further back open too, since 30 December 2026, because a place can be added there.
- **Not taken from Apple Health.** Shortcuts can't read State of Mind.

## A diary that writes itself

Any past day could be opened from the start, but only by its date and one at a time. The owner asked on 23 December 2026
what would make that a better diary, and chose all five ideas: every day in a list, all days at a place, a page for each
trip, moments such as Sleep mode on the timeline, and the way to a day's photos.

- **A tab of its own.** The list is another way to choose a day, but it is long, and it has to stay where someone left it.
  With it there are five tabs, as many as Apple's own tab bar shows on an iPhone before it hides some under More.
- **It comes back to where it was left.** Whoever opens a day from the list wants the next line afterwards. So the diary
  keeps its place even when another tab was opened in between. The other tabs then start at the top.
- **A few months are drawn at a time** (`src/screens/Diary.tsx`). All days at once took over half a second for one year
  in Safari's engine on Windows, and a diary only grows. Three months are drawn first and more as the end comes near, so
  ten years open as fast as one.
- **Home is left out** of a day's line next to other named places, because it is part of nearly every day.
- **A search needs every word,** so "lisbon march 2025" works. A word is looked for in names of places and areas, trips,
  notes, moods and the calendar, without accents and capitals. Dates count as whole words, or "mar" on the way to
  "market" would show every March. A month together with a number is a date and looked for nowhere else, or "6 march"
  would find a note about 6 friends. The result says how many days there are, and when the first and the last one was.
- **It understands what the app writes, and dates as people write them:** "Fri, 12 Dec 2025", 12.12.2025, 12/12 in the order
  of the phone, "12th december", a town near a city, and "trip". Small words such as "in" and "near" are left out next to
  others, or "at home" would find every day at a flat. A number with a sign is looked for in the notes too, because "10.5" can
  be a day in May and the kilometers of a run, and 38.5 is no day at all.
- **A day in the list takes two lines:** the city, then its places and its numbers. With a line for each of them, a third of the screen
  repeated the city and the flat of every day. What stood out and what someone wrote come below. The owner chose this on 29 December 2026.
- **All days at a place are the ones the Map counts,** photos included, so the two never disagree. The list covers all
  time, whatever period the Map shows, because a first visit is only true over all time.
- **A trip is told like a day** (`tellTrip` in `src/stats/diary.ts`): the same map and the same player, with its days run
  on in one line of time. Without a name, a trip is called by the areas it went to. Its steps and kilometers say for how
  many of its days they are known, and "so far" while the trip goes on.
- **The search text is forgotten with the app.** Only the part of the diary, an open trip, and what the Map counts, with the period and
  the full list that are open there, are remembered, because the app keeps no loaded data outside its database. So the Map forgets
  which place was open and where it was, and a list of the single places on one part of it opens as the whole Map again.

## What made a day different

A line with a star says what set a day apart, in the diary and on the Day tab (`src/stats/special.ts`). The owner liked this
idea best and asked for more than the first four checks. Research on 23 December 2026 led to one rule for every kind of
data instead of a list of rules: **when was it last like this?** The app goes back day by day until one had at least as
much. What lies longest ago says most. Swarm told its users such things after each visit, and its makers
[wrote that people love them](https://foursquare.tumblr.com/post/85232472353/mayorships-and-more-how-swarm-is-going-to-make).

- **It says little.** A day in the diary gets one line, and the Day tab three at most. In
  [a study of three months](https://doi.org/10.1080/07370024.2017.1302334), hiding more than half of an app's findings raised
  the share that people found interesting to 81%.
- **It has to be 60 days ago.** With 30, three days of one week in real files all had the most steps since the same date.
  With 60, about one day in 17 gets a line. Only where someone's data begins are 30 days enough, because nothing can lie
  longer ago there. That does not hold after a gap, or each gap would be followed by a day with "the most".
- **It never looks across missing days,** because one of them could have had more. It then says "in 75 days" and names no
  date. Steps, places and screen time are saved every day, so one missing day is enough. Photos, rides and words such as
  `sleep` aren't there every day, so for them only a longer silence counts as a gap (`GAP`). A trip has a length only when
  the days right before and after it are known.
- **What is half known counts as missing, or against a star.** A day that may have been spent at home and a trip that may
  have been longer end the search. An end of Sleep mode without its start brings no star of its own, but the next early
  one isn't called the earliest any more. In made-up lives with a skipped save now and then, one star in forty was
  untrue before that.
- **"New in Traces" and not "for the first time",** because the app doesn't know what came before its data. The one day
  that nothing has beaten has the most "in Traces" too, but not while photos tell of a longer trip or a farther place.
- **Neutral words.** There is no "fewest steps" and no "most screen time", because both would sound like blame, and nothing
  that has to be kept up.
- **A visit is more than one save.** On a journey, a single save in the middle would make every town a visited one. Still,
  a single save or a photo counts as having been there, so nothing is "new" that the search can already find.
- **The 10th day at a place** counts only while places are saved every day, and starts again after a day without a save. The owner read
  "50th day at Home in Traces" on a day six years ago (30 December 2026). It was the 50th day with a photo there, and nobody knew about the
  others. It now says since when it counts, such as "25th day at Gym since 5 Jan", and never speaks of home or work.
- **Back at a café** is only known while places are saved every day. Before that, only the days with a photo there are
  known, and "again, last in July" was once said of an office that someone went to every weekday.
- **A whole day at home** needs saves all through it, no photo from elsewhere, and steps that are known and few. Three
  saves in the morning and the evening were not enough: the day between them was spent at the office.
- **Getting up for a moment** doesn't end a night. Whoever was up for more than two hours in between had no clear one, and
  then nothing is said.
- **The second city counts as a distance.** Who works 270 km from home isn't far away at 100 km.

Turned down by the owner: the weather, which anyone can look up, and the calendar, which they hardly use.

## On this day

What happened on this date in earlier years stands right below the map while the newest day is shown, as it is when the
app opens, or today itself. There it is about today's date, also when the files are older. Below any other day it is about
that day's date, and there it took the place of the button "See a year earlier".

- **A date with nothing to tell** gives way to the day of that week that has most: own words first, then a great mood, what was special,
  a trip, and photos. The date below the year says so.
- **An ordinary day** only shows below a day that someone chose to look at, as the way a year back. A day at a place of
  every week is an ordinary one. Otherwise the gym would fill nearly every date.
- **A hard day is no memory.** On a day with a low or a bad mood only someone's own words count, and not the long night, its star or
  its photos. Without words of their own, such a day isn't even there as an ordinary one. The word Sick alone, left from when days could
  be marked, is a hard day and no words of their own.
- **Nothing can be hidden.** For a day, three dots next to each year offered to hide the day, its trip or every day at a
  place, as other apps with memories do for days that nobody wants to be reminded of. The owner asked on 24 December 2026
  why, and dropped it. The app has one person, who had no use for it, and the card is simpler without the dots.

## A year or a month on the Map

A year first had two views: a page of its own behind the Diary, and the Map with that year chosen. The owner put two screenshots
next to each other on 28 December 2026 and asked whether the same things were shown again and again. They were. Now the Map
is the only place for a year, a second menu offers its months, and both show the same things in the same order
(`src/screens/Recap.tsx`, `tellPeriod` in `src/stats/year.ts`). In
[a survey of 141 people](https://homes.cs.washington.edu/~jfogarty/publications/ubicomp2016.pdf) who log their location, those
with a long log wanted to see months and years.

- **The numbers come first:** steps, kilometers on foot, photos and days away. The owner asked for that. First they had a card
  below a shorter map. Now they stand in one row at its lower edge, where a box used to say how many trips and areas there are
  and how to use the map. The owner found on 29 December 2026 that this box took space for nothing, and that the maps were too small.
- **Then three short lists:** places, trips and highlights, with three rows each. The title of a card opens all of them on a
  page of its own. [Apple](https://developer.apple.com/design/human-interface-guidelines/disclosure-controls) advises
  against more than one part to unfold in a view, and extra tabs would hide what fits on two screens. In one long page, a year
  took three and a half screens.
- **A list of three or fewer has no link,** because nothing is behind it. That is the rule for most months.
- **Highlights** are the days with the most steps and photos, the one farthest from home, and the days that stood out. Their page also has the most
  floors. One day can have the most of two things, but then it isn't listed again among the days that stood out. The longest trip isn't a highlight any more, because trips have a list of their own.
- **Left out:** "Where the days went", which was the list below the map once more, and "New in Traces". How many areas were
  new is in Your years, and a first day at a place has its star.
- **A year or a month opened from the Diary lies on top,** with a period of its own and a way back. The Map tab keeps the
  period that was chosen there last.
- **A month's name in the Diary opens the month.** It leads to the same view as the menu, so nothing has to be learned twice.
- **It says for how many days something is known,** each where it belongs: the days with a place below the list of places, and
  one line below the numbers when steps or kilometers are missing on some days (`sayKnown`). Steps can be there for a whole year,
  and places for a third of it. Both count up to yesterday, or to their last day, also when the files end in June. The days since then are missing, and
  not over. When the list of places is empty, the numbers say it, because days away come from places too.
- **A year ends on 31 December,** even on the first of January, when the last full day still belongs to it and the newest
  save doesn't. The same goes for every month.
- **A trip over New Year** belongs to both years, and one over the end of a month to both months. Its days count where they are. The list of
  trips has it once, under the year in which it began. First only that year had it, but then the next one could say
  "0 trips" next to "6 days away".
- **The other periods stay as they were.** 30 days, 90 days, 1 year and all time have the map and one list of places, and all time has cards to share. The Map starts with
  all time, because it is about where someone has ever been, and 90 days hid every older trip. Trends keeps a period of its own.

**Your years** stands above the trips and puts the years next to each other: how many areas each has, and how many of them
were new (`compareYears`, `src/ui/YearBars.tsx`). The owner showed such a page of the app Timeline on 28 December 2026 and chose it.

- **Areas and not single places.** How many single places a year has says mostly how many photos were taken.
- **Each year says how many days have a place.** Not how many are "known", because its steps can be known for every day. More
  such days bring more areas, so a longer bar alone could claim that someone traveled more.
- **New is what no earlier year in Traces has,** so in the first year everything is. The card says that someone may have been there
  before.
- **Only with two years or more, and not with a search or a place,** which show a part of the years. Five years are shown, and the title
  of the card shows the rest, right there. A year without any place is missing there, and still has its heading below.
- **Two shades of the green for places,** with the stronger one for what is new. Gray next to the green looked the same to
  color-blind eyes.
- **Not taken over:** the total distance, because straight lines between single moments add up to too little, and a count of
  countries, which is the same number in most years.

## The way back is the browser's

A swipe from the left edge leads back in every iPhone app. On the Home Screen it follows the browser's history, and Traces
never wrote anything there, so the gesture did nothing. Now every page that is opened from another one gets an entry
(`src/ui/wayBack.ts`): a day, a trip, a year or a month, a full list of the Map, the days at a place, naming places, and the pages behind the Data tab. The back button of a
browser works with it too.

- **The entry holds only a number.** Where someone was stays in memory, because it can name a day or a place, and a browser
  may write its history down.
- **People come back to exactly where they were,** with the same part of Trends, the same place open on the Map, the same
  lists unfolded, the same day picked in a chart, and scrolled as far as before. The Map also stays zoomed in as it was. Another
  tab starts afresh.
- **Nothing lies below a tab.** Another tab goes back to the first entry. Otherwise a swipe that starts at the edge of a
  map would leave the tab by accident. A tap on the open Day tab keeps the day that was opened, and the way back from it,
  because that tab has no first page to go to.
- **Two quick taps on Back are one,** as in Apple's apps, where taps don't count while a page slides in. The page below has
  its own Back button at the same place, so a double tap would skip that page. Two quick taps on something that opens a page are one,
  too. A short list is there within a tenth of a second, and the second tap opened a day from it.
- **A step to the next day or trip, or to another period** is no new page, so it takes one swipe to leave them all.
- **After the app was loaded again** nobody remembers the way. The Back button on a page then closes that page. A year or a month that was
  opened from the Diary closes to the Map, which is the tab that is lit.

## Places are named one after the other, on the map

Naming a place needs its day or its circle on the Map, one by one. Photos alone bring a hundred places without a name.
The Map now leads from one to the next, the ones with the most days first (`src/screens/NamePlaces.tsx`).

- **One row on the Map leads there,** with how many are waiting. It was a text of three lines and a wide button, which is a lot for
  something that nobody has to do.
- **On the map and not in a list,** because nobody knows a place by "Place near Graz, 3 days". The map shows the street, the
  places that have a name already, and one tap shows the day.
- **The list is made once,** and the app keeps it while someone looks at a day. So naming a place, here or on its day,
  doesn't move the others along, and the way back leads to the same one.
- **The arrow saves a typed name too.** Everywhere else a typed name needs Save, but in a row of a hundred places the arrow feels
  like "done".
- **"Needs no name"** is remembered, so a hotel from years ago isn't asked about again. It is no entry of the person's and
  needs no backup. It is kept with the loaded data and deleted with it, because it is a position.
- **The keyboard stays away** until someone taps the field, or it would cover the map.
- **A double tap answers for one place only.** The next one has the same buttons in the same spots, and a second tap on Needs no name
  put a place aside for good that nobody had seen.

## Only what is known is shown

Cities had many parts that said "No data" while places were few. A part without data is left out now, and one card at the
end says what the missing ones need. A comparison needs two cities that have the measure. An average that is known for less
than 70% of the days says so below it, as in "Known for 2 of 90 days".

On the Map, screen time counts for the last place saved before an hour ended, and before the first save of a day for the
place where the day began. Days at a place without any screen time count too, or the average would be too high.

## Words from other shortcuts become moments

Save places writes down any word that another shortcut hands it, such as `sleep`, `wake up` or `Car connected`. Since
23 December 2026 the Day tab shows them (`src/stats/moments.ts`). Two words that belong together make a time: a night, or
a ride. If one of the two is missing, the app shows the other alone and claims no time. Two that lie too far apart belong
to different nights or rides, so a night ends after 16 hours at most and a ride after 6. The hours are those that really
passed, also over a flight or a clock change.

**The app says Sleep mode, and never sleep.** `sleep` first showed as "Went to sleep" and `wake up` as "Woke up". But Sleep
mode says nothing about when someone fell asleep or woke up, so on 31 December 2026 the owner asked for words that don't
claim more. So the timeline says "Sleep mode on" and "Sleep mode off", with how long it was on, and the stars are about its
earliest end, its latest start and its longest time. The words that the shortcuts write stay the same, so no automation has to change.

## The story of a day stays short

Screen time hour by hour gave up to sixteen lines a day under **What happened**, and the places and moments got lost
between them. Since 24 December 2026, hours that follow each other are one line, up to the next place, photo or moment,
or to two quiet hours in a row (`joinHours` in `src/stats/day.ts`). It counts all the time in between, also a quiet hour,
which never had a line of its own. **Show each hour** brings them back, because the owner chose to save hour by hour.

- **Each place offers its name once a day,** where it comes up first. The same button under every visit only repeated itself.
- **The photos of a walk are one row,** such as "8 photos until 2:03 PM, 3 places near Brno", while they lie at places
  without a name, with no save in between and at most two hours apart. Thirty rows of "1 photo, Place near Graz" told nothing.
- **A photo from somewhere else ends a stay.** Two saves at one place mean that the time in between was spent there, unless
  a photo more than 500 meters away says otherwise. "Home until 9:00 PM" stood above photos from 25 km away.
- **A number never parts from its unit.** Times and durations use a space that doesn't break, or "PM" stood alone on a line.
- **Places without a name say when it was** in the list below the Map. Twelve rows of "Place near Graz" told nothing. In a
  past year it says "Last in 2025 on", and for a month "Last in this month on", because someone may have been there since.
- **A usual week says between what the others lie.** "A typical week for you", next to "27% below your usual", sounded like
  the opposite.

## A map reaches down to the tabs

Every map ended after about three quarters of the screen, and the one of a year or a month after two thirds. In a year, the controls and
two boxes left a third of the screen for the map itself. The owner asked for bigger ones on 29 December 2026.

- **All maps have the same height,** down to just above the tabs. The top edge of the first card stays in sight, because otherwise
  nothing shows that the page goes on. In a year, the free part of the map is now more than half as tall again, and on Day a quarter.
- **The page can still be scrolled.** On Day and on a trip, one finger on the map does that. On the Map tab it moves the map, and a swipe that starts
  at the title, the box, the edge of the card or the tabs scrolls the page.
- **On a very tall window it stops at 860 px,** and it never gets lower than 480 px.
- **What stands on a map has to earn its place.** "16 trips, 21 areas" is the number on the cards below, so it is gone. How to use the
  map is told with the sample only. In a period without anything to say, no box is there at all.
- **That only the 40 places with the most are shown isn't said** either. The owner saw the sentence on 30 December 2026 and didn't
  need it. Whoever zooms in sees the others anyway.
- **A place that is open covers the numbers,** so it closes with another tap on its circle, as on Day, with a tap beside it, or with
  another period. A double tap beside it zooms in and closes nothing, and one on the circle opens it and leaves it open.
- **Where the map fades out, nothing has to be read.** Without a box, the scale, the credits and the lowest places stand above that part.
- **A title of two rows makes the map lower,** by as much as it moves down. With larger text and an **Update** button, the box stood
  behind the tabs.

## A year, a month, all time or a trip as cards to share

On 31 December 2026 the owner wanted their year as a picture, and each month too. The first version was one plain picture with a map, numbers
and trips. They asked for the logo on it, and for something as playful as the recaps of other apps. Spotify, Strava and Flighty all
show a few cards with one thought each, in strong colors, made for a story in a messenger. The owner chose the cards from a sketch and
asked for more humor in the text. **2026 recap** is the last row of a year on the Map, and of a month as well. It opens a page with the
cards next to each other and one button, **Share**, for the one in the middle (`src/screens/CardsPage.tsx`).

- **Everything is built out of squares,** because a square is a day in the logo. They fall into place when a card is first looked at. The colors
  are those of the logo and a few that go with them, the same in light and dark mode.
- **A year has up to six cards:** the year written with exactly as many squares as it has days, with those away in gold; a map with the towns of
  its trips; the distance in marathons; the floors in mountains; the day with the most steps; and an animal. **A month** is a page of a calendar
  with stickers for the start of a trip, the most steps and the most photos, and the map if there was a trip. A card with nothing to say is missing.
- **More numbers on three of them.** The owner asked on 31 December 2026 for the photos of the days away on the map, the steps below
  the kilometers, and the kilometers of the day with the most steps. The kilometers stay the large number. The steps next to them are only those of days
  with a distance, because the distance can be missing for months, and a year of steps beside two months of kilometers looks wrong.
- **A year without steps has at most two cards,** itself and its trips, because the others are made of steps, distance and floors. That is how years look of which only photos
  are saved, so the page says there which shortcut brings the rest.
- **All time has the same cards,** as the owner asked on 31 December 2026. **All-time recap** is the last row of the list on the Map when it shows
  all time, once there is more than one year. The first card has a block for every year with a square for each month: gold with a day away,
  and lighter with more steps. The distance is told as a share of the way around the Earth, with the year of arrival at the pace
  so far, because "305 marathons" says little. The numbers of all time are only on the cards, so the page of the Map stays as it was.
- **Each card of all time names its years,** small below its title, because the owner wanted to see which ones are in it. They are the years that
  this card knows something about. Steps can begin ten years after the first photo, and "2014–2026" beside them would be wrong. The animal
  leaves out trips from years without steps for the same reason. A new year gets its block with the first file that knows something about it.
- **All time begins with the first photo,** even when a year has only that one. A camera with a wrong clock can make it begin in 1980, but nothing
  tells such a photo from the first one of a real year.
- **A trip has up to five cards,** as the owner asked on 31 December 2026: a map with its name, the way on foot, a skyline with a tower of steps for each
  day, the number of photos, and a mountain if one was climbed. **Trip recap** is a row on the page of the trip, below its numbers. An old trip of
  which only photos are saved has the map, and the photos from ten on. The highest tower is the day with the most steps, so there is no calendar card for it.
- **No card says how far away a trip was.** It would be a nice number, but it is counted from home. Whoever gets the cards of three trips could
  find the city of the owner with a map and a pair of compasses.
- **The day with the most steps names its trip.** It said the city before, also after the trip got a name. The owner noticed it on 31 December 2026,
  because the other cards had the new name. A trip without a name is still told by its city.
- **A long name has two lines** instead of one that nobody can read (`wrapped` in `src/ui/drawCard.ts`). A name can have 60 letters.
- **They are meant for others, so they hold less than the app.** Home, work and their cities, single places, notes, moods and screen time are never
  on them. The squares on the map are the towns where days away were spent, rounded to about eleven kilometers. `cardsOf` and `tripCards` in
  `src/stats/cards.ts` work out all that stands on them, and tests look through that for anything private.
- **A nearby city can give home away.** A place in the country has no name of its own and is called "40 km from Vienna". Whoever lives in
  Vienna would have it on their card. So a nearby city is only named when it lies more than 30 km from every city of everyday life in that time. Its
  position decides, because the list of cities can write the name in another way than the files. The place keeps its square, without a name.
- **A city with a place marked as Home or Work is no escape.** Someone who goes there now and then is on a trip for the app, because their files
  can't tell more. On a card it would show others where they live or work, so its days are not gold and not counted. A trip that also went
  somewhere else stays, and so does one with a name of its own, because someone chose to call it a trip. Any other has no Trip recap.
- **A former home can look like a place to visit,** when only a few photos are left of the years there. The app can't tell it from the town of a
  friend, and leaving out everything that comes back often would hide real trips. So the page of the cards says what helps: mark a place there
  as Home, and the city is left out, in all years.
- **Names of trips and areas are on them,** because someone chose them, and the page says so. A trip for which there is no name to show is called
  "A trip".
- **The jokes are true.** "Then recaptured" needs a trip that is over and something known after it, "not caught yet" a last save away from home,
  and "The rest had Wi-Fi" a rest. Files that end during a trip say neither. Each line follows from the numbers of its card, and none is about other people or compares someone with them, as
  "top 5%" would. Most cards have two to four. My year has 15 and the house cat 11, because the owner asked for more of those on
  31 December 2026, and chose the ones for that year. The year, the month or the first day of the trip decides which one, so a recap reads the
  same every time.
  Nowhere else in the app are there jokes.
- **The animal** says whether someone was away often (at least one day in 14) and walked much (7,500 steps a day): both is a mountain goat, only
  away a migratory bird, only walking a street dog, and neither a house cat. It needs 30 days with steps and 30 with places.
- **The mountains** count a floor as three meters, as an iPhone does, and take the highest one that was reached: Everest, Mont Blanc, Mount Fuji or
  Vesuvius. Below that there is no card.
- **Digits are not all equally large,** so they lose as many corners as they have squares too many (`yearCells` in `src/ui/cardArt.ts`). In a year with
  slim digits, such as 2027, the last days make a line below it.
- **The map shows at least 36 degrees from left to right,** so there is a coast on it. It comes from the outlines in the app and not from the
  street map, so it works without internet, and nobody is asked for a map.
- **It shows land and sea, and no borders.** Natural Earth draws borders as they are held, which differs from the official maps of some countries.
  That is one thing in an app of one's own, and another on a card that goes to others.
- **They are made before anyone taps,** because Safari opens the share menu only right after a tap. What is shared is a still picture of 1080 × 1920
  pixels, as large as a story in Instagram or WhatsApp.
- **Nothing falls with Reduce Motion.** The words on the cards are read out as the text of each picture.

## A number on the map opens its place

The map of a day and of a trip numbers its places. The numbers looked like buttons, and a tap did nothing. The owner
expected the name there, and a way to change it, as with the circles on the Map (25 December 2026). Now the place stands
right below the map: its name and kind, when someone was there, also before, the button to name it, and the way to all days there (`src/ui/OpenStop.tsx`).

- **Below the map and not in a bubble on it,** the same as on the Map. Apple advises against
  [popovers](https://developer.apple.com/design/human-interface-guidelines/popovers) on narrow screens, and on an iPhone its detailed
  [place cards](https://developer.apple.com/design/human-interface-guidelines/maps) come as a sheet. A bubble would also cover
  other numbers. As Apple asks for, the open number has a ring, and it stays in sight.
- **The slider stays where it is.** Someone can be at a place several times a day, so a tap on it picks no moment.
- **A number with "+2" still zooms in first,** because nobody can know which of the three places is meant.
- **Choosing something else in the list closes it.** The map goes there, and what stands below must not be about another place.
- **See all days here** leads on to the list in the diary, the same one as from the Map. The owner noted on 29 December 2026 that this way was
  missing, and it was built on 31 December. It counts all time, also on a trip. For a place with a single day the row is missing, because that day
  is already open.
- **Last here** says when someone was at the place before, as in "Last here 4 days before, on 4 Dec". The owner chose it on 31 December 2026. It
  is missing when that was the day right before, as at home nearly every day, and for the first time. It counts from the open day and not from today.
- **A photo opens its place too.** The owner tapped the dots of a day from which only photos are left, and nothing happened (31 December 2026).
  Now the same box opens, with how many photos there are and from when to when. That was the only way missing to name such a place where it is
  seen. The photos of the open place get the ring, or its number does if it has one. What is nearest to the finger wins, dot or number.
- **Photos of several places that lie on each other come apart first,** as "+2" does. Once the map is as close as it goes, the nearest one opens.
- **Dots stay a part of the drawing** and don't become buttons, because a trip can have hundreds of them. So VoiceOver doesn't find them. It gets
  to the same places on the Map, through **Places without a name**.
- **The rows of photos below the map got no button for a name.** A day with nothing but photos would be full of them.
- **A photo never counts as a visit to a place that was saved.** When someone was there comes from the saves alone. Photos add a dot, and
  their days count among all days there. A phone indoors can be off by more than a save, so photos can make a place next door. Up to 200 meters
  from a place they belong to it, and up to 500 as soon as both have the same name. A place can begin
  with an old photo, so two places less than 400 meters apart can become one if a photo was taken between them. No such case is known.
- **It is a row with an arrow and not a button.** A second capsule right below **Name this place** looked crowded, and the owner had found
  too many buttons in one spot before. Rows with an arrow already open trips and years. Its words are as small as the line above them, which the
  owner asked for, and the row is still 44 px high for a finger. On the Map it is a wide button, where nothing else stands below the name.

## A place that no shortcut saved is added by hand

The owner asked on 30 December 2026 how saving places could get better. A web page can't follow anyone, and the shortcuts only save at
fixed times and at known places, so a café in between is easily missed. **Add a place** fills that gap afterwards (`src/screens/AddPlace.tsx`).

- **It is a plus at the top of What happened,** because that is where someone sees that a place is missing. Days with nothing saved open from the
  calendar for it, in gray and without a dot. Before the first known day and after today, nothing opens.
- **Places with a name come first,** those around where someone was that day before all others. Most missed places are known ones, and this
  way takes a tap and a time, also without internet.
- **A new place is a pin on the map,** and not an address. A search would tell a server what someone looks for, and the only outside
  address is the street map. The map moves under a pin that stands still, because a finger covers the spot it touches. **Use this spot**
  waits until single streets can be told apart. Houses only show closer in.
- **Within 200 meters of a known place it is that place,** as for saves. The panel says so before anyone goes on.
- **Only the arrival is needed.** Many remember when they came and not when they left, and nothing is made up for the rest. Where the
  time to leave is known, the stay ends there. Past midnight it is left empty.
- **Between both times they were there,** whatever a shortcut or another place says. What was saved elsewhere meanwhile still shows on
  the day, but takes no hour away from the stay. Where two stays overlap, the one that began later counts, as lunch does during a day
  at work. Until 30 December 2026, before any of this was published, the time someone left counted like one more save. Then half of the
  way home belonged to the café, and a save in the same minute could take all its hours away. People enter round times, so that
  happened a lot.
- **Its clock is that of the closest save there,** or else of that day. Someone who flew reads the time off the clock of the place.
- **A name that was given along with it goes away with it,** unless something else is known at that spot. It belongs to nothing any more.
- **Remove asks nothing,** as in the rest of the app. It is added again in a few taps.
- **Added by you** stands on the row in gray, so nobody takes it for a save. The pencil beside it opens one page with the name, the kind,
  the times and **Remove this place**. The name and the kind count for every day there, as with Rename. An empty name changes nothing.
  Until 30 December 2026, the row had a button for the times and another one for the name. The owner tried it on the iPhone: it worked, but
  there were too many buttons.
- **A save there keeps a button of its own** for the name, on the first row that wasn't added by hand.
- **It counts like a save everywhere:** on the maps, in cities, trips, hours at work and stars (`withAdded` in `src/stats/added.ts`). It is
  kept apart from what came from files, so loading the folder never removes it, and it goes into the backup (version 4). The Data tab
  leaves it out when it looks whether Save places still runs, or it would hide that it stopped.
- **The made-up person can't add one,** because nothing of them is stored.

## Photos stay in Photos

Traces knows when and where photos were taken, and never sees a picture. The number of photos on a day and on a trip hands
the start of the day to the shortcut Show photos, which opens the Photos app at the first picture from then on. That saves
nothing and copies nothing, however many pictures a day has. The date goes with the phone's time zone (`startOfDay` in
`src/data/dates.ts`), because a date alone may be read as midnight in another zone.

**The number itself is the button,** with an arrow behind "photos" because a tap leaves Traces. Until 29 December 2026 a wide
button stood below the numbers. The owner found it out of place, and Apple keeps buttons of that width for the main action of
a page. It also stood on days without photos, where it would have opened a later day. A small button beside the number, a shade
behind it, and a button on each row of photos were turned down. The price: the days since the last Sunday have no number yet,
because Save photo places runs once a week.

If the photos of a day were deleted since, the shortcut opens the next later one. It could look for the end of the day as well,
but then it would end with nothing to open, and Photos shows the date of every picture anyway.

Turned down: picking photos into the page, which would load every picture into the app, and showing all of a day's photos
inside Shortcuts, which has to load each one first. The second stays as the way out if Photos can't be swiped from there.

## A screen that fails leaves a way back

An independent review on 23 December 2026 found that one photo with a wrong date could empty the whole app, and that it
stayed empty after opening it again, because the app remembers for three hours where someone was. The cause is fixed. Since
then `src/ui/Rescue.tsx` also stands around everything: if any screen can't be drawn, it says so, forgets the place, and
offers a button that opens the app again. The data isn't touched.

Since 24 December 2026, the app also says when it can't open its storage, and that nothing was deleted. That page stands alone, with
a button that opens the app again. Before, the made-up person came up, and then a line below its map, as if everything of
one's own were gone. When another window with an older version holds the storage, the app asks to close that one, and then goes on by
itself. When the storage doesn't answer for eight seconds, it says that too.

A name or note that can't be stored, as on a full phone, stays in its form, which says so. Before, the form closed as if all was
well. Only the map's place says so when a map fails, and the rest of the page stays.

## What goes into the app is checked first

The owner asked on 24 December 2026 whether the libraries and the ways of working are the latest recommended ones. The code
was, and what surrounds it changed:

- **A new release has to be a week old** (`min-release-age` in `.npmrc`). Hacked releases of well-known libraries are usually
A photo that is deleted later still counts for its day and place. The owner is fine with that, because they were there.

  found within days, and one in this app could read everything it knows, whatever the app promises. An urgent fix can be let
  through by its name with `min-release-age-exclude`. Libraries may not run anything of their own when installed, either, and
  every one comes from npm itself. The version of Node is an exact one (`.node-version`), so it waits its week too.
- **Three jobs publish** (`publish.yml`). One only builds the app, one checks it in a place of its own, and one publishes what
  the first one built, once the other has passed. So the job that publishes runs no library, and what only checks the app
  can't change it. Each step is
  pinned to an exact commit, as [GitHub recommends](https://docs.github.com/en/actions/reference/security/secure-use), because
  a version such as v7 can be moved to other code.
- **The browser checks belong to the project** (`e2e/`). Before, the scripts that tap through the app lay in a temporary folder
  of one laptop. Now they run before every publish. They fail when the app asks any address other than its own and the
  street map, and with streets switched off when it asks any at all.
- **A warning stops a publish, and so does a wrong type in a test.** Reading past the end of a list has to be dealt with
  (`noUncheckedIndexedAccess`), because it ends in an empty screen. The other setting that TypeScript proposes for new projects,
  `exactOptionalPropertyTypes`, stayed out: of the 57 places it pointed at, none was a mistake.
- **Trends comes in a part of its own.** Its charts are as large as the rest of the app. Opening the app takes about 5% less
  work this way, and until the part is there, the page before stays. The parts that weren't needed yet are fetched quietly after
  the first screen. On a very first visit there is no copy for offline use yet, and Trends said that it could not be shown once the
  connection was gone.
- **A check has to be able to fail.** On the same day ten reviewers went through the whole project, each through one part of it.
  One of them broke the app on purpose. Of 20 breaks that anyone would see, such as the steps of another day, 18 passed all 360
  tests, because those had grown around rare cases. Now the plain numbers have tests as well. A fix needs a second
  look as well: three more reviewers saw only what the first ten had led to, and found over a dozen mistakes that came with it,
  such as long holidays that were no trips any more.

Turned down for now:

- **React's compiler.** It is optional, opening the app was no faster with it, and the app got 6% larger.
- **Temporal,** the new way to handle dates. iPhones have it only since iOS 27.3 of 14 December 2026, and on an older one the
  app wouldn't open. Nearly all of our own date handling is in `src/data/dates.ts`, so it can change there one day.

Version 6.4 of the React plugin for Vite had to wait for the library that made the copy for offline use. Without that one, it can come with the
next round. npm names no security notices any more.

## Days can't be marked any more

A day could be marked as holiday, leave or sick, and then stayed out of the findings, the typical week and the cities side by
side. The owner found that incomplete and didn't use it, and dropped it on 29 December 2026: they take little leave, and
their holidays are trips.

- **Nothing is worse without the marks.** The typical week and most findings use the day in the middle, which a few unusual days hardly
  move. In the made-up person's year, 12 sick days in one month changed the typical week by about 1%, and the findings hardly.
- **A note says more.** "Fever" in a note is found by the search, which also says how many such days there are.
- **A day that was marked keeps the word in its note,** as in "Sick. Soup from Lena" (`noteWithMark` in `src/data/entries.ts`). So does
  a day from an older backup. Only a note that is nearly 500 letters long stays as it was, because a longer one would not come back
  from a backup.
- **Such a word never takes the place of a note.** When a backup with a mark meets a note for the same day, the note stays, with the word
  in front of it (`joinNotes`).

## Trips are days in a row away from the cities of everyday life

Home is always such a city. A second one is, once it has a tenth of the days of the last year and at least three separate
stays, so someone with one home city has trips too, also in their first months here.

- **A city also counts for the time in which it was one.** People move and change jobs. So a former city is part of everyday
  life where it has a tenth of the days that are known in the twelve months around, in at least eight different weeks
  (`everydayAt` in `src/stats/cities.ts`). Three different months were tried first, and a holiday from the end of June to
  the beginning of August was no trip any more. Before, someone who spent their weekends in a new city got every past weekend
  in the old one as a trip, and a finished year changed its story.
- **A day without saves ends a trip,** because nobody knows where that day was spent.
- **So does a night at home.** An outing on Saturday and another one on Sunday are two trips and no weekend away.
- **A trip's name is kept with one of its days,** and the trip is found again from the saves. So it can grow when more files
  arrive, and keep its name.

**Change days** on a trip's page picks another first or last day. The owner asked on 29 December 2026 whether a day can be
added or removed. Two menus can do all of it: add days, take them out at either end, and make two trips one.

- **Each day keeps what was said about it:** it is the first day of a trip, a later one, or in none. A list of trips with a
  beginning and an end was the other way. It needs an id for each trip and a rule for what happens when new files move a trip that
  Traces finds itself. With the days there is one rule for both kinds: what was said counts, and Traces decides about the
  other days as before (`tripsOf` in `src/stats/trips.ts`).
- **Every day of the chosen trip is said,** and not only what changed. So no file that is loaded later moves it. Only new days
  after its end join it, as long as they were spent away and nothing was said about them, because a trip may still go on.
- **The menus never cut another trip.** They offer free days up to two weeks away, and a trip nearby only as a whole. A trip
  that is in the way ends the list.
- **Only days with data are offered,** the same ones that are listed below the menus. At first any day up to today could be chosen.
  Then a trip could end up with nothing but days that nothing is known about, and it was in no list any more.
- **Nothing is lost by trying.** The menus lead back to where a trip was, and a trip that was joined and let go again is there as
  before, with its name (`changeTrip`). `tests/trips.test.ts` makes about 2,000 random changes to made-up trips and checks after each
  that exactly the chosen trip is there and that no other one moved.
- **A day in the middle can't be taken out,** and neither can the only day of a trip. The first would make two trips, which a day at
  home does by itself, and nobody has asked for either.
- **A chosen day at home counts as away,** because the person says so. The trip is still called by where it went, and by home
  only when there is nothing else.

## Called Traces

Until 21 December 2026 the app was called My Dashboard. Now it is **Traces**, with the line *Where the days go*: saves,
steps and the line on the map are traces of the days, and the app follows them back. The icon is a grid of days in the
color the app uses for places, with a line that traces a path through them.

The name came with a new address, `amitoriginal.github.io/traces/`, and a folder in iCloud Drive named after it. Both
were cheap to change while only one shortcut existed, and would have been expensive later. The app's storage started
empty at the new address and was filled again from the folder, and backups that carry the old name still load. GitHub
forwards the old repository page, but not the old web address.

The name and icon appear only where someone meets the app, and on the page About Traces, whose version is the time
the running copy was built, in the phone's own time. A first visit opens with a welcome screen, once and only while
the sample data is shown, the way Apple's own apps greet: the icon, the name, *Where the days go*, one line on what
the app does, its three privacy promises, and two buttons, *Look around* and *Use my own data*. A small welcome above
the sample data came first, but on a phone it sat below the map, against the tab bar, and wasn't seen. It stays as a
reminder that the data is a sample. Screen headers keep the name of the screen, as in Apple's own apps. Once own files are
there, every day, trip and place that was open in the sample is closed.
