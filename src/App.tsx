import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSetting } from './data/settings'
import type { DayKey } from './data/types'
import { useDataset, useModel } from './model'
import { DataPages } from './screens/DataPages'
import { DataScreen } from './screens/DataScreen'
import { Day } from './screens/Day'
import { Diary } from './screens/Diary'
import { FIRST_VIEW, MapScreen, type MapView } from './screens/MapScreen'
import { NamePlaces, type Row } from './screens/NamePlaces'
import { Trends } from './screens/Trends'
import type { Range } from './stats/daily'
import { yearsOf, type PlaceRef } from './stats/diary'
import { KeptHere, type Kept } from './ui/kept'
import { LoadNotice, useFileLoader } from './ui/loader'
import { Head, RangePicker, TAB_NAMES, TabBar, type DataPage, type Tab, type TrendsPart } from './ui/parts'
import { recallPlace, rememberPlace, rememberWelcomed, wasWelcomed, type DiaryView } from './ui/place'
import { StoredHere, useHeldElsewhere, useStored } from './ui/stored'
import { useToday } from './ui/useToday'
import { useWayBack } from './ui/wayBack'
import { Welcome } from './ui/Welcome'

/** Where someone is, with everything it takes to bring them back there. */
interface Here {
  tab: Tab
  part: TrendsPart
  day?: DayKey
  diary: DiaryView
  dataPage?: DataPage
  naming: boolean
  /** The places to name and which of them comes next. Kept as it is, also when one of them got its name somewhere else. */
  row?: Row
  map: MapView
  kept: Kept
  scroll: number
  /** The list of the diary keeps its own place, also while a trip or a year lies on top of it. */
  listScroll: number
}

export function App() {
  const data = useDataset()
  const stored = useStored()
  const isHeldElsewhere = useHeldElsewhere()
  const [last] = useState(() => recallPlace())
  const [range, setRange] = useState<Range | undefined>(last.range)
  // A map is about where someone has ever been, and Trends about how things are now. So each keeps a period of its own.
  const [mapRange, setMapRange] = useState<Range>(last.mapRange ?? 'all')
  const [tab, setTab] = useState<Tab>(last.tab)
  const [day, setDay] = useState<DayKey | undefined>(last.day)
  // Pages that lie on top of a tab: the ones behind the rows of the Data tab, and naming places one after the other.
  const [dataPage, setDataPage] = useState(last.dataPage)
  const [naming, setNaming] = useState(last.naming)
  const [row, setRow] = useState<Row>()
  const [guides, setGuides] = useState(last.guides)
  // Kept here, so coming back from a day returns to the same part of Trends.
  const [part, setPart] = useState<TrendsPart>(last.part)
  // The same for the diary, with how far its list was scrolled.
  const [diary, setDiary] = useState<DiaryView>({ ...last.diary, text: '' })
  const { part: diaryPart, trip, year, place } = diary
  const [mapView, setMapView] = useState(FIRST_VIEW)
  // What was unfolded or picked on the page that is open. Each page has its own, and finds it again on the way back.
  const [kept, setKept] = useState<Kept>(() => new Map())
  // The tab bar answers a tap at once. The page follows a moment later, because building a map or chart takes time, and
  // in one step, or something else would flash up on the way to it. Until then, the old page keeps what belongs to it.
  const where = useMemo(() => ({ tab, dataPage, naming, trip, year, place }), [tab, dataPage, naming, trip, year, place])
  const target = useMemo(() => ({ where, day, diary, mapView, kept }), [where, day, diary, mapView, kept])
  const before = useDeferredValue(target)
  const page = before.where
  const { tab: shown, dataPage: onDataPage, naming: inNaming } = page
  const isHere = page === where
  const held = isHere ? target : before
  const diaryScroll = useRef(last.tab === 'diary' && !last.diary.trip && !last.diary.year ? last.scroll : 0)
  const loader = useFileLoader()
  const [welcome, setWelcome] = useState(() => !wasWelcomed())
  const today = useToday()
  const solid = useSetting('solid')
  const streets = useSetting('streets')
  // The styles need to know both before anything is drawn. With streets, the maps keep a place free for one more button.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('solid', solid === true)
    document.documentElement.classList.toggle('with-streets', streets === true)
  }, [solid, streets])
  const model = useModel(data, shown === 'map' ? mapRange : range)

  // Saved on every change and when the app leaves the screen, because an iPhone may close it there without a word.
  // Until the old position is back on screen, it is kept as it was.
  const scrolled = useRef(false)
  // A search is forgotten with the app, so its place in the list would lead somewhere else.
  const searched = shown === 'diary' && !trip && !year && Boolean(diary.text || place)
  useEffect(() => {
    const save = () => rememberPlace({ tab: shown, part, diary: { part: diaryPart, year, trip }, range, mapRange, day, dataPage: onDataPage, naming: inNaming, guides, scroll: searched ? 0 : scrolled.current ? scrollY : last.scroll })
    save()
    document.addEventListener('visibilitychange', save)
    return () => document.removeEventListener('visibilitychange', save)
  }, [shown, part, diaryPart, trip, year, searched, range, mapRange, day, onDataPage, inNaming, guides, last])

  // Waits for the settings and for what else is stored too, so glass never flashes up for someone who switched it off, and
  // nothing moves.
  const ready = Boolean(model) && solid !== undefined && streets !== undefined && stored !== undefined
  useEffect(() => {
    if (!ready || scrolled.current) return
    scrolled.current = true
    if (last.scroll) scrollTo(0, last.scroll)
  }, [ready, last])

  // Another screen starts at the top, and one that someone comes back to where they left it, but only once it is really
  // there. The list of the diary goes back to where it was by itself.
  const goal = useRef<number>(undefined)
  const [arrivals, setArrivals] = useState(0)
  const arrived = useDeferredValue(arrivals)
  /** What had the focus when the way to another page began, if the title should get it there. */
  const focused = useRef<Element | null>(undefined)
  const arrive = (scroll = 0, onTitle = false) => {
    goal.current = scroll
    focused.current = onTitle ? document.activeElement : undefined
    setArrivals(n => n + 1)
  }
  useLayoutEffect(() => {
    if (goal.current === undefined) return
    const onList = page.tab === 'diary' && !page.trip && !page.year
    if (!onList) scrollTo(0, goal.current)
    goal.current = undefined
    // What was tapped is gone with its page. A screen reader goes on from the title of the new one, and not from nowhere.
    // On a busy phone that can take a second. Whoever has started something new by then, such as a name, keeps the focus.
    const now = document.activeElement
    if (focused.current !== undefined && (now === focused.current || now === document.body || !now)) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
    focused.current = undefined
  }, [page, arrived])

  const way = useWayBack<Here>({
    now: () => ({ tab, part, day, diary, dataPage, naming, row, map: mapView, kept, scroll: scrollY, listScroll: diaryScroll.current }),
    goTo: here => {
      diaryScroll.current = here.listScroll
      setMapView(here.map)
      setKept(here.kept)
      setTab(here.tab)
      setPart(here.part)
      setDay(here.day)
      setDiary(here.diary)
      setDataPage(here.dataPage)
      setNaming(here.naming)
      setRow(here.row)
      arrive(here.scroll, true)
    },
    up: () => {
      if (dataPage) setDataPage(undefined)
      else if (naming) setNaming(false)
      else if (tab === 'diary') setDiary({ ...diary, ...(trip ? { trip: undefined } : year ? { year: undefined } : { place: undefined }) })
      setKept(new Map())
      arrive(0, true)
    },
  })

  if (!model || !ready || !stored) {
    return isHeldElsewhere && (
      <main className="app">
        <Head title="Traces" />
        <section className="card" role="status">
          <h2>Open in another window</h2>
          <p>Close the other window with Traces, and it goes on here. Nothing is lost.</p>
        </section>
      </main>
    )
  }

  const go = (next: Tab) => {
    if (loader.state.status === 'done') loader.dismiss()
    const onTop = tab === 'diary' ? Boolean(trip || year) : Boolean(dataPage) || naming
    // As in Apple's apps, a tap on the open tab leads back to its first page, and there to the top. The Day tab has no
    // first page, so an opened day stays, and with it the way back to where it was opened.
    if (next === tab && !onTop) {
      if (tab !== 'diary' || !place) return scrollTo({ top: 0, behavior: 'smooth' })
      scrollTo(0, 0)
      diaryScroll.current = 0
      return way.home(() => setDiary({ ...diary, place: undefined }))
    }
    way.home(() => {
      setMapView(FIRST_VIEW)
      setKept(new Map())
      if (next === tab) setDiary({ ...diary, trip: undefined, year: undefined, place: undefined })
      setTab(next)
      setDataPage(undefined)
      setNaming(false)
      arrive()
    })
    // The diary was left with a trip or a year open, so the way back from it leads to the year and to the list.
    if (next === 'diary' && next !== tab) {
      const below = (view: DiaryView): Here => ({ tab: 'diary', part, day, diary: view, naming: false, map: FIRST_VIEW, kept: new Map(), scroll: 0, listScroll: diaryScroll.current })
      if (trip || year) way.open(() => {}, below({ ...diary, trip: undefined, year: undefined }))
      if (trip && year) way.open(() => {}, below({ ...diary, trip: undefined }))
    }
  }
  // While the next page is still being built, the old one stays on the screen. A tap there no longer counts, or it would
  // open the same page twice, or skip one on the way back.
  const back = () => { if (isHere) way.back() }
  /** Opens a page on top of the one that is shown, so a swipe leads back to it. */
  const open = (change: () => void) => {
    if (!isHere) return
    if (loader.state.status === 'done') loader.dismiss()
    way.open(() => {
      setKept(new Map())
      change()
      arrive(0, true)
    })
  }
  const replay = (chosen: DayKey) => open(() => {
    // Another day on the same tab is drawn at once, so it is seen from its top.
    if (tab === 'day') scrollTo(0, 0)
    setDay(chosen)
    setTab('day')
    setNaming(false)
  })
  const showTrip = (inTrip: DayKey) => open(() => {
    setDiary({ ...diary, year: undefined, trip: inTrip })
    setTab('diary')
  })
  const showPlace = (at: PlaceRef) => open(() => {
    diaryScroll.current = 0
    setDiary({ part: 'days', text: '', place: at })
    setTab('diary')
  })
  /** Everything was deleted. No tab may lead back to a day, a trip or a year of it. The page that says so stays. */
  const forgetAll = () => {
    if (loader.state.status === 'done') loader.dismiss()
    way.forget()
    diaryScroll.current = 0
    setDay(undefined)
    setDiary({ part: 'days', text: '' })
    setRange(undefined)
    setMapRange('all')
    setMapView(FIRST_VIEW)
  }
  const welcomed = (next?: Tab) => {
    rememberWelcomed()
    setWelcome(false)
    if (next) go(next)
  }

  // Opens on the newest finished day. A chosen day is dropped when newly loaded files do not cover it.
  const days = model.daysWithData
  const latest = days.at(-1)
  const newest = days.findLast(d => d <= model.lastDay) ?? latest ?? model.lastDay
  const chosen = held.day
  const shownDay = chosen && days.length && chosen >= days[0] && chosen <= latest! ? chosen : newest

  const { isSample } = model.data
  const notes = (
    <>
      <LoadNotice loader={loader} />
      {stored.failed && (
        <div className="notice" role="status">
          <div>
            <p><b>Traces could not open its storage.</b> Nothing was deleted, but until it opens, you see sample data.</p>
            <p>Close other windows with Traces. Check that the iPhone has free space and that Private Browsing is off. Then open Traces again.</p>
          </div>
        </div>
      )}
      {isSample && !stored.failed && loader.state.status !== 'reading' && (
        <div className="notice welcome">
          <img src="./icon.svg" alt="" width={44} height={44} />
          <div>
            <p><b>Traces</b>, where the days go.</p>
            <p>This is sample data. Load your own files{shown === 'data' ? '' : ' in the Data tab'} to replace it.</p>
          </div>
        </div>
      )}
    </>
  )

  const screen = (
    <KeptHere value={held.kept}>
      {/* Text fades out before it reaches the bars, so they stay readable. */}
      <div className="edge top" aria-hidden="true" />
      <div className="edge bottom" aria-hidden="true" />
      <main className="app">
        {loader.inputs}
        {onDataPage ? <DataPages page={onDataPage} model={model} loader={loader} guides={guides} onGuides={setGuides} onBack={back} onDeleted={forgetAll} /> : inNaming ? <NamePlaces model={model} row={row} onRow={setRow} onBack={back} onDay={replay} /> : (
          <>
            {/* The diary brings its own, because its menu follows the list. */}
            {shown !== 'diary' && (
              <Head title={TAB_NAMES[shown]} sample={isSample}>
                {shown === 'map' && <RangePicker value={model.range} years={yearsOf(model.daysWithData)} onChange={setMapRange} />}
                {shown === 'trends' && <RangePicker value={model.range} onChange={setRange} />}
                {shown === 'day' && latest && shownDay !== latest && <button className="button glass" onClick={() => { setDay(latest); scrollTo({ top: 0, behavior: 'smooth' }) }}>{latest === today ? 'Today' : 'Latest day'}</button>}
              </Head>
            )}
            {shown === 'day' && <Day key={isSample ? 'sample' : 'own'} model={model} day={shownDay} today={shownDay >= newest ? today : undefined} onDay={setDay} onOpen={replay} onTrip={showTrip} notes={notes} />}
            {shown === 'diary' && <Diary model={model} view={held.diary} today={today} onView={setDiary} onOpen={next => open(() => setDiary(next))} onBack={back} onDay={replay} onPlace={showPlace} scrollRef={diaryScroll} notes={notes} />}
            {shown === 'map' && <MapScreen model={model} view={held.mapView} onView={setMapView} onDay={replay} onPlace={showPlace} onNaming={() => open(() => { setRow(undefined); setNaming(true) })} notes={notes} />}
            {shown === 'trends' && <>{notes}<Trends model={model} part={part} onPart={setPart} onDay={replay} /></>}
            {shown === 'data' && <>{notes}<DataScreen model={model} loader={loader} onPage={next => open(() => setDataPage(next))} /></>}
          </>
        )}
      </main>
      <TabBar tab={tab} onChange={go} />
      {/* Only a first visit sees it: stored data of one's own never shows the made-up person. */}
      {welcome && isSample && !onDataPage && !inNaming && <Welcome onLookAround={() => welcomed()} onOwnData={() => welcomed('data')} />}
    </KeptHere>
  )
  return <StoredHere value={stored}>{screen}</StoredHere>
}
