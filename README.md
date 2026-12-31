# Traces

*Where the days go.*

My iPhone knows where I go, how far I walk and how long I stare at it on the way.
It has never once brought this up, so I built a web page that does.

![Three screens of the app: a day on a 3D map, the diary, and weeks between two cities](docs/screenshot.webp)

<sub>The person in the pictures is made up, and so is the long way home every Friday. Map by [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright). Country borders from
[Natural Earth](https://www.naturalearthdata.com/), whose maps are free for anyone. Cities near your photos from
[GeoNames](https://www.geonames.org), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shortened for
this app.</sub>

**[Open the app](https://amitoriginal.github.io/traces/).** It says hello once, then starts with the made-up person, so
you can look around before telling it anything about yourself.

## What you get

- **Day:** replay any day on a map, with its meetings, photos, Sleep mode and screen time. Press play and watch yourself go to
  work and come back. The plot is thin, but the lead is excellent. If your phone missed a scene, add the place yourself: pick
  one that you've named before, or put a pin on the map and say when you were there.
- **Diary:** every day you've had, in one long list that you never had to write. Scroll through your months, or ask it
  when you were last in Madrid. Each trip gets a page with its own map, and pressing play on that is cheaper than going
  again. Next to each other, the years show which of them had the most new cities, and which had the most sofa. Old photos
  fill in the years before the app existed, down to the city they were taken near.
- **Looking back:** a star marks the days that were different, such as your most steps since February, your return to
  Graz after two years or the earliest end of Sleep mode in months. Most days get no star, and nobody makes a fuss about it. The Day tab also
  brings up this date in earlier years.
- **Map:** where you spend your days, walk, take photos and scroll. At least two of these are the sofa. Pick a year or a month, and
  it adds up your steps, trips and highlights, like a report card that nobody signs.
- **Recap:** the same year or month, a trip, or all of your years at once, as a few cards for your friends. A giant 2026 is made of 365 squares, one for each day, your floors
  become a mountain, and you find out whether you were a mountain goat or a house cat. Your home, work, exact places, notes and moods stay out of
  it, and so do the hours on the sofa.
- **Cities,** in Trends: for everyone who works in one city and lives in another. Every week in colors, both cities side by side,
  and exactly how much of your life happens on the way between them. Sit down first. A third city gets its own color.
  With a fourth, please consider going home.
- **Trends:** finds patterns, such as walking more at weekends, and compares you with yourself in the same weeks of last
  year. When it doesn't have enough days to be sure, it says so. For a dashboard, that counts as character.
- **Your own words:** name your places and say what they are, so it can count your hours at work. A name you gave once
  is a button the next time. Tap a number or a photo on the map of a day to do it right there, to see when you were there before, and how many
  days ended up in the same café. Or let the Map lead you from one nameless place to the next, for evenings when nothing is on. Write a note on a day,
  or say how it was with one of five faces, for days that leave no words. And give a trip a name, or another first and last day,
  because you decide when a holiday is over, at least in here. The app can't tell that Tuesday was a fever, but it
  listens. A few taps save it all as a backup next to your other files.

The controls are made of glass that looks like Apple's, so your bad habits have never been this well presented. Light or
dark follows your iPhone, unless you know better.

## How it works

1. Apple's Shortcuts app quietly saves your data to a folder in iCloud Drive ([how to make the shortcuts](docs/shortcuts.md)). Steps wait for a tap, because the Health
   app keeps them anyway and the **Data** tab tells you when they're behind.
2. You open this page, put it on your Home Screen, because Safari alone forgets everything after a week without you, go to
   **Data**, tap **Load Traces folder** and pick the folder.
3. Charts happen.

Your old photos already know where you've been. With a cable and a laptop with Windows, the years before the app take one
afternoon coffee ([how](docs/shortcuts.md#old-photos-from-a-laptop-with-windows)).

Why isn't it a real app? Keeping your own app on your own phone costs $99 a year. This costs about four taps.

## Who sees your data

You do. There is no account, no newsletter and no server that could receive your data. The files themselves lie in your
iCloud Drive, where Apple holds the keys until you turn on Advanced Data Protection. The page can't contact anyone
except one free map service for the streets, which you can switch off in the **Settings** behind the **Data** tab. That service receives
the areas you look at, your IP address and the page's address, but never your steps, photos, calendar or exact places. GitHub, which delivers the page, sees when it is
opened or looks for a new version, like any website. The app states its privacy promises on its welcome screen and on the page **About
Traces** behind the Data tab, and explains the street map in the **Settings** there.

## Try it

```sh
npm install
npm run dev
```

No data yet? Load `test-data/Traces` in the **Data** tab, a few weeks in the life of someone who doesn't exist and
still walks more than most of us. It even comes with their backup, so their flat already has a name.

For an iPhone on the same Wi-Fi, run `npm run phone` and open the "Network" address it prints.

## The serious part

- [Which files it reads](docs/files.md)
- [How to make the shortcuts](docs/shortcuts.md)
- [Why it's built this way](docs/decisions.md)
- [What an iPhone allows, with sources](docs/iphone.md)
- [What works, what's untested and what's next](docs/status.md)
