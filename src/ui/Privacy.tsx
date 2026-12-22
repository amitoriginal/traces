import { Glyph, type GlyphName } from './parts'

/** Where anyone can read what the app does. */
export const CODE = 'https://github.com/amitoriginal/traces'

/**
 * What Traces promises about privacy. The welcome and the About section in the Data tab both show it, so it is written
 * once. Every sentence must stay true: a new outside address or anything that sends data changes it.
 *
 * The welcome leaves out the street map, as the owner chose. Without that exception next to it, "every other website
 * is blocked" wouldn't be true there, because the street map is on from the start, so the welcome doesn't say it.
 */
function promises(inDataTab: boolean): { glyph: GlyphName; title: string; text: string }[] {
  const all = [
    { glyph: 'phone', title: 'Stays on your iPhone.', text: 'Your files are read here and never uploaded. Traces has no accounts, and no server to send them to.' },
    { glyph: 'data', title: 'Your own folder.', text: 'Shortcuts save your data to your iCloud Drive. Traces reads it only when you load it.' },
    { glyph: 'lock', title: 'No tracking.', text: inDataTab ? 'No analytics and no ads. A rule in the app blocks every other website.' : 'No analytics, no ads, and nothing that follows you around.' },
    { glyph: 'map', title: 'One exception: streets.', text: 'The street map service sees which areas you look at, but never your steps, photos or exact places. You can switch it off above.' },
  ] as const
  return inDataTab ? [...all] : all.slice(0, 3)
}

export function Promises({ inDataTab = false }: { inDataTab?: boolean }) {
  return (
    <ul className="promises">
      {promises(inDataTab).map(({ glyph, title, text }) => (
        <li key={title}>
          <Glyph name={glyph} />
          <p><b>{title}</b> {text}</p>
        </li>
      ))}
    </ul>
  )
}
