import { describe, expect, it } from 'vitest'
import { catchUp } from '../src/data/catchUp'
import type { DayRecord, ScreenRecord } from '../src/data/types'
import { runShortcut } from '../src/ui/shortcuts'

const today = '2026-12-22'
const steps = (...dates: string[]): DayRecord[] => dates.map(date => ({ date, steps: 5000 }))
const screen = (...dates: string[]): ScreenRecord[] => dates.map(date => ({ date, app: 'Safari', seconds: 600 }))

describe('what the shortcuts could still add', () => {
  it('asks for steps once yesterday is missing', () => {
    expect(catchUp({ days: steps('2026-12-19'), screen: [] }, today).steps).toEqual({ ends: '2026-12-19', history: false })
    expect(catchUp({ days: steps('2026-12-20'), screen: [] }, today).steps).toEqual({ ends: '2026-12-20', history: false })
  })

  it('leaves steps alone while yesterday is there, also when it was saved before the day ended', () => {
    expect(catchUp({ days: steps('2026-12-21'), screen: [] }, today).steps).toBeUndefined()
    expect(catchUp({ days: [{ date: '2026-12-22', steps: 900, inProgress: true }], screen: [] }, today).steps).toBeUndefined()
  })

  it('asks for the last 12 months when no steps were saved yet', () => {
    expect(catchUp({ days: [{ date: '2026-12-20', distanceKm: 3 }], screen: [] }, today).steps).toEqual({ ends: undefined, history: true })
  })

  it('asks for the last 12 months once the gap is longer than the 60 days of Save steps, with a day to spare', () => {
    expect(catchUp({ days: steps('2026-10-25'), screen: [] }, today).steps).toEqual({ ends: '2026-10-25', history: false })
    expect(catchUp({ days: steps('2026-10-24'), screen: [] }, today).steps).toEqual({ ends: '2026-10-24', history: true })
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

describe('the link that runs a shortcut', () => {
  it('names the shortcut and hands it the day', () => {
    expect(runShortcut('Save steps', '2026-12-17')).toBe('shortcuts://run-shortcut?name=Save%20steps&input=text&text=2026-12-17')
    expect(runShortcut('Save screen time')).toBe('shortcuts://run-shortcut?name=Save%20screen%20time')
  })
})
