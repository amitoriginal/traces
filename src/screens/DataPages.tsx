import { memo, useContext, useEffect, useRef, useState } from 'react'
import { BUILT } from '../built'
import { deleteEverything, showAgain } from '../data/db'
import { setSetting, useSetting } from '../data/settings'
import type { FileNote } from '../data/types'
import { STREETS_NOTE } from '../map/MapFrame'
import type { Model } from '../model'
import { nameOfHidden } from '../stats/onThisDay'
import { counted, formatMoment, formatVersion } from '../ui/format'
import { CAN_PICK_FOLDER, LoadNotice, type FileLoader } from '../ui/loader'
import { Card, DATA_PAGES, Glyph, Head, Switch, update, type DataPage } from '../ui/parts'
import { Promises } from '../ui/Privacy'
import { StoredHere } from '../ui/stored'
import { lookForUpdate, useUpdate, type UpdateState } from '../ui/update'
import { BACKUP_STEPS, useBackup } from '../ui/useBackup'
import { Shortcuts } from './Shortcuts'

/**
 * The pages behind the rows of the Data tab, for everything that is needed only now and then. Each has one subject, and
 * its row has the same name.
 */
export function DataPages({ page, model, loader, guides, onGuides, onBack, onDeleted }: {
  page: DataPage
  model: Model
  loader: FileLoader
  /** The guides that are unfolded. */
  guides: string[]
  onGuides: (open: string[]) => void
  onBack: () => void
  /** Everything was deleted, so nothing that was looked at before is there any more. */
  onDeleted: () => void
}) {
  return (
    <>
      <Head title={DATA_PAGES[page]} onBack={onBack} />
      <LoadNotice loader={loader} />
      {page === 'shortcuts' && <Shortcuts guides={guides} onGuides={onGuides} />}
      {page === 'files' && <LoadedFiles loader={loader} />}
      {page === 'entries' && <NamesAndNotes model={model} />}
      {page === 'settings' && <Settings />}
      {page === 'about' && <About model={model} isReading={loader.state.status === 'reading'} onDeleted={onDeleted} />}
    </>
  )
}

/**
 * The list of loaded files, which grows to hundreds of rows. It is drawn again only when the files change, and not each
 * time the page is, such as when a load starts.
 */
const FileTable = memo(function FileTable({ files }: { files: FileNote[] }) {
  return (
    <div className="table-wrap" role="region" aria-label="All loaded files" tabIndex={0}>
      <table>
        <thead><tr><th scope="col">File</th><th scope="col">Found</th></tr></thead>
        <tbody>{files.map(f => <tr key={f.name}><td>{f.name}</td><td>{f.found}</td></tr>)}</tbody>
      </table>
    </div>
  )
})

/** What went wrong comes first, then the rare ways to load, and last the list, because it is long. */
function LoadedFiles({ loader }: { loader: FileLoader }) {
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
        {CAN_PICK_FOLDER && <p className="small">Loading the Traces folder skips files that have not changed since they were read. Reading all of them again takes longer, and helps only if something looks wrong.</p>}
        <div className="stack">
          <button className="button" onClick={loader.pickFiles} disabled={reading}>Choose single files</button>
          {files.length > 0 && CAN_PICK_FOLDER && <button className="button" onClick={loader.pickFolderAgain} disabled={reading}>Read all files again</button>}
        </div>
      </Card>
      <Card title={files.length ? counted(files.length, 'loaded file') : 'Nothing loaded yet'}>
        {files.length > 0 ? <FileTable files={files} /> : <p className="small">Files show up here once you have loaded your Traces folder in the Data tab.</p>}
      </Card>
    </>
  )
}

function NamesAndNotes({ model }: { model: Model }) {
  const { backupAt, state, count, what, changedSince, behind, note, save } = useBackup(model)
  const { hidden } = model.data
  // The pressed row is gone afterwards, so the focus goes to the title of the list, or of the page once that is empty.
  const title = useRef<HTMLHeadingElement>(null)
  return (
    <>
      <Card title="Backup" note="Names and notes are kept only in this app. When you load the Traces folder, a newer backup there restores them, for example on a new phone.">
        <p className="small">{count ? `${what.charAt(0).toUpperCase()}${what.slice(1)}.` : 'Nothing yet. Name places in the Day or Map tab, and write notes about days in the Day tab.'}</p>
        {count > 0 && backupAt && <p className="small">Last backup {formatMoment(backupAt)}.{changedSince && ' There are changes since then.'}</p>}
        <div className="stack"><button className="button" onClick={save} disabled={!count || state === 'saving'}>Save a backup</button></div>
        <p className="small" role="status">{note ?? (behind ? BACKUP_STEPS : count > 0 && 'Your last backup holds all of them.')}</p>
      </Card>
      {hidden.length > 0 && (
        <section className="card">
          <div className="card-head"><h2 ref={title} tabIndex={-1}>Hidden from On this day</h2></div>
          <ul className="list">
            {hidden.map(h => (
              <li key={h.id} className="split">
                <span>{nameOfHidden(model, h)}</span>
                <button
                  className="text-button"
                  aria-label={`Show again: ${nameOfHidden(model, h)}`}
                  onClick={async () => {
                    await showAgain(h.id)
                    const next = hidden.length > 1 ? title.current : document.querySelector('h1')
                    next?.focus({ preventScroll: true })
                  }}
                >
                  Show again
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Settings() {
  const streets = useSetting('streets')
  const solid = useSetting('solid')
  return (
    <>
      <Card title="Street map">
        <Switch label="Show streets on maps" checked={streets ?? true} onChange={on => setSetting('streets', on)} />
        <p className="card-note">{STREETS_NOTE} While this is off, nothing is sent.</p>
      </Card>
      <Card title="Appearance" note="For anyone who uses Reduce Transparency. Safari does not tell this app about that setting.">
        <Switch label="Solid bars instead of glass" checked={solid ?? false} onChange={on => setSetting('solid', on)} />
      </Card>
    </>
  )
}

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
    if (state === 'asking') scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
  }, [state])

  const remove = async () => {
    if (performance.now() - askedAt.current < TIME_TO_READ) return
    try {
      await deleteEverything()
      setState('deleted')
      onDeleted()
    } catch (error) {
      console.error('Deleting failed', error)
      setState('failed')
    }
  }

  if (state === 'deleted') return <Card title="Delete your data"><p ref={said} tabIndex={-1}>Everything was deleted from this device. Your files in iCloud Drive are still there.</p></Card>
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
            {skipped.length > 0 && ' Which places need no name is forgotten too.'}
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
          <div className="stack"><button ref={first} className="button danger" disabled={isReading} onClick={() => { askedAt.current = performance.now(); setState('asking') }}>Delete all loaded data</button></div>
        </>
      )}
      {wait}
    </Card>
  )
}
