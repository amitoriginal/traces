import { useEffect, useLayoutEffect, useMemo, useRef, useState, type UIEvent } from 'react'
import type { DayKey } from '../data/types'
import { loadWorld } from '../map/world'
import type { Model } from '../model'
import { cardsOf, sayCard, tripCards, type RecapCard } from '../stats/cards'
import { isMonth } from '../stats/daily'
import { totalOf, type DiaryDay } from '../stats/diary'
import { lengthOf, type Trip } from '../stats/trips'
import { sayKnown, sayPlaced, type PeriodStory, type Told } from '../stats/year'
import { CARD, drawScene, measureWith, sceneOf, type Scene } from '../ui/drawCard'
import { prefersStill } from '../ui/glide'
import { Head, MAP_LISTS } from '../ui/parts'
import { shareFile } from '../ui/shareFile'
import { SAVE_STEPS_YEAR } from '../ui/shortcuts'

/** So long the squares of a card fall, in milliseconds. */
const FALL = 1600

interface Made { url: string; file: File }

/** The logo comes with the app, and so do the outlines of the land. Should one be missing all the same, the cards are still worth having. */
async function loadLogo() {
  const logo = Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}icon.svg` })
  await logo.decode()
  return logo
}

const paper = (size: { width: number; height: number }) => {
  const canvas = Object.assign(document.createElement('canvas'), size)
  return { canvas, c: canvas.getContext('2d')! }
}

/** A card as a picture, for the page and for the share menu. */
async function make(scene: Scene, logo: HTMLImageElement | undefined, name: string): Promise<Made> {
  const { canvas, c } = paper(CARD)
  drawScene(c, scene, logo)
  const blob = await new Promise<Blob | null>(done => { canvas.toBlob(done, 'image/png') })
  // Safari keeps the memory of a canvas for long.
  canvas.width = 0
  if (!blob) throw new Error('The canvas gave no picture')
  const url = await new Promise<string>((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result as string)
    reader.onerror = () => fail(reader.error!)
    reader.readAsDataURL(blob)
  })
  return { url, file: new File([blob], name, { type: 'image/png' }) }
}

/** The squares of a card on their way down. They set off when the card is first looked at. */
function Falling({ scene, logo, isShown, onDone }: { scene: Scene; logo?: HTMLImageElement; isShown: boolean; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone }, [onDone])
  useLayoutEffect(() => {
    const paper = Object.assign(canvas.current!, CARD)
    return () => { paper.width = 0 }
  }, [])
  useLayoutEffect(() => {
    const c = canvas.current!.getContext('2d')!
    if (!isShown) {
      drawScene(c, scene, logo, 0)
      return
    }
    let start: number | undefined
    let frame = 0
    const step = (now: number) => {
      start ??= now
      const at = Math.min(1, (now - start) / FALL)
      drawScene(c, scene, logo, at)
      if (at < 1) frame = requestAnimationFrame(step)
      else done.current()
    }
    drawScene(c, scene, logo, 0)
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [scene, logo, isShown])
  return <canvas ref={canvas} aria-hidden="true" />
}

/** A year, a month or all time as cards, to look at and to share. */
export function CardsPage({ model, range, story, today, onBack }: { model: Model; range: Told; story: PeriodStory; today: DayKey; onBack: () => void }) {
  const cards = useMemo(() => cardsOf(model, model.diary(), range, story, today), [model, range, story, today])
  const hint = !story.steps && (range === 'all' || !isMonth(range))
    ? `Most cards need steps. If Health has them for ${range === 'all' ? 'these years' : range}, run ${SAVE_STEPS_YEAR} for ${range === 'all' ? 'each' : 'that'} year and load your files again.` : undefined
  const known = [sayKnown(story), sayPlaced(story)].filter(Boolean).join(' ')
  return <Cards given={cards} file={`traces-${range === 'all' ? 'all-time' : range}`} isSample={model.data.isSample} {...{ hint, known, onBack }} />
}

/** A single trip as cards. The page of the trip leads here, if there are any. */
export function TripCardsPage({ model, diary, trip, today, onBack }: { model: Model; diary: DiaryDay[]; trip: Trip; today: DayKey; onBack: () => void }) {
  const cards = useMemo(() => tripCards(model, diary, trip, today), [model, diary, trip, today])
  const days = diary.filter(d => d.day >= trip.from && d.day <= trip.to)
  const known = sayKnown({ steps: totalOf(days, 'steps'), km: totalOf(days, 'distanceKm'), length: lengthOf(trip) })
  return <Cards given={cards} file={`traces-trip-${trip.from}`} isSample={model.data.isSample} {...{ known, onBack }} />
}

interface CardsProps {
  given: RecapCard[]
  /** What their files are called, without the number of the card. */
  file: string
  isSample: boolean
  /** How there could be more of them. */
  hint?: string
  /** For how many days the numbers are known. */
  known?: string
  onBack: () => void
}

/** The cards are made here, and leave the phone only through its share menu. Files can be loaded while this page is open. Other cards then get a new page, so nothing of the old ones can stay on it. */
const Cards = (props: CardsProps) => <Deck key={JSON.stringify([props.file, props.isSample, props.given])} {...props} />

function Deck({ given, file, isSample, hint, known, onBack }: CardsProps) {
  const [cards] = useState(given)
  const [ready, setReady] = useState<{ scenes: Scene[]; logo?: HTMLImageElement }>()
  // Made before anyone taps, because Safari opens the share menu only right after a tap.
  const [made, setMade] = useState<Made[]>([])
  const [shown, setShown] = useState(0)
  const [landed, setLanded] = useState<number[]>([])
  const [isStill] = useState(prefersStill)
  const [note, setNote] = useState('')

  useEffect(() => {
    let isLeft = false
    const prepare = async () => {
      const [logo, world] = await Promise.all([loadLogo().catch(() => undefined), cards.some(c => c.kind === 'trips') ? loadWorld().catch(() => undefined) : undefined])
      if (isLeft) return
      const measure = measureWith(paper({ width: 1, height: 1 }).c)
      const scenes = cards.map(card => sceneOf(card, isSample, measure, world))
      setReady({ scenes, logo })
      for (const [i, scene] of scenes.entries()) {
        const next = await make(scene, logo, `${file}${scenes.length > 1 ? `-card-${i + 1}` : ''}.png`)
        if (isLeft) return
        setMade(before => [...before.slice(0, i), next])
      }
    }
    prepare().catch((error: unknown) => {
      console.error('The cards could not be made', error)
      if (!isLeft) setNote('The cards could not be made. Go back and open them again.')
    })
    return () => { isLeft = true }
  }, [cards, isSample, file])

  const look = ({ currentTarget: deck }: UIEvent<HTMLElement>) => {
    if (!deck.childElementCount) return
    const middle = deck.scrollLeft + deck.clientWidth / 2
    const away = [...deck.children].map(card => Math.abs((card as HTMLElement).offsetLeft + (card as HTMLElement).offsetWidth / 2 - middle))
    setShown(away.indexOf(Math.min(...away)))
  }
  const share = async ({ file }: Made) => {
    try {
      setNote(await shareFile(file) === 'downloaded' ? 'The card is in Downloads.' : '')
    } catch (error) {
      console.error('The card could not be handed over', error)
      setNote('The card could not be shared. Please try again.')
    }
  }
  const picture = made[shown]
  return (
    <>
      <Head title={MAP_LISTS.cards} sample={isSample} onBack={onBack}>
        {picture && <button className="button main" onClick={() => void share(picture)}>Share</button>}
      </Head>
      <ul className="deck" onScroll={look} tabIndex={0} aria-label="Cards">
        {ready?.scenes.map((scene, i) => (
          <li key={i} style={{ background: scene.ground }}>
            {made[i] && <img src={made[i].url} alt={`${cards.length > 1 ? `Card ${i + 1} of ${cards.length}. ` : ''}${sayCard(cards[i]!)}`} />}
            {!isStill && !(landed.includes(i) && made[i]) && <Falling scene={scene} logo={ready.logo} isShown={i === shown} onDone={() => setLanded(before => [...before, i])} />}
          </li>
        ))}
      </ul>
      {cards.length > 1 && <p className="deck-dots" aria-hidden="true">{cards.map((card, i) => <i key={card.kind} className={i === shown ? 'on' : undefined} />)}</p>}
      <p className="small on-page" role="status">{note}</p>
      {hint && <p className="card-note on-page">{hint}</p>}
      <p className="card-note on-page">{known} The cards show the days you were away, and the names of your trips and of cities you visited, also those you chose. They don’t show home, work, exact places, notes or moods.{cards.some(c => c.kind === 'trips') && ' If you once lived in one of these cities, mark a place there as Home and the cards leave it out.'}</p>
    </>
  )
}
