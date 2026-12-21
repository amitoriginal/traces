import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { loadFiles, type LoadResult } from '../data/db'
import { formatMoment } from './format'

type LoadState =
  | { status: 'idle' }
  | { status: 'reading'; files: number }
  | { status: 'done'; result: LoadResult }
  | { status: 'failed' }

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** Opens the iPhone's own file picker. The page only ever sees the files the person chooses there. */
export function useFileLoader() {
  const folder = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<LoadState>({ status: 'idle' })

  const open = (input: HTMLInputElement | null) => {
    if (!input) return
    input.value = '' // Lets the same folder be picked again.
    input.click()
  }

  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(event.currentTarget.files ?? [])]
    if (!picked.length) return
    setState({ status: 'reading', files: picked.length })
    try {
      setState({ status: 'done', result: await loadFiles(picked) })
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
    inputs,
    pickFolder: () => open(folder.current),
    pickFiles: () => open(files.current),
    dismiss: () => setState({ status: 'idle' }),
  }
}

export type FileLoader = ReturnType<typeof useFileLoader>

function summary(r: LoadResult): ReactNode {
  const found = [
    r.daysFound && `${plural(r.daysFound, 'day')} of movement`,
    r.placesAdded && plural(r.placesAdded, 'new place'),
    r.screenDays && `${plural(r.screenDays, 'day')} of screen time`,
    r.eventsFound && plural(r.eventsFound, 'calendar event'),
  ].filter(Boolean)
  if (!r.filesRead && !r.notDownloaded && !r.problems.length) {
    return <p>No files for Traces found there. Pick the folder your shortcuts save to, usually named Traces.</p>
  }
  return <p>Read {plural(r.filesRead, 'file')}: {found.length ? found.join(', ') : r.backup ? 'your backup' : 'nothing new'}.</p>
}

export function LoadNotice({ loader }: { loader: FileLoader }) {
  const { state } = loader
  if (state.status === 'idle') return null
  if (state.status === 'reading') return <div className="notice" role="status"><div>Reading {plural(state.files, 'file')}…</div></div>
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
                  ? `Your names and notes came back from the backup of ${formatMoment(state.result.backup.savedAt)}: ${state.result.backup.entries || 'it was empty'}.`
                  : 'The backup there is older than the names and notes in this app, so it was not used.'}
              </p>
            )}
            {state.result.notDownloaded > 0 && (
              <p>
                {plural(state.result.notDownloaded, 'file is', 'files are')} still in iCloud and not on this iPhone. In the Files app, touch and hold the
                Traces folder, choose Keep Downloaded, then load again.
              </p>
            )}
            {state.result.problems.length > 0 && <p>{plural(new Set(state.result.problems.map(p => p.name)).size, 'file')} had a problem. The Data tab shows which.</p>}
          </>
        )}
      </div>
      <button className="text-button" onClick={loader.dismiss}>Close</button>
    </div>
  )
}
