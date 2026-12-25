import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { loadFiles, type LoadProgress, type LoadResult } from '../data/db'
import type { DayKey } from '../data/types'
import { keepDraft } from './drafts'
import { counted, formatMoment, listed } from './format'
import { recallStarted, rememberStarted, stillStarted, type Started } from './shortcuts'
import { makeStore, useStore } from './store'

type LoadState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'done'; result: LoadResult }
  | { status: 'failed' }

/** Opens the iPhone's own file picker. The page only ever sees the files the person chooses there. */
export function useFileLoader() {
  const folder = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  // Read all files again: the next pick reads every file, also the ones that haven't changed.
  const again = useRef(false)
  const [state, setState] = useState<LoadState>({ status: 'idle' })
  // It changes a few times a second, and only the notice listens, so a long list of loaded files isn't drawn again each time.
  const [progress] = useState(() => makeStore<LoadProgress>({ done: 0, total: 0, storing: false }))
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
      // The folder input gives the whole folder, so files that are gone from it were deleted there.
      const whole = event.currentTarget === folder.current
      const loading = loadFiles(picked, { again: again.current, whole, onProgress: progress.set })
      // The Update button waits until the files are stored, or they would have to be picked again.
      const result = await loading.finally(keepDraft(() => loading.then(() => {}, () => {})))
      setState({ status: 'done', result })
      keepStarted(stillStarted(started, result, whole))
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
    r.daysFound && `${counted(r.daysFound, 'day')} of steps`,
    r.placesAdded && counted(r.placesAdded, 'new save'),
    r.photosAdded && counted(r.photosAdded, 'new photo'),
    r.screenDays && `${counted(r.screenDays, 'day')} of screen time`,
    r.eventsFound && counted(r.eventsFound, 'calendar event'),
  ].filter((text): text is string => typeof text === 'string')
  if (!r.ours) {
    return <p>No Traces files were found there. Choose the folder your shortcuts save to, usually named Traces.</p>
  }
  const unchanged = r.skipped ? ` ${counted(r.skipped, 'file')} had not changed since the last load.` : ''
  if (!r.filesRead) return <p>Nothing new.{unchanged}</p>
  return <p>Read {counted(r.filesRead, 'file')}: {found.length ? listed(found) : r.backup ? 'your backup' : 'nothing new'}.{unchanged}</p>
}

/** The notice while files load: how many are read, then that what was found is stored. */
function Reading({ loader }: { loader: FileLoader }) {
  const { done, total, storing } = useStore(loader.progress)
  // The words change only between reading and storing, so VoiceOver isn't told every number. The bar has them.
  return (
    <div className="notice loading">
      <div>
        <p role="status">{storing ? 'Storing what was found…' : `Reading ${counted(total, 'file')}…`}</p>
        <progress max={total} value={storing ? undefined : done} aria-label={storing ? 'Storing' : 'Files read'} />
        {!storing && <p className="small" aria-hidden="true">{done.toLocaleString()} of {total.toLocaleString()}</p>}
      </div>
    </div>
  )
}

/** `onFiles` opens the page Loaded files, wherever that isn't open yet. */
export function LoadNotice({ loader, onFiles }: { loader: FileLoader; onFiles?: () => void }) {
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
                {!state.result.backup.used ? 'The backup there is older than the last one this app saved, so it was not used.'
                  : `The backup of ${formatMoment(state.result.backup.savedAt)} ${state.result.backup.joined ? 'was added to the names and notes in this app' : 'brought back your names and notes'}: ${state.result.backup.entries || 'it was empty'}.`}
              </p>
            )}
            {state.result.problems.length > 0 && <p>{counted(new Set(state.result.problems.map(p => p.name)).size, 'file')} had a problem. {onFiles && <button className="text-button" onClick={onFiles}>See which</button>}</p>}
          </>
        )}
      </div>
      <button className="text-button" onClick={loader.dismiss}>Close</button>
    </div>
  )
}
