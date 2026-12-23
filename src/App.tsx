import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSetting } from './data/settings'
import type { DayKey } from './data/types'
import { useDataset, useModel } from './model'
import { DataScreen } from './screens/DataScreen'
import { Day } from './screens/Day'
import { Diary } from './screens/Diary'
import { MapScreen } from './screens/MapScreen'
import { Setup } from './screens/Setup'
import { Trends } from './screens/Trends'
import type { Range } from './stats/daily'
import type { PlaceRef } from './stats/diary'
import { LoadNotice, useFileLoader } from './ui/loader'
import { Head, RangePicker, TAB_NAMES, TabBar, type Tab, type TrendsPart } from './ui/parts'
import { recallPlace, rememberPlace, rememberWelcomed, wasWelcomed, type DiaryView } from './ui/place'
import { useToday } from './ui/useToday'
import { Welcome } from './ui/Welcome'

export function App() {
  const data = useDataset()
  const [last] = useState(() => recallPlace())
  const [range, setRange] = useState<Range | undefined>(last.range)
  const [tab, setTab] = useState<Tab>(last.tab)
  // The tab bar answers a tap at once. The screen follows a moment later, because building a map or chart takes time.
  const shown = useDeferredValue(tab)
  const [day, setDay] = useState<DayKey | undefined>(last.day)
  const [setup, setSetup] = useState(last.setup)
  // Both follow together, or the screen behind the guide would flash up on the way to another one.
  const inSetup = useDeferredValue(setup)
  const [guides, setGuides] = useState(last.guides)
  // Kept here, so coming back from a day returns to the same part of Trends.
  const [part, setPart] = useState<TrendsPart>(last.part)
  // The same for the diary, with how far its list was scrolled.
  const [diary, setDiary] = useState<DiaryView>({ ...last.diary, text: '' })
  const diaryScroll = useRef(last.tab === 'diary' && !last.diary.trip ? last.scroll : 0)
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
  const model = useModel(data, range)

  // Saved on every change and when the app leaves the screen, because an iPhone may close it there without a word.
  // Until the old position is back on screen, it is kept as it was.
  const scrolled = useRef(false)
  const { part: diaryPart, trip } = diary
  // A search is forgotten with the app, so its place in the list would lead somewhere else.
  const searched = shown === 'diary' && !trip && Boolean(diary.text || diary.place)
  useEffect(() => {
    const save = () => rememberPlace({ tab: shown, part, diary: { part: diaryPart, trip }, range, day, setup: inSetup, guides, scroll: searched ? 0 : scrolled.current ? scrollY : last.scroll })
    save()
    document.addEventListener('visibilitychange', save)
    return () => document.removeEventListener('visibilitychange', save)
  }, [shown, part, diaryPart, trip, searched, range, day, inSetup, guides, last])

  // Waits for the settings too, so glass never flashes up for someone who switched it off, and nothing moves.
  const ready = Boolean(model) && solid !== undefined && streets !== undefined
  useEffect(() => {
    if (!ready || scrolled.current) return
    scrolled.current = true
    if (last.scroll) scrollTo(0, last.scroll)
  }, [ready, last])

  // Another screen starts at the top, but only once it is really there. The diary goes back to where it was by itself.
  const toTop = useRef(false)
  useLayoutEffect(() => {
    if (toTop.current && shown !== 'diary') scrollTo(0, 0)
    toTop.current = false
  }, [shown, inSetup])

  if (!model || !ready) return null

  const go = (next: Tab) => {
    if (loader.state.status === 'done') loader.dismiss()
    // As in Apple's apps, a tap on the open tab leads back to its first page, and there to the top.
    if (next === tab && !setup) {
      if (tab !== 'diary' || !(diary.trip || diary.place)) return scrollTo({ top: 0, behavior: 'smooth' })
      if (diary.place && !diary.trip) scrollTo(0, 0)
      return setDiary({ ...diary, trip: undefined, place: undefined })
    }
    toTop.current = true
    setTab(next)
    setSetup(false)
  }
  const showSetup = (open: boolean) => {
    toTop.current = true
    setSetup(open)
  }
  const replay = (chosen: DayKey) => {
    setDay(chosen)
    go('day')
  }
  const showTrip = (inTrip: DayKey) => {
    setDiary({ ...diary, trip: inTrip })
    go('diary')
  }
  const showPlace = (place: PlaceRef) => {
    diaryScroll.current = 0
    setDiary({ part: 'days', text: '', place })
    go('diary')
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
  const shownDay = day && days.length && day >= days[0] && day <= latest! ? day : newest

  const { isSample } = model.data
  const notes = (
    <>
      <LoadNotice loader={loader} />
      {isSample && loader.state.status !== 'reading' && (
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

  return (
    <>
      {/* Text fades out before it reaches the bars, so they stay readable. */}
      <div className="edge top" aria-hidden="true" />
      <div className="edge bottom" aria-hidden="true" />
      <main className="app">
        {loader.inputs}
        {inSetup ? <Setup guides={guides} onGuides={setGuides} onBack={() => showSetup(false)} /> : (
          <>
            {/* The diary brings its own, because its menu follows the list. */}
            {shown !== 'diary' && (
              <Head title={TAB_NAMES[shown]} sample={isSample}>
                {(shown === 'map' || shown === 'trends') && <RangePicker value={model.range} onChange={setRange} />}
                {shown === 'day' && latest && shownDay !== latest && <button className="button glass" onClick={() => replay(latest)}>{latest === today ? 'Today' : 'Latest day'}</button>}
              </Head>
            )}
            {shown === 'day' && <Day key={isSample ? 'sample' : 'own'} model={model} day={shownDay} today={shownDay >= newest ? today : undefined} onDay={setDay} onTrip={showTrip} notes={notes} />}
            {shown === 'diary' && <Diary model={model} view={diary} onView={setDiary} onDay={replay} scrollRef={diaryScroll} notes={notes} />}
            {shown === 'map' && <MapScreen model={model} onDay={replay} onPlace={showPlace} notes={notes} />}
            {shown === 'trends' && <>{notes}<Trends model={model} part={part} onPart={setPart} onDay={replay} /></>}
            {shown === 'data' && <>{notes}<DataScreen model={model} loader={loader} onSetup={() => showSetup(true)} /></>}
          </>
        )}
      </main>
      <TabBar tab={tab} onChange={go} />
      {/* Only a first visit sees it: stored data of one's own never shows the made-up person. */}
      {welcome && isSample && !inSetup && <Welcome onLookAround={() => welcomed()} onOwnData={() => welcomed('data')} />}
    </>
  )
}
