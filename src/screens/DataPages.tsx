import { memo, useContext, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { BUILT } from '../built'
import { deleteEverything } from '../data/db'
import { setSetting, useSetting } from '../data/settings'
import type { Dataset, DayKey, FileKind, FileNote, PlacePoint } from '../data/types'
import { STREETS_NOTE } from '../map/MapFrame'
import type { Model } from '../model'
import { counted, formatEarlier, formatMoment, formatVersion } from '../ui/format'
import { glideTo } from '../ui/glide'
import { LoadNotice, type FileLoader } from '../ui/loader'
import { chooseLook, look, LOOKS, type Look } from '../ui/look'
import { Card, DATA_PAGES, Glyph, Head, Select, Switch, type DataPage } from '../ui/parts'
import { Promises } from '../ui/Privacy'
import { useStore } from '../ui/store'
import { StoredHere } from '../ui/stored'
import { lookForUpdate, update, useUpdate, type UpdateState } from '../ui/update'
import { useBackup } from '../ui/useBackup'
import { useToday } from '../ui/useToday'
import { Shortcuts } from './Shortcuts'

/**
 * The pages behind the rows of the Data tab, for everything that is needed only now and then. Each has one subject, and
 * its row has the same name.
 */
export function DataPages({ page, model, loader, guides, onGuides, onBack, onFiles, onDeleted }: {
  page: DataPage
  model: Model
  loader: FileLoader
  /** The guides that are unfolded. */
  guides: string[]
  onGuides: (open: string[]) => void
  onBack: () => void
  onFiles: () => void
  /** Everything was deleted, so nothing that was looked at before is there any more. */
  onDeleted: () => void
}) {
  return (
    <>
      <Head title={DATA_PAGES[page]} onBack={onBack} />
      <LoadNotice loader={loader} onFiles={page === 'files' ? undefined : onFiles} />
      {page === 'shortcuts' && <Shortcuts guides={guides} onGuides={onGuides} />}
      {page === 'files' && <LoadedFiles data={model.data} loader={loader} />}
      {page === 'entries' && <NamesAndNotes model={model} />}
      {page === 'settings' && <Settings />}
      {page === 'about' && <About model={model} isReading={loader.state.status === 'reading'} onDeleted={onDeleted} />}
    </>
  )
}

type Loaded = Pick<Dataset, 'days' | 'points' | 'screen' | 'events'>
const pointsFrom = (source: PlacePoint['source']) => ({ points }: Loaded) => points.filter(p => p.source === source).map(p => p.day)

/** Every kind of file in the order of the Data tab, with the days that such files brought, oldest first. */
const KINDS: [Exclude<FileKind, 'unknown'>, string, (data: Loaded) => DayKey[]][] = [
  ['health', 'Steps', data => data.days.map(d => d.date)],
  ['location', 'Places', pointsFrom('log')],
  ['track', 'Tracks from another app', pointsFrom('track')],
  ['photos', 'Photos', pointsFrom('photo')],
  ['screentime', 'Screen time', data => data.screen.map(r => r.date)],
  ['calendar', 'Calendar', data => data.events.map(e => e.day)],
  ['backup', 'Backups', () => []],
]

/**
 * All files of one kind, which can be hundreds. They are drawn again only when the files change, and not each time the page is,
 * such as when a load starts.
 */
const FileTable = memo(function FileTable({ kind, files }: { kind: string; files: FileNote[] }) {
  return (
    <div className="table-wrap" role="region" aria-label={`${kind}, all files`} tabIndex={0}>
      <table className="files">
        <thead><tr><th scope="col">File</th><th scope="col">Found</th></tr></thead>
        <tbody>{files.map(f => <tr key={f.name}><td>{f.name}</td><td>{f.found}</td></tr>)}</tbody>
      </table>
    </div>
  )
})

/** One row for each kind of file: how many there are and up to which day they go. A tap unfolds the files themselves. */
function FilesByKind({ files, data }: { files: FileNote[]; data: Dataset }) {
  const today = useToday()
  const byKind = useMemo(() => Map.groupBy(files, f => f.kind), [files])
  return KINDS.map(([kind, name, daysIn]) => {
    const all = byKind.get(kind)
    if (!all) return null
    // Files without anything to use can be here next to the sample data. And a day after today comes from a wrong clock.
    const upTo = data.isSample ? undefined : daysIn(data).findLast(day => day <= today)
    return (
      <details key={kind} className="kind">
        <summary><span><b>{name}</b><small className="small">{counted(all.length, 'file')}{upTo && `, up to ${formatEarlier(upTo, today)}`}</small></span></summary>
        <FileTable kind={name} files={all} />
      </details>
    )
  })
}

/** What went wrong comes first, then the rare ways to load, and last the files, because there are many. */
function LoadedFiles({ data, loader }: { data: Dataset; loader: FileLoader }) {
  const { files } = useContext(StoredHere)
  const withProblems = files.filter(f => f.problems.length)
  const reading = loader.state.status === 'reading'
  return (
    <>
      {withProblems.length > 0 && (
        <Card title="Files with a problem">
          <ul className="list">
            {withProblems.map(f => <li key={f.name}><h3>{f.name}</h3>{f.problems.map(text => <p key={text} className="small">{text}</p>)}</li>)}
          </ul>
        </Card>
      )}
      <Card title="Other ways to load">
        <p className="small">Loading skips files that have not changed. If something looks wrong, read all of them again.</p>
        <div className="stack">
          <button className="button" onClick={loader.pickFiles} disabled={reading}>Choose single files</button>
          {files.length > 0 && <button className="button" onClick={loader.pickFolderAgain} disabled={reading}>Read all files again</button>}
        </div>
      </Card>
      <Card title={files.length ? counted(files.length, 'loaded file') : 'Nothing loaded yet'}>
        {files.length > 0 ? <FilesByKind files={files} data={data} /> : <p className="small">Files show up here once you have loaded your Traces folder in the Data tab.</p>}
      </Card>
    </>
  )
}

function NamesAndNotes({ model }: { model: Model }) {
  const { backupAt, state, count, what, changedSince, behind, note, steps, save } = useBackup(model)
  return (
    <Card title="Backup" note="When you load the Traces folder, a backup there brings your names and notes back, for example on a new phone.">
      <p className="small">{count ? `${what.charAt(0).toUpperCase()}${what.slice(1)}.` : 'Nothing yet. Name places in the Day or Map tab, and add moods, notes and places to days in the Day tab.'}</p>
      {count > 0 && backupAt && <p className="small">Last backup {formatMoment(backupAt)}.{changedSince && ' There are changes since then.'}</p>}
      <div className="stack"><button className="button" onClick={save} disabled={!count || state === 'saving'}>Save a backup</button></div>
      <p className="small" role="status">{note ?? (behind ? steps : count > 0 && 'Your last backup holds all of them.')}</p>
    </Card>
  )
}

function Settings() {
  const streets = useSetting('streets')
  const solid = useSetting('solid')
  const lightMap = useSetting('lightMap')
  const chosen = useStore(look)
  return (
    <>
      <Card title="Street map">
        <Switch label="Show streets on maps" checked={streets ?? true} onChange={on => setSetting('streets', on)} />
        <p className="card-note">{STREETS_NOTE} While this is off, nothing is sent.</p>
      </Card>
      <Card title="Appearance" note="Automatic follows your iPhone. If you use Reduce Transparency there, turn on Solid instead of glass.">
        <div className="split">
          <span>Light or dark</span>
          <Select label="Light or dark" options={Object.entries(LOOKS)} value={chosen} onChange={next => chooseLook(next as Look)} />
        </div>
        <Switch label="Always keep the map light" checked={lightMap ?? false} onChange={on => setSetting('lightMap', on)} />
        <Switch label="Solid instead of glass" checked={solid ?? false} onChange={on => setSetting('solid', on)} />
      </Card>
    </>
  )
}

const UPDATE_WORDS: Partial<Record<UpdateState, string>> = {
  looking: 'Checking…',
  downloading: 'Downloading a new version…',
  newest: 'This is the newest version.',
  ready: 'A new version is ready.',
  incomplete: 'A new version could not be downloaded completely. Try again in a few minutes.',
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

function About({ model, isReading, onDeleted }: { model: Model; isReading: boolean; onDeleted: () => void }) {
  return (
    <>
      <section className="about" aria-labelledby="about-title">
        <img src="./icon.svg" alt="" width={64} height={64} />
        <h2 id="about-title">Traces</h2>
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
        <p className="card-note">Your files lie in your iCloud Drive. With Advanced Data Protection on, not even Apple can open them. You find it in Settings › your name › iCloud.</p>
      </section>

      <DeleteEverything model={model} isReading={isReading} onDeleted={onDeleted} />
    </>
  )
}

/** The answer counts only after this time, so a double tap on the first button can't be one. In milliseconds. */
const TIME_TO_READ = 600

/**
 * Deleting stands apart from everything else and asks first. The question names what goes and what can't come back, and
 * says nothing that the app can't know, such as whether a backup reached the folder. The buttons say what they do,
 * because nobody reads "OK" as a warning.
 */
function DeleteEverything({ model, isReading, onDeleted }: { model: Model; isReading: boolean; onDeleted: () => void }) {
  const [state, setState] = useState<'idle' | 'asking' | 'failed' | 'deleted'>('idle')
  const { files, filesGone, skipped } = useContext(StoredHere)
  const { backupAt, changedSince, count, what } = useBackup(model)
  const ownFate = !count ? '' : !backupAt ? ' Your names and notes have no backup, so they would be gone for good.'
    : ` If your last backup is in that folder, it brings your names and notes back${changedSince ? ', but not what changed since then' : ''}.`
  const askedAt = useRef(0)
  // The pressed button is gone with each step, so the focus moves to what is said instead.
  const said = useRef<HTMLParagraphElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  const isFresh = useRef(true)
  useEffect(() => {
    if (isFresh.current) {
      isFresh.current = false
      return
    }
    ;(said.current ?? first.current)?.focus({ preventScroll: true })
    // Both answers have to be in sight, and not only the first one.
    if (state === 'asking') glideTo(document.documentElement.scrollHeight)
  }, [state])

  const remove = async (event: MouseEvent) => {
    if (event.timeStamp - askedAt.current < TIME_TO_READ) return
    try {
      await deleteEverything()
      setState('deleted')
      onDeleted()
    } catch (error) {
      console.error('Deleting failed', error)
      setState('failed')
    }
  }

  if (state === 'deleted') return <Card title="Delete your data"><p ref={said} tabIndex={-1}>Traces deleted everything it had stored on this device. Your files in iCloud Drive are still there.</p></Card>
  if (model.data.isSample) return null
  // Whatever is still being read would be stored right after.
  const wait = isReading && <p className="small">Wait until your files are read.</p>
  return (
    <Card title="Delete your data">
      {state === 'asking' ? (
        <>
          <p ref={said} tabIndex={-1}><b>Delete everything from this device?</b> That is the data of {counted(files.length, 'file')}{what && `, and also ${what}`}.</p>
          <p className="small">
            Loading the Traces folder again brings back what is still in it.
            {filesGone && ' Days that only stood in files you removed from it would be gone for good.'}
            {ownFate}
            {skipped.length > 0 && ' Places that need no name will be asked about again.'}
          </p>
          <div className="stack">
            <button className="button danger" onClick={remove} disabled={isReading}>Delete everything</button>
            <button className="button" onClick={() => setState('idle')}>Keep my data</button>
          </div>
        </>
      ) : (
        <>
          {state === 'failed'
            ? <p ref={said} tabIndex={-1}>Nothing was deleted, because the storage on this device did not answer. Close other windows with Traces, then try again.</p>
            : <p className="small">You can take everything off this device at any time. Your files in iCloud Drive stay as they are.</p>}
          <div className="stack"><button ref={first} className="button danger" disabled={isReading} onClick={event => { askedAt.current = event.timeStamp; setState('asking') }}>Delete all data</button></div>
        </>
      )}
      {wait}
    </Card>
  )
}
