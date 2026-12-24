import { afterEach, describe, expect, it, vi } from 'vitest'
import { catchUp } from '../src/data/catchUp'
import type { DayRecord, ScreenRecord } from '../src/data/types'
import { recallStarted, rememberStarted, runShortcut, stillStarted } from '../src/ui/shortcuts'

const today = '2026-12-22'
const steps = (...dates: string[]): DayRecord[] => dates.map(date => ({ date, steps: 5000 }))
const screen = (...dates: string[]): ScreenRecord[] => dates.map(date => ({ date, app: 'Safari', seconds: 600 }))

describe('what the shortcuts could still add', () => {
  it('asks for steps once yesterday is missing', () => {
    expect(catchUp({ days: steps('2026-12-19'), screen: [] }, today).steps).toEqual({ ends: '2026-12-19' })
    expect(catchUp({ days: steps('2026-12-20'), screen: [] }, today).steps).toEqual({ ends: '2026-12-20' })
  })

  it('leaves steps alone while yesterday is there, also when it was saved before the day ended', () => {
    expect(catchUp({ days: steps('2026-12-21'), screen: [] }, today).steps).toBeUndefined()
    expect(catchUp({ days: [{ date: '2026-12-22', steps: 900, inProgress: true }], screen: [] }, today).steps).toBeUndefined()
  })

  it('asks for this year from Save steps year when no steps were saved yet', () => {
    expect(catchUp({ days: [{ date: '2026-12-20', distanceKm: 3 }], screen: [] }, today).steps).toEqual({ ends: undefined, years: [2026] })
  })

  it('asks for the year from Save steps year once the gap is longer than the 60 days of Save steps, with a day to spare', () => {
    expect(catchUp({ days: steps('2026-10-25'), screen: [] }, today).steps).toEqual({ ends: '2026-10-25' })
    expect(catchUp({ days: steps('2026-10-24'), screen: [] }, today).steps).toEqual({ ends: '2026-10-24', years: [2026] })
  })

  it('with no steps in early January, asks for last year first, so the first run brings more than a few days', () => {
    expect(catchUp({ days: [], screen: [] }, '2027-01-03').steps).toEqual({ ends: undefined, years: [2026, 2027] })
  })

  it('saves an unfinished newest day again, so an unfinished 31 December asks for its own year too', () => {
    const evening = [{ date: '2026-12-31', steps: 900, inProgress: true }]
    expect(catchUp({ days: evening, screen: [] }, '2027-03-15').steps).toEqual({ ends: '2026-12-31', years: [2026, 2027] })
  })

  it('names both years when a long break spans New Year', () => {
    expect(catchUp({ days: steps('2026-11-10'), screen: [] }, '2027-02-15').steps).toEqual({ ends: '2026-11-10', years: [2026, 2027] })
    expect(catchUp({ days: steps('2026-12-31'), screen: [] }, '2027-03-15').steps).toEqual({ ends: '2026-12-31', years: [2027] })
  })

  it('finds the first missing day of screen time, but not before the 11:00 save could have run', () => {
    expect(catchUp({ days: steps(today), screen: screen('2026-12-20') }, today).screen).toBeUndefined()
    expect(catchUp({ days: steps(today), screen: screen('2026-12-18', '2026-12-19') }, today).screen).toBe('2026-12-20')
  })

  it('skips screen time the iPhone no longer keeps, and asks for none when there never was any', () => {
    expect(catchUp({ days: steps(today), screen: screen('2026-10-01') }, today).screen).toBe('2026-11-25')
    expect(catchUp({ days: steps(today), screen: [] }, today).screen).toBeUndefined()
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
    expect(stillStarted(started, { filesRead: 1, skipped: 40 }, true)).toEqual({})
    expect(stillStarted(started, { filesRead: 0, skipped: 40 }, true)).toEqual({})
    expect(stillStarted(started, { filesRead: 0, skipped: 0 }, true)).toEqual(started)
    expect(stillStarted(started, { filesRead: 1, skipped: 0 }, false)).toEqual(started)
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
  })
})
