import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { KIND_NAMES, KINDS, NAME_LENGTH, nameWithKind, NOTE_LENGTH } from '../data/entries'
import type { PlaceKind } from '../data/types'
import { keepDraft } from './drafts'
import { Select } from './parts'

const KIND_OPTIONS: [string, string][] = [['', 'None'], ...KINDS.map((k): [string, string] => [k, KIND_NAMES[k]])]

/**
 * A name, which needs Save, and for a single place also what kind of place it is, which saves as soon as it is picked,
 * like Mark the day. An empty name changes nothing. A kind alone is enough: the place is then called by its kind.
 */
export function NameForm({ current, currentKind, withKind = false, placeholder = 'Home, work, gym…', label = 'Name', focus = true, keep = false, onSave, onDone }: {
  current: string
  currentKind?: PlaceKind
  withKind?: boolean
  placeholder?: string
  label?: string
  /** Whether the keyboard comes up right away. Not where the map has to be seen first. */
  focus?: boolean
  /** Whether a typed name is also saved when the form is left. In a row of places, the arrow to the next one means done. */
  keep?: boolean
  onSave: (name: string, kind?: PlaceKind) => Promise<void>
  onDone: () => void
}) {
  const [typed, setTyped] = useState(current)
  const [kind, setKind] = useState(currentKind)
  /** The place's own name, or empty while it is only called by its kind. A field that was cleared falls back to it. */
  const [own, setOwn] = useState(current)
  const latest = useRef({ name: '', kind, onSave })
  useEffect(() => { latest.current = { name: keep && typed.trim() !== own ? typed.trim() : '', kind, onSave } })
  useEffect(() => () => {
    const { name, kind, onSave } = latest.current
    if (name) void onSave(name, kind)
  }, [])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = typed.trim() || (kind ? KIND_NAMES[kind] : '')
    setOwn(name)
    if (name) await onSave(name, kind)
    onDone()
  }
  const pickKind = async (after: PlaceKind | undefined) => {
    // A name that is typed but not saved yet is saved along with the kind, so it isn't lost when the person leaves.
    const before = typed.trim() || own
    const name = nameWithKind(before, kind, after)
    setKind(after)
    if (before) setOwn(name)
    if (typed.trim()) setTyped(name)
    await onSave(name, after)
  }
  return (
    <form className="name-form" onSubmit={save}>
      <div className="name-row">
        <input value={typed} onChange={e => setTyped(e.target.value)} placeholder={placeholder} aria-label={label} maxLength={NAME_LENGTH} autoFocus={focus} />
        <button className="button">Save</button>
      </div>
      {withKind && (
        <div className="split">
          <span className="small">Kind of place</span>
          <Select label="Kind of place" options={KIND_OPTIONS} value={kind ?? ''} onChange={v => pickKind((v || undefined) as PlaceKind | undefined)} />
        </div>
      )}
    </form>
  )
}

/**
 * A few lines about a day. Saving an empty note removes it. What was typed is also saved when the person leaves the field
 * or the page, puts the app away or switches to a new version, because an iPhone may close it there without a word. Only
 * Cancel throws it away.
 */
export function NoteForm({ current, onSave, onDone }: { current: string; onSave: (note: string) => Promise<void>; onDone: () => void }) {
  const [typed, setTyped] = useState(current)
  // What Cancel brings back. Once something was kept on the way, `current` is already that.
  const [before] = useState(current)
  const latest = useRef({ typed: current, saved: current, saving: Promise.resolve(), closed: false, onSave })
  useEffect(() => { Object.assign(latest.current, { typed, onSave }) })
  /** Done once everything is stored, also what an earlier call is still writing. The page must not load again before that. */
  const keep = useCallback(() => {
    const note = latest.current
    if (!note.closed && note.typed !== note.saved) {
      note.saved = note.typed
      note.saving = note.onSave(note.typed)
    }
    return note.saving
  }, [])
  useEffect(() => {
    const away = () => { if (document.visibilityState === 'hidden') void keep() }
    document.addEventListener('visibilitychange', away)
    const forget = keepDraft(keep)
    return () => {
      document.removeEventListener('visibilitychange', away)
      forget()
      void keep()
    }
  }, [keep])
  const close = async (note: string) => {
    const form = latest.current
    // Said first, because the page can be drawn again before the form is gone, and nothing may be saved after Cancel.
    form.closed = true
    // What the field saved when it was left comes first, and then this. Nobody sees the older note in between.
    await form.saving
    if (note !== form.saved) await onSave(note)
    onDone()
  }
  return (
    <form className="note-form" onSubmit={e => { e.preventDefault(); void close(typed) }}>
      <textarea value={typed} onChange={e => setTyped(e.target.value)} onBlur={() => void keep()} placeholder="What made this day different?" aria-label="Note" maxLength={NOTE_LENGTH} rows={3} autoFocus />
      <div className="note-buttons">
        <button type="button" className="text-button" onClick={() => void close(before)}>Cancel</button>
        <button className="button">Save</button>
      </div>
    </form>
  )
}
