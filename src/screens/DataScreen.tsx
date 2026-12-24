import { useLiveQuery } from 'dexie-react-hooks'
import { memo, useRef, useState } from 'react'
import { catchUp, type CatchUp } from '../data/catchUp'
import { addDays, formatDay } from '../data/dates'
import { backupSaved, db, deleteEverything, showAgain } from '../data/db'
import { countEntries, describeEntries, toBackupText } from '../data/entries'
import { setSetting, useSetting } from '../data/settings'
import { STREETS_NOTE } from '../map/MapFrame'
import type { DayKey, FileNote } from '../data/types'
import type { Model } from '../model'
import { nameOfHidden } from '../stats/onThisDay'
import { shareBackup } from '../ui/backup'
import { BUILT } from '../built'
import { formatMoment, formatVersion } from '../ui/format'
import type { FileLoader } from '../ui/loader'
import { Card, Glyph, Switch, update } from '../ui/parts'
import { Promises } from '../ui/Privacy'
import { runShortcut, SAVE_SCREEN_TIME, SAVE_STEPS, SAVE_STEPS_YEAR } from '../ui/shortcuts'
import { lookForUpdate, useUpdate, type UpdateState } from '../ui/update'
import { useToday } from '../ui/useToday'

const DAYS = 30

const UPDATE_WORDS: Partial<Record<UpdateState, string>> = {
  looking: 'Checking…',
  downloading: 'Downloading a new version…',
  newest: 'This is the newest version.',
  ready: 'A new version is ready.',
  unreachable: 'Could not check. Connect to the internet and try again.',
}

/** A Home Screen app has no reload button, so it looks for a new version here, and by itself now and then. */
function CheckForUpdates() {
  const state = useUpdate()
  if (state === 'none') return null
  return (
    <>
      <p className="small" role="status">{UPDATE_WORDS[state]}</p>
      {state === 'ready'
        ? <button className="button" onClick={update}>Update</button>
        : <button className="button" onClick={lookForUpdate} disabled={state === 'looking' || state === 'downloading'}>Check for updates</button>}
    </>
  )
}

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
 * The list of loaded files, which grows to hundreds of rows. It is drawn again only when the files change, and not each
 * time the Data tab is, such as when a load starts.
 */
const FileTable = memo(function FileTable({ files }: { files: FileNote[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th scope="col">File</th><th scope="col">Found</th></tr></thead>
        <tbody>{files.map(f => <tr key={f.name}><td>{f.name}</td><td>{f.found}</td></tr>)}</tbody>
      </table>
    </div>
  )
})

type BackupState = 'idle' | 'saving' | 'downloaded' | 'failed'

/** Every backup holds everything, so the old file can go. Keep Both does no harm either: the newest one counts. */
const BACKUP_STEPS = 'In the menu that opens, choose Save to Files, then the Traces folder. If your iPhone asks, choose Replace.'

/** Saving a backup of names and notes. The reminder at the top and the card further down share it, so both see one state. */
function useBackup(model: Model) {
  const times = useLiveQuery(async () => ({ changed: (await db.meta.get('entriesChangedAt'))?.value, saved: (await db.meta.get('backupSavedAt'))?.value }), [])
  const [state, setState] = useState<BackupState>('idle')
  const count = countEntries(model.data)
  const changedSince = Boolean(times?.saved && times.changed && Date.parse(times.changed) > Date.parse(times.saved))
  // Safari opens the share menu only right after a tap, so the file is made from what is already loaded, without waiting.
  const save = async () => {
    setState('saving')
    try {
      const savedAt = new Date().toISOString()
      const handed = await shareBackup(toBackupText(model.data, savedAt))
      if (handed !== 'cancelled') await backupSaved(savedAt)
      setState(handed === 'downloaded' ? 'downloaded' : 'idle')
    } catch (error) {
      console.error('The backup could not be handed over', error)
      setState('failed')
    }
  }
  const note = state === 'downloaded' ? 'The backup is in Downloads. In the Files app, move it to the Traces folder.'
    : state === 'failed' ? 'The backup could not be made. Please try again.' : undefined
  /** Names and notes that no backup holds yet. */
  const behind = !model.data.isSample && count > 0 && times !== undefined && (!times.saved || changedSince)
  return { times, state, count, changedSince, behind, note, save }
}

type BackupSaving = ReturnType<typeof useBackup>

/** Names, notes and marks live only in this browser. A backup in the Traces folder keeps them safe. */
function YourEntries({ model, backup }: { model: Model; backup: BackupSaving }) {
  const { times, state, count, changedSince, note, save } = backup
  const what = describeEntries(model.data)
  return (
    <Card title="Your names and notes" note="They are kept only in this app. When you load the Traces folder, a newer backup there restores them, for example on a new phone.">
      <p className="small">{count ? `${what.charAt(0).toUpperCase()}${what.slice(1)}.` : 'Nothing yet. Name places in the Day or Map tab, and write notes about days in the Day tab.'}</p>
      {times?.saved && <p className="small">Last backup {formatMoment(times.saved)}.{changedSince && ' There are changes since then.'}</p>}
      <div className="stack"><button className="button" onClick={save} disabled={!count || state === 'saving'}>Save a backup</button></div>
      <p className="small" role="status">{note ?? BACKUP_STEPS}</p>
    </Card>
  )
}

/** What someone hid from "On this day", so each of it can come back. */
function HiddenMemories({ model }: { model: Model }) {
  const { hidden } = model.data
  // The pressed row is gone afterwards, so the focus goes to the title of the list.
  const title = useRef<HTMLElement>(null)
  if (!hidden.length) return null
  return (
    <section className="card">
      <details>
        <summary ref={title}>{hidden.length} hidden from On this day</summary>
        <ul className="list">
          {hidden.map(h => (
            <li key={h.id} className="split">
              <span>{nameOfHidden(model, h)}</span>
              <button className="text-button" onClick={async () => { await showAgain(h.id); title.current?.focus({ preventScroll: true }) }} aria-label={`Show again: ${nameOfHidden(model, h)}`}>Show again</button>
            </li>
          ))}
        </ul>
      </details>
    </section>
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
      <p>{isStarted ? <>Once {shortcut} is done, <b>load the Traces folder</b> to see the new days.</> : text}</p>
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
      {[runSteps, runScreen].some(r => r && !r.isStarted) && <p className="small">Run what is needed, then load the Traces folder.</p>}
      {backup.behind && (
        <div className="catch-up-row">
          <p>{backup.times?.saved ? 'Your names and notes have changed since the last backup.' : 'Your names and notes have no backup yet.'}</p>
          <button className="button" onClick={backup.save} disabled={backup.state === 'saving'}>Save a backup</button>
        </div>
      )}
      {(backup.behind || backup.note) && <p className="small" role="status">{backup.note ?? BACKUP_STEPS}</p>}
    </div>
  )
}

export function DataScreen({ model, loader, onSetup }: { model: Model; loader: FileLoader; onSetup: () => void }) {
  const files = useLiveQuery(() => db.files.orderBy('name').reverse().toArray(), [])
  const withProblems = files?.filter(f => f.problems.length) ?? []
  const reading = loader.state.status === 'reading'
  const streets = useSetting('streets')
  const solid = useSetting('solid')
  const backup = useBackup(model)

  const remove = async () => {
    if (confirm('Delete all loaded data, and your names and notes, from this device? Your files in iCloud Drive stay as they are. If you saved a backup there, loading the folder restores your names and notes.')) await deleteEverything()
  }

  return (
    <>
      <Card title="Load your files" note="Files are read on this device and never uploaded. Loading again only adds what is new.">
        <CatchUpLines model={model} backup={backup} loader={loader} />
        <div className="stack">
          <button className="button main" onClick={loader.pickFolder} disabled={reading}>Load Traces folder</button>
          <button className="button" onClick={loader.pickFiles} disabled={reading}>Choose files instead</button>
        </div>
      </Card>

      <Card title="Save data from your iPhone">
        <p className="small">Shortcuts save your places, steps, screen time, photo locations and calendar to iCloud Drive. All except the ones for steps run by themselves.</p>
        <div className="stack"><button className="button" onClick={onSetup}>Show me how</button></div>
      </Card>

      <Card title="Last 30 days" note={`Up to ${formatDay(model.lastDay, { weekday: 'long', day: 'numeric', month: 'long' })}, the last full day.`}>
        <Coverage model={model} />
      </Card>

      {withProblems.length > 0 && (
        <Card title="Files with a problem">
          <ul className="list">
            {withProblems.map(f => <li key={f.name}><h3>{f.name}</h3>{f.problems.map(text => <p key={text} className="small">{text}</p>)}</li>)}
          </ul>
        </Card>
      )}

      {files && files.length > 0 && (
        <section className="card">
          <details>
            <summary>{files.length} loaded {files.length === 1 ? 'file' : 'files'}</summary>
            <FileTable files={files} />
            <p className="small">Loading skips files that have not changed since they were read. To read every file again, choose the folder here.</p>
            <div className="stack"><button className="button" onClick={loader.pickFolderAgain} disabled={reading}>Read all files again</button></div>
          </details>
        </section>
      )}

      {!model.data.isSample && <YourEntries model={model} backup={backup} />}
      <HiddenMemories model={model} />

      <Card title="Street map">
        <Switch label="Show streets on maps" checked={streets ?? true} onChange={on => setSetting('streets', on)} />
        <p className="card-note">{STREETS_NOTE} While this is off, nothing is sent.</p>
      </Card>

      <Card title="Appearance" note="For anyone who uses Reduce Transparency. Safari does not tell this app about that setting.">
        <Switch label="Solid bars instead of glass" checked={solid ?? false} onChange={on => setSetting('solid', on)} />
      </Card>

      <section className="about" aria-labelledby="about-title">
        <img src="./icon.svg" alt="" width={64} height={64} />
        <h2 id="about-title">About Traces</h2>
        <p>Where the days go.</p>
        <p className="small">Version {formatVersion(BUILT)}</p>
        <CheckForUpdates />
      </section>

      {/* Privacy stands out here, in the app's own green, because it is why Traces exists. */}
      <section className="card privacy" aria-labelledby="privacy-title">
        <div className="privacy-title">
          <Glyph name="shield" />
          <h2 id="privacy-title">Private by design</h2>
        </div>
        <p>Traces shows your days only to you.</p>
        <Promises />
        {!model.data.isSample && <div className="stack"><button className="button danger" onClick={remove}>Delete all loaded data</button></div>}
      </section>
    </>
  )
}
