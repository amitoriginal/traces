import { useEffect, useRef } from 'react'
import { Promises } from './Privacy'

/**
 * What a first visit opens with: what Traces is and what it promises about privacy, before the made-up person behind
 * it, the way Apple's own apps greet. It shows once. The small welcome above the made-up data stays, but on a phone it
 * sits below the map.
 */
export function Welcome({ onLookAround, onOwnData }: { onLookAround: () => void; onOwnData: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // As a modal dialog it keeps VoiceOver and the keyboard inside, and nothing behind it can be touched.
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
    // VoiceOver starts with the title, not with a button.
    title.current?.focus()
  }, [])
  return (
    <dialog ref={dialog} className="welcome-screen" aria-labelledby="welcome-title" onCancel={onLookAround}>
      <div className="welcome-body">
        <img src="./icon.svg" alt="" width={88} height={88} />
        <h2 id="welcome-title" ref={title} tabIndex={-1}>Welcome to Traces</h2>
        <p className="welcome-tagline">Where the days go.</p>
        <p className="welcome-intro">Your days on a map, the places you go and the patterns in your weeks, for your eyes only.</p>
        <Promises />
        <p className="small welcome-note">Until you load your own files, you see a made-up person.</p>
      </div>
      <div className="welcome-buttons">
        <button className="button main" onClick={onLookAround}>Look around</button>
        <button className="button" onClick={onOwnData}>Use my own data</button>
      </div>
    </dialog>
  )
}
