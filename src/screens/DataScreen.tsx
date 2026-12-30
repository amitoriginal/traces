import { useContext, type ReactNode } from 'react'
import { BUILT } from '../built'
import { catchUp, PHOTO_DAYS, type CatchUp } from '../data/catchUp'
import { addDays, daysBetween, formatDay, toDayKey } from '../data/dates'
import { isSave } from '../data/parse'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { counted, formatMoment, formatVersion } from '../ui/format'
import type { FileLoader } from '../ui/loader'
import { Card, Chevron, DATA_PAGES, Glyph, type DataPage } from '../ui/parts'
import { openShortcut, runShortcut, SAVE_PHOTO_PLACES, SAVE_PHOTOS_YEAR, SAVE_PLACES, SAVE_SCREEN_TIME, SAVE_STEPS, SAVE_STEPS_YEAR } from '../ui/shortcuts'
import { StoredHere } from '../ui/stored'
import { useUpdate } from '../ui/update'
import { useBackup, type BackupSaving } from '../ui/useBackup'
import { useToday } from '../ui/useToday'

const DAYS = 30

function Coverage({ model, until }: { model: Model; until: DayKey }) {
  const { steps, screen, data } = model
  const days = Array.from({ length: DAYS }, (_, i) => addDays(until, i - DAYS + 1))
  const rows = [
    { name: 'Steps', color: 'var(--steps)', has: new Set(steps.map(d => d.date)) },
    // Without photos and places added by hand. They would hide that Save places has stopped.
    { name: 'Places', color: 'var(--places)', has: new Set(data.points.filter(isSave).map(p => p.day)) },
    { name: 'Screen time', color: 'var(--screen)', has: new Set(screen.map(d => d.date)) },
  ]
  return (
    <div className="coverage">
      {rows.map(row => {
        const count = days.filter(d => row.has.has(d)).length
        return (
          <div key={row.name}>
            <div className="split"><span>{row.name}</span><span className="small">{count === DAYS ? 'complete' : `${counted(DAYS - count, 'day')} missing`}</span></div>
            <div className="cells" role="img" aria-label={`${row.name}: ${count} of ${DAYS} days`}>
              {days.map(d => <i key={d} title={formatDay(d)} className={row.has.has(d) ? 'has' : undefined} style={row.has.has(d) ? { background: row.color } : undefined} />)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** A day from another year shows its year, or it reads as this year. */
const dayOf = (day: DayKey, today: DayKey) => formatDay(day, day.slice(0, 4) === today.slice(0, 4) ? undefined : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/**
 * What the steps row says. Save steps year asks which year to save, so a long gap names the years to give it, in the
 * order to run them: this tab only knows the newest saved day, so a newer year run first would hide an older gap.
 */
function stepsBehind({ ends, years }: NonNullable<CatchUp['steps']>, today: DayKey) {
  const run = years && `Run ${SAVE_STEPS_YEAR} for ${years.join(', then for ')}`
  if (!ends) return { text: 'No steps yet.', run: run && `${run}, and for earlier years if you like.` }
  return { text: `Steps are missing after ${dayOf(ends, today)}.${run ? ` That is too long ago for ${SAVE_STEPS}.` : ''}`, run: run && `${run}.` }
}

/** What the row about photos says. Whatever Save photo places no longer reaches has to come from the shortcut for a year. */
const photosBehind = (last: DayKey, today: DayKey) => ({
  text: `Photo places were last saved on ${dayOf(last, today)}.`,
  run: daysBetween(last, today) > PHOTO_DAYS ? `That is longer ago than ${SAVE_PHOTO_PLACES} looks back, so run ${SAVE_PHOTOS_YEAR} from ${last} as well.` : undefined,
})

/**
 * Something that is missing, with a button that runs the shortcut for it. Whoever comes back from Shortcuts finds the
 * next step in the same place, because the new file only counts once the folder is loaded. The words are true however
 * the run went, because the page never hears about that. What to type, or to run as well, stays there (`run`).
 */
function MissingRow({ text, run, button, shortcut, day, isStarted, onStart }: { text: string; run?: string; button: string; shortcut: string; day?: DayKey; isStarted: boolean; onStart: () => void }) {
  return (
    <div className="catch-up-row">
      <p>{!isStarted && text} {run} {isStarted && <>Once {shortcut} is done, <b>load the Traces folder</b> to see the new days.</>}</p>
      <a className="button" href={runShortcut(shortcut, day)} onClick={onStart}>{isStarted ? 'Run again' : button}</a>
    </div>
  )
}

/**
 * What the shortcuts could still add, above the button that loads it, and whether names and notes need a backup.
 * Steps are saved by hand, and the button runs Save steps, or Save steps year for a gap longer than 60 days. Screen
 * time saves itself at 11:00, so a missing day of it means a save went wrong, and its button hands over that day. The same
 * goes for photo places after a missed Sunday. Places that weren't saved are gone for good, so once Save places has
 * stopped, that comes first.
 */
function CatchUpLines({ model, backup, loader }: { model: Model; backup: BackupSaving; loader: FileLoader }) {
  const today = useToday()
  const stored = useContext(StoredHere)
  if (model.data.isSample) return null
  const { steps, screen, places, photos } = catchUp(model.data, today, stored)
  if (!steps && !screen && !places && !photos && !backup.behind && !backup.note) return null
  const saveSteps = steps?.years ? SAVE_STEPS_YEAR : SAVE_STEPS
  const run = (shortcut: string) => ({ shortcut, isStarted: loader.started[shortcut] === today, onStart: () => loader.start(shortcut, today) })
  const [runSteps, runScreen, runPhotos] = [steps && run(saveSteps), screen && run(SAVE_SCREEN_TIME), photos && run(SAVE_PHOTO_PLACES)]
  return (
    <div className="catch-up">
      {places && (
        <div className="catch-up-row">
          <p>No place was saved after {dayOf(places, today)}. See whether {SAVE_PLACES} still runs by itself. Places that it missed can only be added one by one, in the Day tab.</p>
          <a className="button" href={openShortcut(SAVE_PLACES)}>Open {SAVE_PLACES}</a>
        </div>
      )}
      {steps && runSteps && <MissingRow {...stepsBehind(steps, today)} button={`Run ${saveSteps}`} {...runSteps} />}
      {screen && runScreen && <MissingRow text={`Screen time is missing from ${formatDay(screen)}.`} button={`Save ${formatDay(screen)}`} day={screen} {...runScreen} />}
      {photos && runPhotos && <MissingRow {...photosBehind(photos, today)} button={`Run ${SAVE_PHOTO_PLACES}`} {...runPhotos} />}
      {[runSteps, runScreen, runPhotos].some(r => r && !r.isStarted) && <p className="small">Then load the Traces folder.</p>}
      {backup.behind && (
        <div className="catch-up-row">
          <p>{backup.backupAt ? 'Your names and notes have changed since the last backup.' : 'Your names and notes have no backup yet.'}</p>
          <button className="button" onClick={backup.save} disabled={backup.state === 'saving'}>Save a backup</button>
        </div>
      )}
      {(backup.behind || backup.note) && <p className="small" role="status">{backup.note ?? backup.steps}</p>}
    </div>
  )
}

/** Only Safari on an iPhone has this word. It says whether the page was opened from the Home Screen. */
const isOnlyInSafari = () => (navigator as { standalone?: boolean }).standalone === false

/** A row that leads to a page of its own, with what is worth knowing without opening it. */
function PageRow({ page, state, onPage }: { page: DataPage; state: ReactNode; onPage: (page: DataPage) => void }) {
  return (
    <button className="plain-row split" onClick={() => onPage(page)}>
      <span><b>{DATA_PAGES[page]}</b><small className="small">{state}</small></span>
      <Chevron to="right" />
    </button>
  )
}

/**
 * What someone comes here for about once a week: load the folder, see what is missing, and how complete the last days
 * are. Everything else is needed now and then, so it has a page of its own behind a row that says how things stand.
 */
export function DataScreen({ model, loader, onPage }: { model: Model; loader: FileLoader; onPage: (page: DataPage) => void }) {
  const { files, loadedAt } = useContext(StoredHere)
  const problems = files.filter(f => f.problems.length).length
  const backup = useBackup(model)
  const isUpdateReady = useUpdate() === 'ready'
  const today = useToday()
  const yesterday = addDays(today, -1)
  const loadedOn = loadedAt && toDayKey(new Date(loadedAt))
  const { isSample } = model.data

  const loaded = files.length ? `${counted(files.length, 'file')}${problems ? `, ${problems} with a problem` : ''}` : 'Nothing yet'
  const kept = !backup.count ? 'Nothing yet' : !backup.backupAt ? 'No backup yet' : backup.changedSince ? 'Changed since the last backup' : `Last backup ${formatMoment(backup.backupAt)}`
  const rows: [DataPage, string][] = [
    // Whoever still looks at the sample data has to make them first.
    ['shortcuts', isSample ? 'Start here: they save your data for Traces' : 'When each one runs, and how to make them'],
    ['files', loaded],
    ...(isSample ? [] : [['entries', kept] as [DataPage, string]]),
    ['settings', 'Street map and appearance'],
  ]

  return (
    <>
      <Card title="Load your files" note="Files are read on this device and never uploaded. Loading again only adds what is new.">
        {isOnlyInSafari() && <p className="catch-up"><span><b>First put Traces on the Home Screen.</b> Tap Share, then Add to Home Screen. In Safari alone, everything here is deleted after a week without a visit.</span></p>}
        <CatchUpLines model={model} backup={backup} loader={loader} />
        <div className="stack">
          <button className="button main" onClick={loader.pickFolder} disabled={loader.state.status === 'reading'}>Load Traces folder</button>
        </div>
      </Card>

      {/* How complete made-up days are helps nobody. */}
      {!isSample && (
        // Up to yesterday, and not to the last loaded day. Otherwise all looks complete right before it is loaded again.
        <Card title="Last 30 days" note={`Up to yesterday, ${dayOf(yesterday, today)}.${loadedOn && loadedOn < today ? ` The folder was last loaded on ${dayOf(loadedOn, today)}.` : ''}`}>
          <Coverage model={model} until={yesterday} />
        </Card>
      )}

      <section className="card" aria-label="More about your data">
        <ul className="list">{rows.map(([page, state]) => <li key={page}><PageRow page={page} state={state} onPage={onPage} /></li>)}</ul>
      </section>

      {/* In the app's own green, so privacy stands out here too. */}
      <section className="card privacy about-row" aria-label={DATA_PAGES.about}>
        <Glyph name="shield" />
        <PageRow page="about" state={isUpdateReady ? 'Private by design. A new version is ready.' : `Private by design. Version ${formatVersion(BUILT)}`} onPage={onPage} />
      </section>
    </>
  )
}
