import { useContext, type ReactNode } from 'react'
import { BUILT } from '../built'
import { catchUp, type CatchUp } from '../data/catchUp'
import { addDays, formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { counted, formatMoment, formatVersion } from '../ui/format'
import { CAN_PICK_FOLDER, type FileLoader } from '../ui/loader'
import { Card, Chevron, DATA_PAGES, Glyph, type DataPage } from '../ui/parts'
import { runShortcut, SAVE_SCREEN_TIME, SAVE_STEPS, SAVE_STEPS_YEAR } from '../ui/shortcuts'
import { StoredHere } from '../ui/stored'
import { useUpdate } from '../ui/update'
import { BACKUP_STEPS, useBackup, type BackupSaving } from '../ui/useBackup'
import { useToday } from '../ui/useToday'

const DAYS = 30
/** What the main button of this tab does, as a sentence says it. */
const LOAD = CAN_PICK_FOLDER ? 'load the Traces folder' : 'choose the new files'

function Coverage({ model }: { model: Model }) {
  const { lastDay, steps, screen, data } = model
  const days = Array.from({ length: DAYS }, (_, i) => addDays(lastDay, i - DAYS + 1))
  const rows = [
    { name: 'Steps', color: 'var(--steps)', has: new Set(steps.map(d => d.date)) },
    { name: 'Places', color: 'var(--places)', has: new Set(data.points.map(p => p.day)) },
    { name: 'Screen time', color: 'var(--screen)', has: new Set(screen.map(d => d.date)) },
  ]
  return (
    <div className="coverage">
      {rows.map(row => {
        const count = days.filter(d => row.has.has(d)).length
        return (
          <div key={row.name}>
            <div className="split"><span>{row.name}</span><span className="small">{count === DAYS ? 'complete' : `${DAYS - count} ${DAYS - count === 1 ? 'day' : 'days'} missing`}</span></div>
            <div className="cells" role="img" aria-label={`${row.name}: ${count} of ${DAYS} days`}>
              {days.map(d => <i key={d} title={formatDay(d)} className={row.has.has(d) ? 'has' : undefined} style={row.has.has(d) ? { background: row.color } : undefined} />)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * What the steps row says. Save steps year asks which year to save, so a long gap names the years to give it, in the
 * order to run them: this tab only knows the newest saved day, so a newer year run first would hide an older gap.
 */
function stepsBehind({ ends, years }: NonNullable<CatchUp['steps']>, today: DayKey) {
  const run = years ? ` Run ${SAVE_STEPS_YEAR} for ${years.join(', then for ')}${years.length > 1 ? ', in this order' : ''}` : ''
  if (!ends) return years ? `No steps yet.${run}, and for earlier years if you like.` : 'No steps yet.'
  // A day from another year shows its year, or it reads as this year.
  const day = formatDay(ends, ends.slice(0, 4) === today.slice(0, 4) ? undefined : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return `Steps are missing after ${day}${years ? `, more than Save steps reaches back.${run}.` : '.'}`
}

/**
 * Something that is missing, with a button that runs the shortcut for it. Whoever comes back from Shortcuts finds the
 * next step in the same place, because the new file only counts once the folder is loaded. The words are true however
 * the run went, because the page never hears about that.
 */
function MissingRow({ text, button, shortcut, day, isStarted, onStart }: { text: string; button: string; shortcut: string; day?: DayKey; isStarted: boolean; onStart: () => void }) {
  return (
    <div className="catch-up-row">
      <p>{isStarted ? <>Once {shortcut} is done, <b>{LOAD}</b> to see the new days.</> : text}</p>
      <a className="button" href={runShortcut(shortcut, day)} onClick={onStart}>{isStarted ? 'Run again' : button}</a>
    </div>
  )
}

/**
 * What the shortcuts could still add, above the button that loads it, and whether names and notes need a backup.
 * Steps are saved by hand, and the button runs Save steps, or Save steps year for a gap longer than 60 days. Screen
 * time saves itself at 11:00, so a missing day of it means a save went wrong, and its button hands over that day.
 */
function CatchUpLines({ model, backup, loader }: { model: Model; backup: BackupSaving; loader: FileLoader }) {
  const today = useToday()
  if (model.data.isSample) return null
  const { steps, screen } = catchUp(model.data, today)
  if (!steps && !screen && !backup.behind && !backup.note) return null
  const saveSteps = steps?.years ? SAVE_STEPS_YEAR : SAVE_STEPS
  const run = (shortcut: string) => ({ shortcut, isStarted: loader.started[shortcut] === today, onStart: () => loader.start(shortcut, today) })
  const [runSteps, runScreen] = [steps && run(saveSteps), screen && run(SAVE_SCREEN_TIME)]
  return (
    <div className="catch-up">
      {steps && runSteps && <MissingRow text={stepsBehind(steps, today)} button={`Run ${saveSteps}`} {...runSteps} />}
      {screen && runScreen && <MissingRow text={`Screen time is missing from ${formatDay(screen)}.`} button={`Save ${formatDay(screen)}`} day={screen} {...runScreen} />}
      {[runSteps, runScreen].some(r => r && !r.isStarted) && <p className="small">Run what is needed, then {LOAD}.</p>}
      {backup.behind && (
        <div className="catch-up-row">
          <p>{backup.backupAt ? 'Your names and notes have changed since the last backup.' : 'Your names and notes have no backup yet.'}</p>
          <button className="button" onClick={backup.save} disabled={backup.state === 'saving'}>Save a backup</button>
        </div>
      )}
      {(backup.behind || backup.note) && <p className="small" role="status">{backup.note ?? BACKUP_STEPS}</p>}
    </div>
  )
}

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
  const { files } = useContext(StoredHere)
  const problems = files.filter(f => f.problems.length).length
  const backup = useBackup(model)
  const isUpdateReady = useUpdate() === 'ready'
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
        <CatchUpLines model={model} backup={backup} loader={loader} />
        <div className="stack">
          <button className="button main" onClick={CAN_PICK_FOLDER ? loader.pickFolder : loader.pickFiles} disabled={loader.state.status === 'reading'}>{CAN_PICK_FOLDER ? 'Load Traces folder' : 'Choose files'}</button>
        </div>
      </Card>

      {/* How complete made-up days are helps nobody. */}
      {!isSample && (
        <Card title="Last 30 days" note={`Up to ${formatDay(model.lastDay, { weekday: 'long', day: 'numeric', month: 'long' })}, the last full day.`}>
          <Coverage model={model} />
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
