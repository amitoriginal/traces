import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react'
import { keepDraft } from './drafts'
import { NotStored } from './NameForm'
import { Head } from './parts'

/** Stores what was entered on a page and then closes it. What can't be stored stays there, and the page says so. */
export function useStoring(onDone: () => void) {
  const [failed, setFailed] = useState(false)
  // Someone can swipe back while it is being stored, and then nothing is left to close.
  const isHere = useRef(false)
  useEffect(() => {
    isHere.current = true
    return () => { isHere.current = false }
  }, [])
  const store = async (change?: Promise<unknown>) => {
    setFailed(false)
    // A new version waits with loading the page again until this is stored, too.
    const stored = keepDraft(async () => { await change })
    try {
      await change
      if (isHere.current) onDone()
    } catch (error) {
      console.error('What was entered could not be stored', error)
      setFailed(true)
    } finally {
      stored()
    }
  }
  return { failed, store }
}

/**
 * A page where something is entered. All of it counts with Save, which stands at the top because no keyboard covers it there.
 * Back and a swipe throw it away.
 */
export function EditPage({ title, heading, about, failed, onSave, keep, onBack, children }: {
  title: string
  /** What it is about, where the fields don't say it, and more about that in small letters. */
  heading?: string
  about?: string
  failed: boolean
  onSave: () => void
  /** Stores what was entered so far. Only there while it can be stored. */
  keep?: () => Promise<unknown>
  onBack: () => void
  children: ReactNode
}) {
  const form = useId()
  // A new version loads the page again, and then what was entered would be gone.
  const keepNow = useEffectEvent(async () => { await keep?.() })
  useEffect(() => keepDraft(() => keepNow()), [])
  return (
    <>
      <Head title={title} onBack={onBack}><button form={form} className="button main">Save</button></Head>
      <section className="card">
        {heading && <h2>{heading}</h2>}
        {about && <p className="small">{about}</p>}
        <form id={form} className="name-form" noValidate onSubmit={e => { e.preventDefault(); onSave() }}>
          {children}
          {failed && <NotStored />}
        </form>
      </section>
    </>
  )
}
