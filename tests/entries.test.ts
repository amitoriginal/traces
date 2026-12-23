import { describe, expect, it } from 'vitest'
import { countEntries, describeEntries, nameWithKind, parseBackup, shouldRestore, toBackupText } from '../src/data/entries'
import type { Entries } from '../src/data/types'

const ENTRIES: Entries = {
  home: { lat: 47.37, lon: 8.54 },
  spotNames: [
    { id: '47.3700,8.5400', lat: 47.37, lon: 8.54, name: 'Flat', kind: 'home' },
    { id: '47.3900,8.5100', lat: 47.39, lon: 8.51, name: 'Office', kind: 'work' },
  ],
  areaNames: [{ id: '46.2,6.2', lat: 46.2, lon: 6.15, name: 'Home town' }],
  dayNotes: [{ day: '2026-12-10', note: 'Ice skating.\nHot chocolate after.', mark: 'holiday' }, { day: '2026-12-11', mark: 'sick' }],
  tripNames: [{ day: '2026-11-13', name: 'Vienna, the conference' }],
  hidden: [{ id: '2025-05-03', from: '2025-05-03', to: '2025-05-05' }, { id: '46.2,6.2', kind: 'area', lat: 46.2, lon: 6.15 }],
}

const backupOf = (fields: object) => JSON.stringify({ backup: 'Traces', version: 1, savedAt: '2026-12-18T12:00:00Z', ...fields })

describe('the name of a place when its kind is picked', () => {
  it('stays when the person gave it one', () => {
    expect(nameWithKind('Canal flat', undefined, 'home')).toBe('Canal flat')
    expect(nameWithKind('Canal flat', 'home', 'work')).toBe('Canal flat')
    expect(nameWithKind('Canal flat', 'home', undefined)).toBe('Canal flat')
  })

  it('is the kind when there is none, also after another pick, and goes again with None', () => {
    expect(nameWithKind('', undefined, 'work')).toBe('Work')
    expect(nameWithKind('', 'work', 'sport')).toBe('Sport')
    expect(nameWithKind('', 'sport', undefined)).toBe('')
  })

  it('follows the kind when it only says the old one, but a typed name is never taken away', () => {
    expect(nameWithKind('work', 'work', 'sport')).toBe('Sport')
    expect(nameWithKind('Work', 'work', undefined)).toBe('Work')
    expect(nameWithKind('Work', undefined, 'home')).toBe('Work')
  })
})

describe('a backup', () => {
  it('gives back exactly what was saved', () => {
    const { backup, problems } = parseBackup(toBackupText(ENTRIES, '2026-12-18T12:00:00.000Z'))
    expect(problems).toEqual([])
    expect(backup).toEqual({ ...ENTRIES, savedAt: '2026-12-18T12:00:00.000Z' })
  })

  it('still reads a backup from when the app was called My Dashboard', () => {
    const { backup, problems } = parseBackup(JSON.stringify({ backup: 'My Dashboard', version: 1, savedAt: '2026-12-18T12:00:00Z', days: [{ day: '2026-12-10', mark: 'leave' }] }))
    expect(problems).toEqual([])
    expect(backup?.dayNotes).toEqual([{ day: '2026-12-10', mark: 'leave' }])
    // Older backups know nothing about hidden days.
    expect(backup?.hidden).toEqual([])
  })

  it('counts and names what it holds', () => {
    expect(countEntries(ENTRIES)).toBe(10)
    expect(describeEntries(ENTRIES)).toBe('2 place names, 1 area name, your home city, 1 note, 2 marked days, 1 trip name, 3 hidden days and 1 hidden place')
  })

  it('refuses a damaged file, a file from elsewhere and a newer version, and says why', () => {
    const refused = ['{"backup": "My Dash', '{"name": "something else"}', backupOf({ version: 2 })].map(parseBackup)
    expect(refused.map(r => r.backup)).toEqual([undefined, undefined, undefined])
    expect(refused.map(r => r.problems[0])).toEqual([expect.stringMatching(/damaged/), expect.stringMatching(/not a backup/), expect.stringMatching(/newer version/)])
  })

  it('skips the entries it cannot read, and counts them', () => {
    const { backup, problems } = parseBackup(backupOf({
      places: [{ id: 'a', lat: 47.37, lon: 8.54, name: 'Flat', kind: 'castle' }, { id: 'b', lat: 95, lon: 8, name: 'Nowhere' }],
      days: [{ day: '18/12/2026', note: 'Wrong date' }, { day: '2026-12-10', mark: 'holiday' }, { day: '2026-12-11' }],
      trips: [{ day: '2026-11-13', name: '' }],
      hidden: [{ id: 'a', from: '2025-05-05', to: '2025-05-03' }, { id: 'b', lat: 46.2, lon: 6.15 }, { id: 'c', from: '2025-05-03', to: '2025-05-03' }],
    }))
    // An unknown kind costs only the kind. The place keeps its name.
    expect(backup?.spotNames).toEqual([{ id: 'a', lat: 47.37, lon: 8.54, name: 'Flat' }])
    expect(backup?.dayNotes).toEqual([{ day: '2026-12-10', mark: 'holiday' }])
    expect(backup?.tripNames).toEqual([])
    expect(backup?.hidden).toEqual([{ id: 'c', from: '2025-05-03', to: '2025-05-03' }])
    expect(problems).toEqual(['6 entries could not be read and were skipped.'])
  })
})

describe('whether a backup replaces the entries in the app', () => {
  it('fills an app that has none', () => {
    expect(shouldRestore('2026-12-16T21:00:00Z', undefined, 0)).toBe(true)
  })

  it('never replaces entries from before backups existed, which carry no time', () => {
    expect(shouldRestore('2026-12-16T21:00:00Z', undefined, 3)).toBe(false)
  })

  it('replaces entries that are older, compared as moments and not as text', () => {
    // 21:30 in Zurich is 20:30 in UTC, half an hour before the backup, although its text sorts after it.
    expect(shouldRestore('2026-12-16T21:00:00Z', '2026-12-16T21:30:00+01:00', 3)).toBe(true)
    expect(shouldRestore('2026-12-16T21:00:00Z', '2026-12-17T08:00:00Z', 3)).toBe(false)
  })

  it('keeps a change made after the backup, even when that change removed everything', () => {
    expect(shouldRestore('2026-12-16T21:00:00Z', '2026-12-17T09:00:00Z', 0)).toBe(false)
  })
})
