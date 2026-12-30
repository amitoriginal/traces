import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { KIND_NAMES, kindIn, KINDS, kindWith, NAME_LENGTH, nameWithKind, NOTE_LENGTH } from '../data/entries'
import type { PlaceKind } from '../data/types'
import type { Spot } from '../stats/spots'
import { ignoreSecondTap } from './doubleTap'
import { keepDraft } from './drafts'
import { Select, SymbolButton } from './parts'

const KIND_OPTIONS: [string, string][] = [['', 'None'], ...KINDS.map((k): [string, string] => [k, KIND_NAMES[k]])]

/** Opens the page for a name. A missing one is asked for in words. Beside a name the pencil is enough, as Apple draws Rename. */
export function NameButton({ what, named, onClick }: { what: 'place' | 'area' | 'trip'; named: boolean; onClick: () => void }) {
  return named
    ? <SymbolButton symbol="pencil" label="Rename" onClick={onClick} />
    : <button className="text-button" onClick={onClick}>{`Name this ${what}`}</button>
}

/** What kind of place it is. Beside a name that says a kind by itself, None is no choice, and that kind counts until another is picked. */
export function KindField({ name, kind, onPick }: { name: string; kind?: PlaceKind; onPick: (kind: PlaceKind | undefined) => void }) {
  const said = kindIn(name)
  return (
    <div className="split">
      <span className="small">Kind of place</span>
      <Select label="Kind of place" options={said ? KIND_OPTIONS.slice(1) : KIND_OPTIONS} value={kind ?? said ?? ''} onChange={v => onPick((v || undefined) as PlaceKind | undefined)} />
    </div>
  )
}

/** A name that another place has already, with the picked kind that comes with it. */
type KnownName = Pick<Spot, 'name' | 'kind'>

/** Names that other places have already. A tap on one is all it takes. */
export const KnownNames = ({ names, onPick }: { names: KnownName[]; onPick: (picked: KnownName) => void }) => names.length > 0 && (
  <div className="known-names" role="group" aria-label="Used for other places">
    {names.map(k => <button key={k.name} type="button" className="text-button" onClick={() => onPick(k)}>{k.name}</button>)}
  </div>
)

/** A name, and for a single place also its kind, while someone changes them on a page that has Save. */
export function useNaming(before = '', picked?: PlaceKind) {
  // A place that is only called by its kind has no name of its own, so None takes that name away again.
  const ownBefore = picked && before === KIND_NAMES[picked] ? '' : before
  const [typed, setTyped] = useState(ownBefore)
  const [kind, setKind] = useState(picked)
  // An empty field changes nothing, and what is typed stays as it is.
  const name = typed.trim() || nameWithKind(ownBefore, picked, kind)
  return {
    typed,
    setTyped,
    kind,
    own: typed.trim() || ownBefore,
    /** What it will be called. A place without a name of its own is called by its kind. */
    name,
    isChanged: name !== before || kind !== picked,
    pickKind: (after?: PlaceKind) => {
      setTyped(typed.trim() && nameWithKind(typed.trim(), kind, after))
      setKind(after)
    },
    /** Takes a name that another place has. It also stands in the field then, so Save can try it again. */
    take: (known: KnownName) => {
      const after = kindWith(known, kind)
      setTyped(known.name)
      setKind(after)
      return { name: known.name, kind: after }
    },
  }
}

/** The field for a name. While it is empty, it shows in gray the name that stays. */
export const NameField = ({ naming, placeholder, label = 'Name', focus }: { naming: ReturnType<typeof useNaming>; placeholder: string; label?: string; focus?: boolean }) => (
  <input value={naming.typed} onChange={e => naming.setTyped(e.target.value)} placeholder={naming.name || placeholder} aria-label={label} maxLength={NAME_LENGTH} enterKeyHint="done" autoFocus={focus} />
)

/**
 * The name and the kind of a place in a row of many. The kind saves as soon as it is picked, and so does a name that another
 * place has. An empty name changes nothing. A kind alone is enough: the place is then called by its kind.
 */
export function NameForm({ current, currentKind, known, keep, onSave, onDone }: {
  current: string
  /** Only a kind that was picked. What the name says is worked out here. */
  currentKind?: PlaceKind
  known: KnownName[]
  /** Whether a typed name is also saved when the form is left, because the arrow to the next place means done. */
  keep: boolean
  onSave: (name: string, kind?: PlaceKind) => Promise<void>
  onDone: () => void
}) {
  const [typed, setTyped] = useState(current)
  const [kind, setKind] = useState(currentKind)
  /** The place's own name, or empty while it is only called by its kind. A field that was cleared falls back to it. */
  const [own, setOwn] = useState(current)
  // Counted, so each time shows the form again. Then what stands in the field is what is tried next.
  const [failures, setFailures] = useState(0)
  const done = () => {
    ignoreSecondTap()
    onDone()
  }
  const latest = useRef({ name: '', kind, onSave })
  useEffect(() => { latest.current = { name: keep && typed.trim() !== own ? typed.trim() : '', kind, onSave } })
  /** Stores a name, and only then takes `ownAfter` for the place's own one. So what could not be stored is tried again. */
  const store = useCallback(async (name: string, kind?: PlaceKind, ownAfter = name) => {
    // The page can leave this form before everything is stored, and then nothing is left to keep.
    const { onSave } = latest.current
    latest.current.name = ''
    try {
      await onSave(name, kind)
      setOwn(ownAfter)
      setFailures(0)
      return true
    } catch (error) {
      console.error('The name could not be stored', error)
      setFailures(n => n + 1)
      return false
    }
  }, [])
  /** Saves a name that was typed where leaving means done. Also when the app is put away or loaded again, like a note. */
  const keepName = useCallback(async () => {
    const { name, kind } = latest.current
    if (name) await store(name, kind)
  }, [store])
  useKeeping(keepName)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = typed.trim() || (kind ? KIND_NAMES[kind] : '')
    if (!name || await store(name, kind)) done()
  }
  const pickName = async (picked: KnownName) => {
    // It takes the place of what is typed, which would otherwise be saved over it when the form is left. And if it can't be
    // stored, it stands in the field, so Save tries it again.
    const after = kindWith(picked, kind)
    setTyped(picked.name)
    setKind(after)
    if (await store(picked.name, after)) done()
  }
  const pickKind = async (after: PlaceKind | undefined) => {
    // A name that is typed but not saved yet is saved along with the kind, so it isn't lost when the person leaves.
    const before = typed.trim() || own
    const name = nameWithKind(before, kind, after)
    setKind(after)
    if (typed.trim()) setTyped(name)
    // A place that is only called by its kind still has no name of its own, so None takes that name away again.
    if (!await store(name, after, before ? name : '')) setKind(kind)
  }
  return (
    <form className="name-form" onSubmit={save}>
      <div className="name-row">
        <input value={typed} onChange={e => setTyped(e.target.value)} placeholder="Home, work, gym…" aria-label="Name" maxLength={NAME_LENGTH} />
        <button className="button">Save</button>
      </div>
      <KnownNames names={known} onPick={picked => void pickName(picked)} />
      <KindField name={typed.trim() || own} kind={kind} onPick={pickKind} />
      {failures > 0 && <NotStored />}
    </form>
  )
}

export const NotStored = () => <p className="small" role="status">This could not be stored. Check that the iPhone has free space, then try again.</p>

/** Calls `keep` when the form is left, the app is put away or a new version is switched to. */
function useKeeping(keep: () => Promise<void>) {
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
  const [failed, setFailed] = useState(false)
  const latest = useRef({ typed: current, saved: current, saving: Promise.resolve(), closed: false, onSave })
  useEffect(() => { Object.assign(latest.current, { typed, onSave }) })
  /** Done once everything is stored, also what an earlier call is still writing. The page must not load again before that. */
  const keep = useCallback(() => {
    const note = latest.current
    if (!note.closed && note.typed !== note.saved) {
      const stored = note.saved
      note.saved = note.typed
      // What could not be stored isn't saved, so the next try writes it again.
      note.saving = note.onSave(note.typed).then(() => setFailed(false), error => {
        console.error('The note could not be stored', error)
        note.saved = stored
        setFailed(true)
      })
    }
    return note.saving
  }, [])
  useKeeping(keep)
  const close = async (note: string) => {
    const form = latest.current
    // Said first, because the page can be drawn again before the form is gone, and nothing may be saved after Cancel.
    form.closed = true
    try {
      // What the field saved when it was left comes first, and then this. Nobody sees the older note in between.
      await form.saving
      if (note !== form.saved) await onSave(note)
      onDone()
    } catch (error) {
      console.error('The note could not be stored', error)
      form.closed = false
      setFailed(true)
    }
  }
  return (
    <form className="note-form" onSubmit={e => { e.preventDefault(); void close(typed) }}>
      <textarea value={typed} onChange={e => setTyped(e.target.value)} onBlur={() => void keep()} placeholder="What made this day different?" aria-label="Note" maxLength={NOTE_LENGTH} rows={3} autoFocus />
      {failed && <NotStored />}
      <div className="note-buttons">
        <button type="button" className="button" onClick={() => void close(before)}>Cancel</button>
        <button className="button">Save</button>
      </div>
    </form>
  )
}
