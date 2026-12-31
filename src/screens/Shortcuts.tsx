import { useState, type ReactNode } from 'react'
import { Card } from '../ui/parts'
import { RUNS, SAVE_PHOTOS_YEAR, SAVE_STEPS, SAVE_STEPS_YEAR } from '../ui/shortcuts'

/** What Siri makes a shortcut from, one file for each. The notes link to the same files, so every description is written once. */
const FOR_SIRI = import.meta.glob<string>('../siri/*.txt', { query: '?raw', import: 'default', eager: true })
const descriptionOf = (shortcut: string) => FOR_SIRI[`../siri/${shortcut.toLowerCase().replaceAll(' ', '-')}.txt`]?.trim()

/** Marks a value that is inserted in Shortcuts, as opposed to text that is typed. */
const V = ({ children }: { children: ReactNode }) => <mark>{children}</mark>
/** The name of a file. On two lines, nobody could tell whether a space belongs in between. */
const Name = ({ children }: { children: ReactNode }) => <span className="whole">{children}</span>

const SAVE_FILE = (
  <li>
    <b>Save File</b>: the Renamed Item
    <ul>
      <li>Ask Where To Save: off. Only then you can choose the folder.</li>
      <li>Folder: Traces, in iCloud Drive</li>
      <li>Overwrite If File Exists: on</li>
    </ul>
  </li>
)

/** Shortcuts has no such action to add. The block shows up by itself, once its value is used somewhere. */
const RECEIVE = <>The block <b>Receive</b> appears at the top by itself, as soon as you insert <V>Shortcut Input</V>. Let it receive only Text, and if there’s no input: Continue.</>

const FORMAT_TODAY = (
  <li>
    <b>Format Date</b>: Current Date
    <ul><li>Date Format: Custom, Format String: <code>yyyy-MM-dd</code></li></ul>
  </li>
)

interface Guide {
  title: string
  actions: ReactNode
  run: ReactNode
  history?: ReactNode
  historyTitle?: string
  /** The shortcut that `history` makes, if it is one of its own. */
  historyShortcut?: string
  extra?: ReactNode
  check: ReactNode
}

const GUIDES: Guide[] = [
  {
    title: '1. Save places',
    actions: (
      <>
        <li>
          <b>Get Current Location</b>
          <ul><li>Precision: Nearest Hundred Meters</li></ul>
        </li>
        <li>
          <b>Text</b>, all on one line:
          <pre><V>Current Date</V> | <V>Current Location › Latitude</V> | <V>Current Location › Longitude</V> | <V>Current Location › City</V></pre>
          <ul><li>Tap the date. Date Format: ISO 8601, Include ISO 8601 Time: on</li></ul>
        </li>
        <li>
          <b>Append to Text File</b>: the Text
          <ul>
            <li>Folder: Traces, File Path: <Name>places-<V>Current Date</V>.txt</Name></li>
            <li>Tap that date. Date Format: Custom, Format String: <code>yyyy-MM</code>, with a capital MM. Each month then gets its own file.</li>
            <li>Make New Line: on</li>
          </ul>
        </li>
      </>
    ),
    run: <p>Time of Day, several times a day, such as 9:00, 12:30, 15:00, 19:30 and 21:30, and Charger, when it is connected and disconnected. Add Arrive and Leave for every home and workplace, also in a second city, so the app knows exactly when you travel. Do this one first, because missed saves cannot be filled in later.</p>,
    extra: (
      <>
        <p>Add weather, battery or the song that is playing to the end of the same line. Start each with its name:</p>
        <pre> | weather <V>Weather Conditions › Temperature</V> <V>Weather Conditions › Condition</V> | battery <V>Battery Level</V> | song <V>Current Song › Title</V></pre>
        <p>The values come from <b>Get Current Weather</b>, <b>Get Battery Level</b> and <b>Get Current Song</b>, placed before the Text.</p>
        <p>The Day tab can also show when Sleep mode went on and off, or when you got into the car. Add this to the end of the line:</p>
        <pre> | event <V>Shortcut Input</V></pre>
        <p>{RECEIVE}</p>
        <p>Let your other shortcuts and automations hand it a word: add a <b>Text</b> such as “sleep”, “wake up”, “Car connected” or “Car disconnected”, then <b>Run Shortcut</b>: Save places, with that Text as its input.</p>
        <p>A car needs two Bluetooth automations: one for <b>Connected</b> and one for <b>Disconnected</b>, each with its own Text. The Day tab makes one ride of the two.</p>
      </>
    ),
    check: <p>Run it twice. This month’s file, such as places-2026-12.txt, should have two lines, each with a date, two numbers and a city.</p>,
  },
  {
    title: '2. Save steps',
    actions: (
      <>
        <li>
          <b>Find Health Samples</b>
          <ul>
            <li>Type is Steps</li>
            <li>Start Date is in the last 60 days</li>
            <li>Unit: count. Group by: Day, Fill Missing: off</li>
          </ul>
        </li>
        <li><b>Set Variable</b>: name it Steps</li>
        <li>Add both actions again for <b>Walking + Running Distance</b> (Unit: km, name it Distance) and for <b>Flights Climbed</b> (Unit: count, name it Floors). Set every unit: without one, the search finds nothing. Put the action <b>Nothing</b> before each of these two searches, or they only look through what was found before.</li>
        <li>
          <b>Text</b>:
          <pre>saved <V>Current Date</V>{'\n'}steps{'\n'}<V>Steps › Start Date</V>{'\n'}<V>Steps › Value</V>{'\n'}distance km{'\n'}<V>Distance › Start Date</V>{'\n'}<V>Distance › Value</V>{'\n'}floors{'\n'}<V>Floors › Start Date</V>{'\n'}<V>Floors › Value</V></pre>
          <ul><li>Tap each date. Date Format: ISO 8601</li></ul>
        </li>
        {FORMAT_TODAY}
        <li><b>Set Name</b> of the Text: <Name>health-<V>Formatted Date</V></Name></li>
        {SAVE_FILE}
      </>
    ),
    run: <p>By hand. When your steps are behind, the Data tab says so, with a button that runs it by name, so name it exactly “Save steps”. Each run saves the last 60 days into a new file, so nothing is replaced. Do not give it a fixed time: an iPhone blocks Health while it is locked.</p>,
    historyTitle: 'Past years, and after a long break',
    historyShortcut: SAVE_STEPS_YEAR,
    history: (
      <>
        <ol className="steps">
          <li>Duplicate Save steps, and name the copy exactly “Save steps year”.</li>
          <li>At the top, add <b>Ask for Input</b>: Text, “Which year?”</li>
          <li><b>Text</b>: <V>Provided Input</V>-01-01. Then <b>Get Dates from Input</b>, and <b>Set Variable</b>: year start</li>
          <li><b>Adjust Date</b>: add 1 year to <V>year start</V>. Then <b>Set Variable</b>: year end</li>
          <li>In all three searches, set Start Date is between <V>year start</V> and <V>year end</V>.</li>
          <li>Set the name to <Name>health-<V>Provided Input</V></Name> instead of the date.</li>
        </ol>
        <p>Type the year in four digits, such as 2025. Run it for this year, then for each earlier year, newest first, until a file comes out empty. A name that is only the year tells Traces that the file starts at midnight on 1 January. Keep this shortcut: after a break of more than two months, the Data tab asks you to run it again, and names the years in the order to run them.</p>
        <p>If a run stops because of the amount of data, turn on Settings › Apps › Shortcuts › Advanced › Allow Sharing Large Amounts of Data, and run it again.</p>
      </>
    ),
    check: <p>Open the newest health file, such as health-2026-12-22.txt. Under each word there should be a list of dates, then the same number of values.</p>,
  },
  {
    title: '3. Save screen time',
    actions: (
      <>
        <li>{RECEIVE}</li>
        <li>
          <b>If</b> <V>Shortcut Input</V> has any value:
          <ul><li><b>Get Dates from Input</b>, then <b>Set Variable</b>: name it Day</li></ul>
          Otherwise:
          <ul><li><b>Adjust Date</b>: subtract 1 day from Current Date, then <b>Set Variable</b>: Day</li></ul>
        </li>
        <li><b>Adjust Date</b>: Get Start of Day of <V>Day</V>. Then <b>Set Variable</b>: Day</li>
        <li><b>Adjust Date</b>: add 1 day to <V>Day</V></li>
        <li>
          <b>Get App &amp; Website Activity</b>
          <ul><li>in between <V>Day</V> and <V>Adjusted Date</V>, Type: Apps</li></ul>
        </li>
        <li><b>Text</b>: <V>App &amp; Website Activity</V></li>
        <li>
          <b>Format Date</b>: <V>Day</V>
          <ul><li>Date Format: Custom, Format String: <code>yyyy-MM-dd</code></li></ul>
        </li>
        <li><b>Set Name</b> of the Text: <Name>screentime-<V>Formatted Date</V></Name></li>
        {SAVE_FILE}
      </>
    ),
    run: <p>Time of Day, 11:00, every day, and name it exactly “Save screen time”. If a day goes missing, the Data tab says so, with a button that saves that day. The iPhone keeps only about four weeks of screen time, so older days cannot be added later.</p>,
    extra: (
      <>
        <p>Hour by hour, so Day and Map can show when and where you used your phone. Replace actions 4 to 6 with these:</p>
        <ol className="steps">
          <li>
            <b>Repeat</b> 24 times. Put these inside:
            <ul>
              <li><b>Calculate</b>: <V>Repeat Index</V> - 1. Then <b>Set Variable</b>: Hour</li>
              <li><b>Adjust Date</b>: add <V>Hour</V> hours to <V>Day</V>. Then <b>Set Variable</b>: From</li>
              <li><b>Adjust Date</b>: add 1 hour to <V>From</V></li>
              <li><b>Get App &amp; Website Activity</b>: in between <V>From</V> and <V>Adjusted Date</V>, Type: Apps</li>
              <li><b>Text</b>, on two lines:</li>
            </ul>
            <pre>hour <V>Hour</V>{'\n'}<V>App &amp; Website Activity</V></pre>
          </li>
          <li><b>Combine Text</b>: <V>Repeat Results</V>, with New Lines</li>
        </ol>
        <p>Then format the date, and name and save the Combined Text as before.</p>
      </>
    ),
    check: <p>The file should have one app on each line, such as “Safari (1h 35m)”.</p>,
  },
  {
    title: '4. Save photo places',
    actions: (
      <>
        <li>
          <b>Find Photos</b>
          <ul>
            <li>Date Taken is in the last 14 days</li>
            <li>Is Not a Screenshot</li>
            <li>Sort by: Date Taken, Order: Oldest First</li>
          </ul>
        </li>
        <li>
          <b>Repeat with Each</b>: Photos. Put these two inside:
          <ul>
            <li><b>Get Details of Images</b>: Location of <V>Repeat Item</V></li>
            <li><b>Text</b>, on one line:</li>
          </ul>
          <pre><V>Repeat Item › Date Taken</V> | <V>Location › Latitude</V> | <V>Location › Longitude</V></pre>
          <ul><li>Tap the date. Date Format: ISO 8601, Include ISO 8601 Time: on</li></ul>
        </li>
        <li><b>Combine Text</b>: <V>Repeat Results</V>, with New Lines</li>
        {FORMAT_TODAY}
        <li><b>Set Name</b> of the Combined Text: <Name>photos-<V>Formatted Date</V></Name></li>
        {SAVE_FILE}
      </>
    ),
    run: <p>Time of Day, every Sunday at 11:30 in the morning, or at another time when you normally use your iPhone. It looks back 14 days, so a missed week loses nothing. After a longer break, run Save photos year from the day of the last run. Only dates and positions are saved, not the pictures.</p>,
    historyTitle: 'Past years, and after a long break',
    historyShortcut: SAVE_PHOTOS_YEAR,
    history: (
      <>
        <ol className="steps">
          <li>Duplicate Save photo places, and name the copy “Save photos year”.</li>
          <li>At the top, add <b>Ask for Input</b>: Text, “From which day? Such as 2026-01-01”. Then <b>Set Variable</b>: start</li>
          <li><b>Get Dates from Input</b>: <V>start</V>. Then <b>Set Variable</b>: first day</li>
          <li><b>Adjust Date</b>: add 1 year to <V>first day</V>. Then <b>Format Date</b>: Custom, <code>yyyy-MM-dd</code></li>
          <li><b>Ask for Input</b>: Text, “Up to which day? Tap Done for a whole year.” Tap Show More, and set Default Answer to <V>Formatted Date</V>.</li>
          <li><b>Get Dates from Input</b>: the second <V>Provided Input</V>. <b>Adjust Date</b>: add 1 day, so that this day is included. Then <b>Set Variable</b>: last day</li>
          <li>In Find Photos, set Date Taken is between <V>first day</V> and <V>last day</V>, and add Media Type is Image. Keep the oldest first, or a run that stopped cannot go on from there.</li>
          <li>
            Inside the repeat, below the Text, add <b>Append to Text File</b>: the Text
            <ul>
              <li>Folder: Traces, File Path: <Name>photos-from-<V>start</V>.txt</Name></li>
              <li>Make New Line: on</li>
            </ul>
          </li>
          <li>Delete everything after the repeat. This way, each photo is saved at once.</li>
        </ol>
        <p>Try it with one day of last week first, typed for both questions, and see whether the file is right. Then type the first day of a year, such as 2026-01-01, and tap Done at the second question. For a part of a year, type its last day there. Many photos can take more than an hour. Plug in the iPhone, keep Shortcuts open, and set Auto-Lock to Never in Settings › Display & Brightness until it is done.</p>
        <p>If it stops with an error, nothing is lost. Load the Traces folder, tap <b>Photos</b> in Loaded files, and see beside the file <Name>photos-from-<V>start</V>.txt</Name> up to which day it came. Run it again from that day. If it stops there again, the next picture in Photos may be the reason. Then go on from the day after that picture, which skips the rest of its day.</p>
      </>
    ),
    check: <p>The file should have one line for each photo: a date and two numbers. Photos without a location have only the date.</p>,
  },
  {
    title: '5. Save calendar',
    actions: (
      <>
        <li>
          <b>Find Calendar Events</b>
          <ul><li>Start Date is in the last 7 days</li></ul>
        </li>
        <li>
          <b>Repeat with Each</b>: Calendar Events. Put one <b>Text</b> inside, all on one line:
          <pre><V>Repeat Item › Start Date</V> | <V>Repeat Item › End Date</V> | <V>Repeat Item › Title</V></pre>
          <ul><li>Tap both dates. Date Format: ISO 8601, Include ISO 8601 Time: on</li></ul>
        </li>
        <li><b>Combine Text</b>: <V>Repeat Results</V>, with New Lines</li>
        <li>
          <b>Text</b>:
          <pre>saved <V>Current Date</V>{'\n'}<V>Combined Text</V></pre>
          <ul><li>Tap the date. Date Format: ISO 8601, Include ISO 8601 Time: on</li></ul>
        </li>
        {FORMAT_TODAY}
        <li><b>Set Name</b> of the Text: <Name>calendar-<V>Formatted Date</V></Name></li>
        {SAVE_FILE}
      </>
    ),
    run: <p>Time of Day, once a day in the evening. To leave out a calendar, such as holidays, add a filter: Calendar is not Holidays.</p>,
    history: <p>For past events, change “7 days” to “2 years” and the name to calendar-history. Run it once, then change both back.</p>,
    check: <p>The file should have one line for each event, with two dates and a title.</p>,
  },
  {
    title: '6. Show photos',
    actions: (
      <>
        <li>{RECEIVE}</li>
        <li><b>Get Dates from Input</b>: <V>Shortcut Input</V></li>
        <li>
          <b>Find Photos</b>
          <ul>
            <li>Date Taken is between <V>Dates</V> and <V>Current Date</V></li>
            <li>Sort by: Date Taken, Order: Oldest First</li>
            <li>Limit: on, Get 1 Photo</li>
          </ul>
        </li>
        <li><b>Open Photo</b>: <V>Photos</V></li>
      </>
    ),
    run: <p>Only from Traces. The number of photos on a day and on a trip runs it by name, so name it exactly “Show photos”. It opens Photos at the first picture from that day on. It saves nothing, and no picture comes into Traces.</p>,
    check: <p>Open a day with photos in the Day tab, and tap the number of photos. Photos should open at the first picture of that day.</p>,
  },
]

/** Which shortcut to run when, and then how to make each of them: with a description for Siri, or by hand. */
export function Shortcuts({ guides, onGuides }: { guides: string[]; onGuides: (open: string[]) => void }) {
  const [copied, setCopied] = useState<{ shortcut: string; worked: boolean }>()

  async function copy(shortcut: string, description: string) {
    // Without a safe connection, as with `npm run phone`, there is no clipboard at all.
    const worked = await Promise.resolve().then(() => navigator.clipboard.writeText(description)).then(() => true, () => false)
    setCopied({ shortcut, worked })
  }

  /** The way with Siri, above the steps for making the same by hand. */
  function withSiri(shortcut: string) {
    const description = descriptionOf(shortcut)
    if (!description) return null
    const state = copied?.shortcut === shortcut ? copied : undefined
    return (
      <>
        <div className="siri">
          <div className="card-head">
            <h3>Let Siri make {shortcut}</h3>
            <button className="text-button" aria-label={`Copy the description of ${shortcut}`} onClick={() => copy(shortcut, description)}>Copy</button>
          </div>
          <p role="status">
            {!state ? 'On iOS 27, Siri makes it from a description.'
              : state.worked ? <><b>Copied.</b> In Shortcuts, tap +, and paste it where you describe the shortcut.</>
              : 'This could not be copied. Touch and hold the text below, select all of it and choose Copy.'}
          </p>
          {state?.worked === false && <pre>{description}</pre>}
        </div>
        <p>Or make it by hand:</p>
      </>
    )
  }

  return (
    <>
      <Card title="When each shortcut runs">
        <p className="small">Shortcuts save your data to iCloud Drive, and most run by themselves. About once a week, run {SAVE_STEPS} when the Data tab asks for it, then load the Traces folder there.</p>
        {RUNS.map(({ who, shortcuts }) => (
          <div key={who} className="runs">
            <h3>{who}</h3>
            <dl>{shortcuts.map(({ name, when }) => <div key={name}><dt>{name}</dt><dd className="small">{when}</dd></div>)}</dl>
          </div>
        ))}
      </Card>

      <section className="card guide">
        <h2>How to make them</h2>
        <p className="small">Start with these three steps, then open the guide for each shortcut you want. If you replace an old one, rename that first, and delete it once the new one works.</p>
        <ol className="steps">
          <li>In the <b>Files</b> app, open iCloud Drive and make a folder named <b>Traces</b>.</li>
          <li>Touch and hold that folder and choose <b>Keep Downloaded</b>, so this app can always read it.</li>
          <li>Open <b>Settings › Screen Time › Manage Screen Time</b>, or only Screen Time on iOS 26. If it offers to turn on <b>App &amp; Website Activity</b>, do that. If it offers to turn it off, it is on already.</li>
        </ol>
        <p className="card-note">In the guides, <V>marked words</V> are values you insert. Type all other text in a field exactly as shown.</p>
      </section>

      {GUIDES.map(guide => (
        <section key={guide.title} className="card guide">
          <details open={guides.includes(guide.title)}>
            <summary onClick={e => { e.preventDefault(); onGuides(guides.includes(guide.title) ? guides.filter(g => g !== guide.title) : [...guides, guide.title]) }}>{guide.title}</summary>
            {withSiri(guide.title.replace(/^\d+\. /, ''))}
            <ol className="steps">{guide.actions}</ol>
            <h3>When it runs</h3>
            {guide.run}
            {guide.history && <><h3>{guide.historyTitle ?? 'First time only'}</h3>{guide.historyShortcut && withSiri(guide.historyShortcut)}{guide.history}</>}
            {guide.extra && <div className="extra"><h3>More detail (optional)</h3>{guide.extra}</div>}
            <h3>Check it</h3>
            {guide.check}
          </details>
        </section>
      ))}

      <section className="card guide">
        <h2>Let them run by themselves</h2>
        <ol className="steps">
          <li>Run each shortcut once by hand and choose <b>Always Allow</b>. A locked iPhone cannot show these questions later.</li>
          <li>On iOS 27, open the shortcut, tap <b>Edit</b>, then <b>Automation</b>, and choose when it runs. Tap the arrow next to it: <b>Automation</b> has to be on, and <b>Confirm Before Run</b> off if it is there. Then, under Info › Privacy, turn on <b>Allow Running When Locked</b>.</li>
          <li>On iOS 26, use the <b>Automation</b> tab instead: tap +, choose when it runs, then <b>Run Immediately</b>.</li>
          <li>Save steps, the two for a year and Show photos need no automation. You run them, or a button in Traces does. If you made one from a copy, remove the automation that it may have brought along.</li>
          <li>See whether it works on a locked iPhone: lock it, plug it in, and wait ten seconds. If Save places runs with the charger, this month’s file then ends with a line from that minute.</li>
        </ol>
      </section>
    </>
  )
}
