import { Glyph, type GlyphName } from './parts'

/**
 * What Traces promises about privacy. The welcome and the page About Traces both show it, so it is written
 * once. Every sentence must stay true: a new outside address or anything that sends data changes it. The street map,
 * the one outside address, is explained in the Street map card of the settings, as the owner chose.
 */
const PROMISES: { glyph: GlyphName; title: string; text: string }[] = [
  { glyph: 'phone', title: 'Never uploaded.', text: 'Your files are read on your iPhone and nowhere else. Traces has no accounts and no server to send them to.' },
  { glyph: 'data', title: 'Your own folder.', text: 'Shortcuts save your data to your iCloud Drive. Traces reads it only when you load it.' },
  { glyph: 'lock', title: 'No tracking.', text: 'No analytics, no ads and no trackers.' },
]

export function Promises() {
  return (
    <ul className="promises">
      {PROMISES.map(({ glyph, title, text }) => (
        <li key={title}>
          <Glyph name={glyph} />
          <p><b>{title}</b> {text}</p>
        </li>
      ))}
    </ul>
  )
}
