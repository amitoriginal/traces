import { useState, type FormEvent } from 'react'
import { KIND_NAMES, KINDS, NAME_LENGTH, nameWithKind, NOTE_LENGTH } from '../data/entries'
import type { PlaceKind } from '../data/types'
import { Select } from './parts'

const KIND_OPTIONS: [string, string][] = [['', 'None'], ...KINDS.map((k): [string, string] => [k, KIND_NAMES[k]])]

/**
 * A name, which needs Save, and for a single place also what kind of place it is, which saves as soon as it is picked,
 * like Mark the day. An empty name changes nothing. A kind alone is enough: the place is then called by its kind.
 */
export function NameForm({ current, currentKind, withKind = false, placeholder = 'Home, work, gym…', label = 'Name', onSave, onDone }: {
  current: string
  currentKind?: PlaceKind
  withKind?: boolean
  placeholder?: string
  label?: string
  onSave: (name: string, kind?: PlaceKind) => Promise<void>
  onDone: () => void
}) {
  const [typed, setTyped] = useState(current)
  const [kind, setKind] = useState(currentKind)
  /** The place's own name, or empty while it is only called by its kind. A field that was cleared falls back to it. */
  const [own, setOwn] = useState(current)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = typed.trim() || (kind ? KIND_NAMES[kind] : '')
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
        <input value={typed} onChange={e => setTyped(e.target.value)} placeholder={placeholder} aria-label={label} maxLength={NAME_LENGTH} autoFocus />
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

/** A few lines about a day. Saving an empty note removes it. */
export function NoteForm({ current, onSave, onDone }: { current: string; onSave: (note: string) => Promise<void>; onDone: () => void }) {
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onSave(String(new FormData(event.currentTarget).get('note') ?? ''))
    onDone()
  }
  return (
    <form className="note-form" onSubmit={save}>
      <textarea name="note" defaultValue={current} placeholder="What made this day different?" aria-label="Note" maxLength={NOTE_LENGTH} rows={3} autoFocus />
      <div className="note-buttons">
        <button type="button" className="text-button" onClick={onDone}>Cancel</button>
        <button className="button">Save</button>
      </div>
    </form>
  )
}
