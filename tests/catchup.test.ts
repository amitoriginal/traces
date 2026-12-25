import { afterEach, describe, expect, it, vi } from 'vitest'
import { catchUp } from '../src/data/catchUp'
import { parsePlaces } from '../src/data/parse'
import type { Dataset, DayRecord, ScreenRecord } from '../src/data/types'
import { openShortcut, recallStarted, rememberStarted, runShortcut, stillStarted } from '../src/ui/shortcuts'

const today = '2026-12-22'
const steps = (...dates: string[]): DayRecord[] => dates.map(date => ({ date, steps: 5000 }))
const screen = (...dates: string[]): ScreenRecord[] => dates.map(date => ({ date, app: 'Safari', seconds: 600 }))
const placed = (source: 'log' | 'photo', ...dates: string[]) => parsePlaces(dates.map(date => `${date}T09:00:00 | 48.2000 | 16.3700`).join('\n'), source).points
const missing = (part: Partial<Dataset>, on: string, loadedAt?: string, files: string[] = []) => catchUp({ days: [], screen: [], points: [], ...part }, on, { loadedAt, files: files.map(name => ({ name })) })

describe('what the shortcuts could still add', () => {
  it('asks for steps once yesterday is missing', () => {
    expect(missing({ days: steps('2026-12-19') }, today).steps).toEqual({ ends: '2026-12-19' })
    expect(missing({ days: steps('2026-12-20') }, today).steps).toEqual({ ends: '2026-12-20' })
    // Many days are known, and the newest has only its floors.
    expect(missing({ days: [...steps('2026-12-17', '2026-12-18', '2026-12-19'), { date: '2026-12-21', floors: 3 }] }, today).steps).toEqual({ ends: '2026-12-19' })
  })

  it('leaves steps alone while yesterday is there, also when it was saved before the day ended', () => {
    expect(missing({ days: steps('2026-12-21') }, today).steps).toBeUndefined()
    expect(missing({ days: [{ date: '2026-12-22', steps: 900, inProgress: true }] }, today).steps).toBeUndefined()
  })

  it('asks for this year from Save steps year when no steps were saved yet', () => {
    expect(missing({ days: [{ date: '2026-12-20', distanceKm: 3 }] }, today).steps).toEqual({ ends: undefined, years: [2026] })
  })

  it('asks for the year from Save steps year once the gap is longer than the 60 days of Save steps, with a day to spare', () => {
    expect(missing({ days: steps('2026-10-25') }, today).steps).toEqual({ ends: '2026-10-25' })
    expect(missing({ days: steps('2026-10-24') }, today).steps).toEqual({ ends: '2026-10-24', years: [2026] })
  })

  it('with no steps in early January, asks for last year first, so the first run brings more than a few days', () => {
    expect(missing({}, '2027-01-03').steps).toEqual({ ends: undefined, years: [2026, 2027] })
  })

  it('asks for steps and places also when one day is dated ahead, as after a wrong clock', () => {
    const found = missing({ days: steps('2026-12-19', '2028-01-01'), points: placed('log', '2026-12-19', '2028-01-01') }, today)
    expect([found.steps, found.places]).toEqual([{ ends: '2026-12-19' }, '2026-12-19'])
  })

  it('saves an unfinished newest day again, so an unfinished 31 December asks for its own year too', () => {
    const evening: DayRecord[] = [{ date: '2026-12-31', steps: 900, inProgress: true }]
    expect(missing({ days: evening }, '2027-03-15').steps).toEqual({ ends: '2026-12-30', years: [2026, 2027] })
    // The Data tab counts such a day as missing too, so both name the same one.
    expect(missing({ days: [{ date: '2026-12-19', steps: 5000 }, { date: '2026-12-20', steps: 900, inProgress: true }] }, today).steps).toEqual({ ends: '2026-12-19' })
  })

  it('names both years when a long break spans New Year', () => {
    expect(missing({ days: steps('2026-11-10') }, '2027-02-15').steps).toEqual({ ends: '2026-11-10', years: [2026, 2027] })
    expect(missing({ days: steps('2026-12-31') }, '2027-03-15').steps).toEqual({ ends: '2026-12-31', years: [2027] })
  })

  it('finds the first missing day of screen time, but not before the 11:00 save could have run', () => {
    expect(missing({ days: steps(today), screen: screen('2026-12-20') }, today).screen).toBeUndefined()
    expect(missing({ days: steps(today), screen: screen('2026-12-18', '2026-12-19') }, today).screen).toBe('2026-12-20')
  })

  it('skips screen time the iPhone no longer keeps, and asks for none when there never was any', () => {
    expect(missing({ days: steps(today), screen: screen('2026-10-01') }, today).screen).toBe('2026-11-25')
    expect(missing({ days: steps(today) }, today).screen).toBeUndefined()
  })

  it('names a day of screen time that is missing between others too, the oldest one first', () => {
    expect(missing({ screen: screen('2026-12-10', '2026-12-12', '2026-12-15', '2026-12-21') }, today).screen).toBe('2026-12-11')
    // A day with an empty file comes last, because the phone may have been off. It would hide the others for weeks.
    const files = ['screentime-2026-12-11.txt', 'screentime-2026-12-10.txt']
    expect(missing({ screen: screen('2026-12-10', '2026-12-12', '2026-12-15', '2026-12-21') }, today, undefined, files).screen).toBe('2026-12-13')
    expect(missing({ screen: screen('2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21') }, today, undefined, files).screen).toBe('2026-12-11')
    expect(missing({ screen: screen('2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21') }, today).screen).toBeUndefined()
  })

  it('asks for no screen time that may lie in the folder already, because nobody loaded that since', () => {
    const loadedAt = '2026-12-15T09:00:00Z'
    expect(missing({ screen: screen('2026-12-13') }, today, loadedAt).screen).toBeUndefined()
    expect(missing({ screen: screen('2026-12-12') }, today, loadedAt).screen).toBe('2026-12-13')
    // Missing when the folder was loaded, but gone from the iPhone by now.
    expect(missing({ screen: screen('2026-10-20') }, today, '2026-11-10T09:00:00Z').screen).toBeUndefined()
  })

  it('says when places are no longer saved, which a photo must not hide', () => {
    expect(missing({ points: placed('log', '2026-12-18', '2026-12-19') }, today).places).toBe('2026-12-19')
    expect(missing({ points: [...placed('log', '2026-12-19'), ...placed('photo', '2026-12-20', '2026-12-21')] }, today).places).toBe('2026-12-19')
    expect(missing({ points: placed('log', '2026-12-19', '2026-12-21') }, today).places).toBeUndefined()
  })

  it('claims nothing about places since the last load, or for someone who never saved one', () => {
    expect(missing({ points: placed('log', '2026-12-14') }, today, '2026-12-15T09:00:00Z').places).toBeUndefined()
    expect(missing({ points: placed('log', '2026-12-13') }, today, '2026-12-15T09:00:00Z').places).toBe('2026-12-13')
    expect(missing({ points: placed('photo', '2026-12-01') }, today).places).toBeUndefined()
  })

  it('says after a missed Sunday when photo places were last saved, as far as the folder was loaded since', () => {
    const photos = (files: string[], loadedAt?: string) => missing({}, today, loadedAt, files).photos
    // The 22nd is a Tuesday, and the 13th and the 20th were Sundays.
    expect(photos(['photos-2026-12-13.txt', 'photos-2026-12-06.txt'])).toBe('2026-12-13')
    expect(photos(['places-2026-12.txt', 'photos-2026-12-13.txt', 'photos-2025.txt'])).toBe('2026-12-13')
    expect(photos(['photos-2026-12-13.txt', 'photos-2026-12-20.txt', 'photos-2026-12-06.txt'])).toBeUndefined()
    expect(photos(['photos-2026-12-13.txt'], '2026-12-20T09:00:00Z')).toBeUndefined()
    // The files of the shortcut for a year say nothing about Sundays.
    expect(photos(['photos-from-2026-01-01.txt', 'photos-2025.txt', 'places-2026-12.txt'])).toBeUndefined()
  })
})

describe('what was started from the Data tab', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  const storage = (stored: Record<string, string> = {}) => ({ getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value } })

  it('is still known after the iPhone closed the app, and gone once the folder was loaded', () => {
    vi.stubGlobal('localStorage', storage())
    expect(recallStarted()).toEqual({})
    rememberStarted({ 'Save steps': '2026-12-24' })
    expect(recallStarted()).toEqual({ 'Save steps': '2026-12-24' })
    rememberStarted({})
    expect(recallStarted()).toEqual({})
  })

  it('waits until a whole folder with files was read, and not only one of its files', () => {
    const started = { 'Save steps': '2026-12-24' }
    expect(stillStarted(started, { ours: 41 }, true)).toEqual({})
    expect(stillStarted(started, { ours: 0 }, true)).toEqual(started)
    expect(stillStarted(started, { ours: 1 }, false)).toEqual(started)
  })

  it('is nothing when the storage is blocked or holds something else', () => {
    for (const text of ['not json', 'null', '7', '[]', '{"Save steps":true,"Save screen time":"soon"}']) {
      vi.stubGlobal('localStorage', storage({ 'started-shortcuts': text }))
      expect(recallStarted()).toEqual({})
    }
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    expect(recallStarted()).toEqual({})
    expect(() => rememberStarted({ 'Save steps': '2026-12-24' })).not.toThrow()
  })
})

describe('the link that runs a shortcut', () => {
  it('names the shortcut and hands it the day', () => {
    expect(runShortcut('Save steps', '2026-12-17')).toBe('shortcuts://run-shortcut?name=Save%20steps&input=text&text=2026-12-17')
    expect(runShortcut('Save screen time')).toBe('shortcuts://run-shortcut?name=Save%20screen%20time')
    expect(openShortcut('Save places')).toBe('shortcuts://open-shortcut?name=Save%20places')
  })
})
