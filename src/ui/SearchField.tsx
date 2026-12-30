import { useRef } from 'react'

/** A field that shows what fits while someone types. The search key only puts the keyboard away. */
export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (text: string) => void }) {
  const field = useRef<HTMLInputElement>(null)
  return (
    <form className="search glass" role="search" onSubmit={e => { e.preventDefault(); field.current?.blur() }}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="8.500" cy="8.500" r="5.500" /><path d="m13 13 4 4" /></svg>
      <input ref={field} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
      {value && (
        <button type="button" aria-label="Clear the search" onClick={() => { onChange(''); field.current?.focus() }}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m5.500 5.500 9 9m0-9-9 9" /></svg>
        </button>
      )}
    </form>
  )
}
