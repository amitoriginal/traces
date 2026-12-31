import { lazy, useDeferredValue, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useSetting } from './data/settings'
import type { DayKey } from './data/types'
import { useDataset, useModel } from './model'
import { AddPlace, type Adding } from './screens/AddPlace'
import { DataPages } from './screens/DataPages'
import { DataScreen } from './screens/DataScreen'
import { Day } from './screens/Day'
import { Diary } from './screens/Diary'
import { MapScreen } from './screens/MapScreen'
import { NamePage, type ToName } from './screens/NamePage'
import { NamePlaces, type Row } from './screens/NamePlaces'
import type { Calendar, Range } from './stats/daily'
import type { PlaceRef } from './stats/diary'
import { unnamedPlaces } from './stats/unnamed'
import { ignoreSecondTap } from './ui/doubleTap'
import { glideTo } from './ui/glide'
import { KeptHere, type Kept } from './ui/kept'
import { LoadNotice, useFileLoader } from './ui/loader'
import { loadMaps } from './ui/Maps'
import { Head, RangePicker, TAB_NAMES, TabBar, type DataPage, type Tab, type TrendsPart } from './ui/parts'
import { FIRST_VIEW, recallPlace, rememberPlace, rememberWelcomed, wasWelcomed, type DiaryView, type MapView } from './ui/place'
import { StoredHere, useHeldElsewhere, useStored } from './ui/stored'
import { useToday } from './ui/useToday'
import { useWayBack } from './ui/wayBack'
import { Welcome } from './ui/Welcome'

// It has no placeholder of its own. The page that is open stays until the next one can be drawn, as with every other page.
const loadTrends = () => import('./screens/Trends')
const Trends = lazy(loadTrends)
/** The other parts of the app are fetched quietly so long after the first screen. In milliseconds. */
const SETTLED = 1500

/** What someone looks at. All of it changes in one step, or something else would flash up on the way to another page. */
interface View {
  tab: Tab
  /** Kept while someone looks at a day, so they come back to the same part of Trends. */
  part: TrendsPart
  day?: DayKey
  diary: DiaryView
  /** Pages that lie on top of a tab: giving something a name, the ones behind the rows of the Data tab, adding a place to a day, and naming places one after the other. */
  toName?: ToName
  dataPage?: DataPage
  adding?: Adding
  naming: boolean
  /** The places to name and which of them comes next. Kept as it is, also when one of them got its name somewhere else. */
  row?: Row
  map: MapView
  /** What was unfolded or picked on the page. Each page has its own, and finds it again on the way back. */
  kept: Kept
}

/** The same with how far it was scrolled, which is all it takes to bring someone back there. */
interface Here extends View {
  scroll: number
  /** The list of the diary keeps its own place, also while a trip lies on top of it. */
  listScroll: number
}

/** Another search, another day in the Day tab, or another period on the Map is no other page. */
const isSamePage = (a: View, b: View) => a.tab === b.tab && Boolean(a.toName) === Boolean(b.toName) && a.dataPage === b.dataPage && a.adding?.step === b.adding?.step && a.naming === b.naming
  && a.diary.trip === b.diary.trip && a.diary.cards === b.diary.cards && a.diary.place?.kind === b.diary.place?.kind && a.diary.place?.id === b.diary.place?.id
  && a.map.list === b.map.list && isOpened(a.map) === isOpened(b.map)
/** Whether a map lies on top of another page, with a period of its own. */
const isOpened = ({ opened }: MapView) => opened !== undefined
const isList = ({ tab, diary }: View) => tab === 'diary' && !diary.trip

/** Whether the app has waited for its storage for so long that an empty page needs an explanation. */
function useStuck(isWaiting: boolean) {
  const [isLong, setLong] = useState(false)
  useEffect(() => {
    if (!isWaiting) return
    const timer = setTimeout(setLong, 8000, true)
    return () => clearTimeout(timer)
  }, [isWaiting])
  return isWaiting && isLong
}

/** What stands in place of the whole app while it can't show anything. */
const Message = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="app">
    <Head title="Traces" />
    <section className="card" role="status">
      <div className="card-head"><h2>{title}</h2></div>
      {children}
    </section>
  </main>
)

export function App() {
  const dataset = useDataset()
  const stored = useStored()
  const isHeldElsewhere = useHeldElsewhere()
  const isStuck = useStuck(!dataset.data || !stored)
  const [last] = useState(() => recallPlace())
  const [range, setRange] = useState<Range | undefined>(last.range)
  // A map is about where someone has ever been, and Trends about how things are now. So each keeps a period of its own.
  const [mapRange, setMapRange] = useState<Range>(last.mapRange ?? 'all')
  const [guides, setGuides] = useState(last.guides)
  const [view, setView] = useState<View>(() => ({
    tab: last.tab, part: last.part, day: last.day, diary: { ...last.diary, text: '' }, dataPage: last.dataPage, naming: last.naming, map: { ...FIRST_VIEW, ...last.map }, kept: new Map(),
  }))
  const change = (to: Partial<View>) => setView(now => ({ ...now, ...to }))
  const { tab, diary, map, toName, dataPage, adding, naming } = view
  // The tab bar answers a tap at once. The page follows a moment later, because building a map or chart takes time. Until
  // then, the old page stays, with everything that belongs to it.
  const before = useDeferredValue(view)
  const isHere = isSamePage(before, view)
  const page = isHere ? view : before
  const diaryScroll = useRef(isList(view) ? last.scroll : 0)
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
  const model = useModel(dataset, page.tab === 'map' ? page.map.opened ?? mapRange : range, today)

  // Saved on every change and when the app leaves the screen, because an iPhone may close it there without a word.
  // Until the old position is back on screen, it is kept as it was.
  const scrolled = useRef(false)
  useEffect(() => {
    const { text, place, ...diary } = page.diary
    // A search is forgotten with the app, so its place in the list would lead somewhere else.
    const searched = isList(page) && Boolean(text || place)
    const { layer, opened, list, seen } = page.map
    // So would a list of the single places on one part of the map, because no part of it is written down.
    const kept = list === 'places' && seen?.close ? undefined : list
    const save = () => rememberPlace({ tab: page.tab, part: page.part, diary, map: { layer, opened, list: kept }, range, mapRange, day: page.day, dataPage: page.dataPage, naming: page.naming, guides, scroll: searched ? 0 : scrolled.current ? scrollY : last.scroll })
    save()
    document.addEventListener('visibilitychange', save)
    return () => document.removeEventListener('visibilitychange', save)
  }, [page, range, mapRange, guides, last])

  // Waits for the settings and for what else is stored too, so glass never flashes up for someone who switched it off, and
  // nothing moves.
  const ready = Boolean(model) && solid !== undefined && streets !== undefined && stored !== undefined
  useEffect(() => {
    if (!ready || scrolled.current) return
    scrolled.current = true
    if (last.scroll) scrollTo(0, last.scroll)
  }, [ready, last])

  // On a very first visit there is no copy for offline use yet. A part that is only loaded once its tab is opened would then be
  // missing when the connection goes.
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(() => { void Promise.allSettled([loadTrends(), loadMaps()]) }, SETTLED)
    return () => clearTimeout(timer)
  }, [ready])

  // Another screen starts at the top, and one that someone comes back to where they left it, but only once it is really
  // there. `focused` is what had the focus when the way there began, if the title should get it.
  const [arrival, setArrival] = useState<{ scroll: number; focused?: Element | null }>()
  const arrived = useDeferredValue(arrival)
  const arrive = (scroll = 0, onTitle = false) => setArrival({ scroll, ...(onTitle ? { focused: document.activeElement } : {}) })
  const settle = useEffectEvent(({ scroll, focused }: NonNullable<typeof arrival>) => {
    // The list of the diary goes back to where it was by itself.
    if (!isList(page)) scrollTo(0, scroll)
    // What was tapped is gone with its page. A screen reader goes on from the title of the new one, and not from nowhere.
    // On a busy phone that can take a second. Whoever has started something new by then, such as a name, keeps the focus.
    const now = document.activeElement
    if (focused !== undefined && (now === focused || now === document.body || !now)) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  })
  useLayoutEffect(() => { if (arrived) settle(arrived) }, [arrived])

  const way = useWayBack<Here>({
    now: () => ({ ...view, scroll: scrollY, listScroll: diaryScroll.current }),
    goTo: ({ scroll, listScroll, ...there }) => {
      diaryScroll.current = listScroll
      setView(there)
      arrive(scroll, true)
    },
    up: () => {
      const closed: Partial<View> = toName ? { toName: undefined } : dataPage ? { dataPage: undefined } : adding ? { adding: undefined } : naming ? { naming: false }
        : tab === 'diary' ? { diary: { ...diary, [diary.cards ? 'cards' : diary.trip ? 'trip' : 'place']: undefined } }
          : tab === 'map' ? { map: map.list ? { ...map, list: undefined, seen: undefined } : FIRST_VIEW } : {}
      change({ ...closed, kept: new Map() })
      arrive(0, true)
    },
  })

  /** Closes every day, trip and place that is open somewhere, also on the way back. */
  const forgetPlaces = () => {
    way.forget()
    diaryScroll.current = 0
    change({ day: undefined, diary: { part: 'days', text: '' }, toName: undefined, adding: undefined, row: undefined, map: FIRST_VIEW })
  }
  // What someone opened of the made-up person says nothing about their own days.
  const isMadeUp = dataset.data?.isSample
  const wasMadeUp = useRef(false)
  const leaveSample = useEffectEvent(forgetPlaces)
  useLayoutEffect(() => {
    if (wasMadeUp.current && isMadeUp === false) leaveSample()
    wasMadeUp.current = isMadeUp === true
  }, [isMadeUp])

  if (dataset.failed || stored?.failed) {
    return (
      <Message title="Traces could not open its storage">
        <p>Nothing was deleted. Open Traces again.</p>
        <p className="card-note">If this page comes back, check that the iPhone has free space and that Private Browsing is off, or restart the iPhone.</p>
        <button className="button main wide" onClick={() => location.reload()}>Open again</button>
      </Message>
    )
  }
  if (!model || !ready || !stored) {
    if (isHeldElsewhere) return <Message title="Open in another window"><p>Close the other window with Traces, and it goes on here. Nothing is lost.</p></Message>
    return isStuck && <Message title="Still opening"><p>The storage on this device does not answer yet. Nothing was deleted. Close Traces completely, then open it again.</p></Message>
  }

  const go = (next: Tab) => {
    if (loader.state.status === 'done') loader.dismiss()
    const { trip, place } = diary
    const onTop = Boolean(toName) || Boolean(dataPage) || Boolean(adding) || naming || (tab === 'diary' && Boolean(trip)) || (tab === 'map' && (isOpened(map) || Boolean(map.list)))
    // As in Apple's apps, a tap on the open tab leads back to its first page, and there to the top. The Day tab has no
    // first page, so an opened day stays, and with it the way back to where it was opened.
    if (next === tab && !onTop) {
      if (tab !== 'diary' || !place) return glideTo(0)
      scrollTo(0, 0)
      diaryScroll.current = 0
      return way.home(() => change({ diary: { ...diary, place: undefined } }))
    }
    const first: Partial<View> = { tab: next, toName: undefined, dataPage: undefined, adding: undefined, naming: false, map: FIRST_VIEW, kept: new Map() }
    way.home(() => {
      change({ ...first, diary: { ...diary, cards: undefined, ...(next === tab ? { trip: undefined, place: undefined } : {}) } })
      arrive()
    })
    // The diary was left with a trip open, so the way back from it leads to the list.
    if (next === 'diary' && next !== tab && trip) way.open(() => {}, { ...view, ...first, kept: new Map(), diary: { ...diary, trip: undefined, cards: undefined }, scroll: 0, listScroll: diaryScroll.current })
  }
  // While the next page is still being built, the old one stays on the screen. A tap there no longer counts, or it would
  // open the same page twice, or skip one on the way back.
  const back = () => { if (isHere) way.back() }
  /** What was entered is saved, so all pages about it close. */
  const saved = (pages = 1) => {
    if (!isHere) return
    ignoreSecondTap()
    way.close(pages)
  }
  /** Opens a page on top of the one that is shown, so a swipe leads back to it. `first` runs once that one is remembered. */
  const open = (to: Partial<View>, first?: () => void) => {
    if (!isHere) return
    // A page can be there within a moment, with a row of its own right under the finger.
    ignoreSecondTap()
    if (loader.state.status === 'done') loader.dismiss()
    way.open(() => {
      first?.()
      change({ ...to, kept: new Map() })
      arrive(0, true)
    })
  }
  // Another day in the same tab is drawn at once, so it is seen from its top.
  const replay = (chosen: DayKey) => open({ day: chosen, tab: 'day', naming: false }, () => { if (tab === 'day') scrollTo(0, 0) })
  const addPlace = (next: Omit<Adding, 'depth'>) => open({ adding: { ...next, depth: (adding?.depth ?? 0) + 1 } })
  const showTrip = (inTrip: DayKey) => open({ diary: { ...diary, trip: inTrip, cards: undefined }, tab: 'diary' })
  const showPeriod = (period: Calendar) => open({ tab: 'map', map: { ...FIRST_VIEW, opened: period } })
  /** Another period starts with its own numbers, so the place that covers them closes. */
  const showRange = (range: Range) => {
    if (!isOpened(map)) setMapRange(range)
    change({ map: { ...map, pick: undefined, ...(isOpened(map) && { opened: range }) } })
  }
  const showName = (what: ToName) => open({ toName: what })
  const showPlace = (at: PlaceRef) => open({ diary: { part: 'days', text: '', place: at }, tab: 'diary' }, () => { diaryScroll.current = 0 })
  /** Everything was deleted. No tab may lead back to a day or a trip of it. The page that says so stays. */
  const forgetAll = () => {
    if (loader.state.status === 'done') loader.dismiss()
    setRange(undefined)
    setMapRange('all')
    forgetPlaces()
  }
  const welcomed = (next?: Tab) => {
    rememberWelcomed()
    setWelcome(false)
    if (next) go(next)
  }

  // Opens on the newest finished day. A chosen day is dropped when newly loaded files do not cover it. Today is there
  // before its files are, for how it was and a note.
  const { daysWithData, openDays } = model
  const newest = daysWithData.findLast(d => d <= model.lastDay) ?? daysWithData.at(-1) ?? model.lastDay
  const shownDay = page.day && page.day >= openDays[0]! && page.day <= today ? page.day : newest

  const { isSample } = model.data
  const notes = (
    <>
      <LoadNotice loader={loader} onFiles={() => open({ dataPage: 'files' })} />
      {isSample && loader.state.status !== 'reading' && (
        <div className="notice welcome">
          <img src="./icon.svg" alt="" width={44} height={44} />
          <div>
            <p><b>Traces</b>, where the days go.</p>
            <p>This is sample data. Load your own files{page.tab === 'data' ? '' : ' in the Data tab'} to replace it.</p>
          </div>
        </div>
      )}
    </>
  )

  const screen = (
    <KeptHere value={page.kept}>
      {/* Text fades out before it reaches the bars, so they stay readable. */}
      <div className="edge top" aria-hidden="true" />
      <div className="edge bottom" aria-hidden="true" />
      <main className="app">
        {loader.inputs}
        {page.toName ? <NamePage model={model} toName={page.toName} onBack={back} onDone={saved} />
          : page.dataPage ? <DataPages page={page.dataPage} model={model} loader={loader} guides={guides} onGuides={setGuides} onBack={back} onFiles={() => open({ dataPage: 'files' })} onDeleted={forgetAll} />
          : page.adding ? <AddPlace model={model} adding={page.adding} today={today} onOpen={next => addPlace({ ...page.adding!, ...next })} onBack={back} onDone={() => saved(page.adding!.depth)} />
          : page.naming ? <NamePlaces model={model} row={page.row} onRow={row => change({ row })} onBack={back} onDay={replay} /> : (
          <>
            {/* The diary and the Map bring their own. Their menus follow what they show. */}
            {page.tab !== 'diary' && page.tab !== 'map' && (
              <Head title={TAB_NAMES[page.tab]} sample={isSample}>
                {page.tab === 'trends' && <RangePicker value={model.range} onChange={setRange} />}
                {page.tab === 'day' && shownDay !== today && <button className="button glass" onClick={() => { change({ day: today }); glideTo(0) }}>Today</button>}
              </Head>
            )}
            {page.tab === 'day' && <Day key={isSample ? 'sample' : 'own'} model={model} day={shownDay} today={shownDay === newest || shownDay === today ? today : undefined} onDay={day => change({ day })} onOpen={replay} onTrip={showTrip} onPlace={showPlace} onName={showName} onAdd={changed => addPlace({ day: shownDay, step: changed ? 'times' : 'list', changed })} notes={notes} />}
            {page.tab === 'diary' && <Diary model={model} view={page.diary} today={today} onView={next => change({ diary: next })} onOpen={next => open({ diary: next })} onBack={back} onPeriod={showPeriod} onDay={replay} onPlace={showPlace} onName={showName} scrollRef={diaryScroll} notes={notes} />}
            {page.tab === 'map' && <MapScreen model={model} view={page.map} today={today} onRange={showRange} onView={next => change({ map: next })} onOpen={next => open({ map: next })} onBack={back} onDay={replay} onTrip={t => showTrip(t.from)} onPlace={showPlace} onName={showName} onNaming={() => open({ row: { places: unnamedPlaces(model, stored.skipped), at: 0 }, naming: true })} notes={notes} />}
            {page.tab === 'trends' && <>{notes}<Trends model={model} part={page.part} onPart={part => change({ part })} onDay={replay} /></>}
            {page.tab === 'data' && <>{notes}<DataScreen model={model} loader={loader} onPage={next => open({ dataPage: next })} /></>}
          </>
        )}
      </main>
      <TabBar tab={tab} onChange={go} />
      {/* Only a first visit sees it: stored data of one's own never shows the made-up person. */}
      {welcome && isSample && !page.dataPage && !page.naming && <Welcome onLookAround={() => welcomed()} onOwnData={() => welcomed('data')} />}
    </KeptHere>
  )
  return <StoredHere value={stored}>{screen}</StoredHere>
}
