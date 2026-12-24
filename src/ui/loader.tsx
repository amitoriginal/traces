import { useRef, useState, useSyncExternalStore, type ChangeEvent, type ReactNode } from 'react'
import { loadFiles, type LoadProgress, type LoadResult } from '../data/db'
import type { DayKey } from '../data/types'
import { formatMoment, listed } from './format'
import { recallStarted, rememberStarted, stillStarted, type Started } from './shortcuts'

/** iPhones can hand over a whole folder since iOS 18.4. Without that, files have to be chosen one by one. */
export const CAN_PICK_FOLDER = 'webkitdirectory' in HTMLInputElement.prototype

type LoadState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'done'; result: LoadResult }
  | { status: 'failed' }

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/**
 * How far a load has come. It changes a few times a second, and only the notice listens, so the rest of the page, such
 * as the list of loaded files, isn't drawn again each time.
 */
function progressOf() {
  let value: LoadProgress = { done: 0, total: 0, storing: false }
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next: LoadProgress) => {
      value = next
      listeners.forEach(listener => listener())
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** Opens the iPhone's own file picker. The page only ever sees the files the person chooses there. */
export function useFileLoader() {
  const folder = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  // Read all files again: the next pick reads every file, also the ones that haven't changed.
  const again = useRef(false)
  const [state, setState] = useState<LoadState>({ status: 'idle' })
  const [progress] = useState(progressOf)
  // A page can't look into iCloud by itself. So it only knows that a shortcut was started here, and that its file waits
  // in the folder until someone loads that.
  const [started, setStarted] = useState(recallStarted)
  const keepStarted = (next: Started) => {
    rememberStarted(next)
    setStarted(next)
  }

  const open = (input: HTMLInputElement | null) => {
    if (!input) return
    input.value = '' // Lets the same folder be picked again.
    input.click()
  }

  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(event.currentTarget.files ?? [])]
    if (!picked.length) return
    progress.set({ done: 0, total: picked.length, storing: false })
    setState({ status: 'reading' })
    // How far it is and what was found stand at the top, also of a long page with the button far below. A jump and no smooth
    // movement, because in Safari's engine the notice that is added above stops that halfway.
    scrollTo(0, 0)
    try {
      // The folder input gives the whole folder, so files that are gone from it were deleted there. In a browser without
      // folders it gives a single file, and nothing may be forgotten because of that.
      const whole = CAN_PICK_FOLDER && event.currentTarget === folder.current
      const result = await loadFiles(picked, { again: again.current, whole, onProgress: progress.set })
      setState({ status: 'done', result })
      keepStarted(stillStarted(started, result, whole || !CAN_PICK_FOLDER))
    } catch (error) {
      console.error('Loading failed', error)
      setState({ status: 'failed' })
    }
  }

  const inputs = (
    <div className="hidden">
      <input ref={node => { folder.current = node; node?.setAttribute('webkitdirectory', '') }} type="file" onChange={onPick} aria-label="Traces folder" />
      <input ref={files} type="file" multiple onChange={onPick} aria-label="Traces files" />
    </div>
  )

  return {
    state,
    progress,
    inputs,
    pickFolder: () => {
      again.current = false
      open(folder.current)
    },
    pickFiles: () => {
      again.current = false
      open(files.current)
    },
    pickFolderAgain: () => {
      again.current = true
      open(folder.current)
    },
    dismiss: () => setState({ status: 'idle' }),
    started,
    start: (shortcut: string, today: DayKey) => keepStarted({ ...started, [shortcut]: today }),
  }
}

export type FileLoader = ReturnType<typeof useFileLoader>

function summary(r: LoadResult): ReactNode {
  const found = [
    r.daysFound && `${plural(r.daysFound, 'day')} of movement`,
    r.placesAdded && plural(r.placesAdded, 'new save'),
    r.screenDays && `${plural(r.screenDays, 'day')} of screen time`,
    r.eventsFound && plural(r.eventsFound, 'calendar event'),
  ].filter((text): text is string => typeof text === 'string')
  if (!r.filesRead && !r.skipped && !r.notDownloaded && !r.problems.length) {
    return <p>No Traces files were found there. Choose the folder your shortcuts save to, usually named Traces.</p>
  }
  const unchanged = r.skipped ? ` ${plural(r.skipped, 'file')} had not changed since the last load.` : ''
  if (!r.filesRead) return <p>Nothing new.{unchanged}</p>
  return <p>Read {plural(r.filesRead, 'file')}: {found.length ? listed(found) : r.backup ? 'your backup' : 'nothing new'}.{unchanged}</p>
}

/** The notice while files load: how many are read, then that what was found is stored. */
function Reading({ loader }: { loader: FileLoader }) {
  const { done, total, storing } = useSyncExternalStore(loader.progress.subscribe, loader.progress.get)
  // The words change only between reading and storing, so VoiceOver isn't told every number. The bar has them.
  return (
    <div className="notice loading">
      <div>
        <p role="status">{storing ? 'Storing what was found…' : `Reading ${plural(total, 'file')}…`}</p>
        <progress max={total} value={storing ? undefined : done} aria-label={storing ? 'Storing' : 'Files read'} />
        {!storing && <p className="small" aria-hidden="true">{done.toLocaleString()} of {total.toLocaleString()}</p>}
      </div>
    </div>
  )
}

export function LoadNotice({ loader }: { loader: FileLoader }) {
  const { state } = loader
  if (state.status === 'idle') return null
  if (state.status === 'reading') return <Reading loader={loader} />
  return (
    <div className="notice" role="status">
      <div>
        {state.status === 'failed' ? (
          <p>The files were read but could not be stored. Check that the iPhone has free space and that Private Browsing is off, then try again.</p>
        ) : (
          <>
            {summary(state.result)}
            {state.result.backup && (
              <p>
                {state.result.backup.used
                  ? `Your names and notes were restored from the backup of ${formatMoment(state.result.backup.savedAt)}: ${state.result.backup.entries || 'it was empty'}.`
                  : 'The backup there is older than the names and notes in this app, so it was not used.'}
              </p>
            )}
            {state.result.notDownloaded > 0 && (
              <p>
                {plural(state.result.notDownloaded, 'file is', 'files are')} still in iCloud and not on this iPhone. In the Files app, touch and hold the
                Traces folder, choose Keep Downloaded, then load again.
              </p>
            )}
            {state.result.problems.length > 0 && <p>{plural(new Set(state.result.problems.map(p => p.name)).size, 'file')} had a problem. Loaded files in the Data tab shows which.</p>}
          </>
        )}
      </div>
      <button className="text-button" onClick={loader.dismiss}>Close</button>
    </div>
  )
}
