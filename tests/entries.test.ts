import { describe, expect, it } from 'vitest'
import { countEntries, describeEntries, kindBeside, kindIn, nameWithKind, noEntries, parseBackup, toBackupText } from '../src/data/entries'
import type { Entries } from '../src/data/types'

const ENTRIES: Entries = {
  home: { lat: 47.37, lon: 8.54 },
  spotNames: [
    { id: '47.3700,8.5400', lat: 47.37, lon: 8.54, name: 'Flat', kind: 'home' },
    { id: '47.3900,8.5100', lat: 47.39, lon: 8.51, name: 'Office', kind: 'work' },
  ],
  areaNames: [{ id: '46.2,6.2', lat: 46.2, lon: 6.15, name: 'Home town' }],
  dayNotes: [{ day: '2026-12-10', note: 'Ice skating.\nHot chocolate after.', mood: 'great' }, { day: '2026-12-12', mood: 'low' }],
  tripDays: [{ day: '2026-11-12', part: 'none' }, { day: '2026-11-13', name: 'Vienna, the conference', part: 'first' }, { day: '2026-11-14', part: 'later' }],
  addedPlaces: [{ id: '2026-12-11T19:30:00.000Z', day: '2026-12-10', lat: 47.36, lon: 8.55, from: '13:00', to: '14:30' }, { id: '2026-12-11T19:31:00.000Z', day: '2026-12-10', lat: 47.37, lon: 8.54, from: '18:05' }],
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

  it('is said by a name that is the word itself, and by no other name', () => {
    expect(['Home', 'work', 'FRIENDS', 'Home office', 'Homes', ''].map(kindIn)).toEqual(['home', 'work', 'friends', undefined, undefined, undefined])
    expect(kindBeside({ name: 'home', kind: 'home' })).toBeUndefined()
    expect(kindBeside({ name: 'Home', kind: 'family' })).toBe('Family')
  })
})

describe('a backup', () => {
  it('gives back exactly what was saved', () => {
    const { backup, problems } = parseBackup(toBackupText(ENTRIES, '2026-12-18T12:00:00.000Z'))
    expect(problems).toEqual([])
    expect(backup).toEqual({ ...ENTRIES, savedAt: '2026-12-18T12:00:00.000Z', version: 4 })
  })

  it('still reads a backup from when the app was called My Dashboard', () => {
    const { backup, problems } = parseBackup(JSON.stringify({ backup: 'My Dashboard', version: 1, savedAt: '2026-12-18T12:00:00Z', days: [{ day: '2026-12-10', note: 'Ice skating' }] }))
    expect(problems).toEqual([])
    expect(backup?.dayNotes).toEqual([{ day: '2026-12-10', note: 'Ice skating' }])
  })

  it('still reads the marks that a day could have, as a word in its note', () => {
    const days = [{ day: '2026-12-10', mark: 'leave' }, { day: '2026-12-11', note: 'Soup from Lena', mark: 'sick', mood: 'low' }, { day: '2026-12-12', note: 'Holiday with Lena', mark: 'holiday' }, { day: '2026-12-13', note: 'Rain', mark: 'busy' }, { day: '2026-12-14', note: 'Had to leave early', mark: 'leave' }]
    const { backup, problems } = parseBackup(backupOf({ days }))
    expect(problems).toEqual([])
    expect(backup?.dayNotes).toEqual([{ day: '2026-12-10', note: 'Leave' }, { day: '2026-12-11', note: 'Sick. Soup from Lena', mood: 'low' }, { day: '2026-12-12', note: 'Holiday with Lena' }, { day: '2026-12-13', note: 'Rain' }, { day: '2026-12-14', note: 'Leave. Had to leave early' }])
  })

  it('counts and names what it holds', () => {
    expect(countEntries(ENTRIES)).toBe(13)
    expect(describeEntries(ENTRIES)).toBe('2 place names, 1 area name, 2 added places, your home city, 1 note, 2 moods, 1 trip name and 3 chosen trip days')
    expect(describeEntries({ ...noEntries(), dayNotes: [{ day: '2026-12-10', mood: 'good' }] })).toBe('1 mood')
    expect(describeEntries({ ...ENTRIES, areaNames: [], dayNotes: [{ day: '2026-12-10', note: 'Rain' }], tripDays: [], addedPlaces: [], home: undefined })).toBe('2 place names and 1 note')
  })

  it('refuses a damaged file, a file from elsewhere and a newer version, and says why', () => {
    const refused = ['{"backup": "My Dash', '{"name": "something else"}', backupOf({ version: 5 })].map(parseBackup)
    expect(refused.map(r => r.backup)).toEqual([undefined, undefined, undefined])
    expect(refused.map(r => r.problems[0])).toEqual([expect.stringMatching(/damaged/), expect.stringMatching(/not a backup/), expect.stringMatching(/newer version/)])
  })

  it('skips the entries it cannot read, and counts them', () => {
    const { backup, problems } = parseBackup(backupOf({
      places: [{ id: 'a', lat: 47.37, lon: 8.54, name: 'Flat', kind: 'castle' }, { id: 'b', lat: 95, lon: 8, name: 'Nowhere' }],
      days: [{ day: '18/12/2026', note: 'Wrong date' }, { day: '2026-12-10', note: 'Ice skating', mood: 'splendid' }, { day: '2026-12-11' }],
      trips: [{ day: '2026-11-13', name: '' }, { day: '2026-11-14', part: 'second' }, { day: '2026-11-15', name: 'Graz', part: 'last' }],
    }))
    // An unknown kind costs only the kind, and the place keeps its name. It is the same with a mood, or with a day of a trip.
    expect(backup?.spotNames).toEqual([{ id: 'a', lat: 47.37, lon: 8.54, name: 'Flat' }])
    expect(backup?.dayNotes).toEqual([{ day: '2026-12-10', note: 'Ice skating' }])
    expect(backup?.tripDays).toEqual([{ day: '2026-11-15', name: 'Graz' }])
    expect(problems).toEqual(['5 entries could not be read and were skipped.'])
  })

  it('skips an added place without a day, a position or an arrival, and only the time of leaving when it makes no sense', () => {
    const place = { id: 'a', day: '2026-12-10', lat: 47.36, lon: 8.55, from: '13:00' }
    const wrong = [{ ...place, day: '2026-13-10' }, { ...place, lat: 120 }, { ...place, from: '25:00' }, { ...place, from: '9:00' }, { ...place, id: 7 }]
    const { backup, problems } = parseBackup(backupOf({ added: [place, { ...place, id: 'b', to: '12:30' }, { ...place, id: 'c', to: 'later' }, { ...place, id: 'd', to: '13:01' }, ...wrong] }))
    expect(backup?.addedPlaces).toEqual([place, { ...place, id: 'b' }, { ...place, id: 'c' }, { ...place, id: 'd', to: '13:01' }])
    expect(problems).toEqual(['5 entries could not be read and were skipped.'])
  })

  it('reads one from when days could be hidden from On this day, and leaves those alone', () => {
    const { backup, problems } = parseBackup(backupOf({ trips: [{ day: '2026-11-13', name: 'Vienna' }], hidden: [{ id: '2025-05-03', from: '2025-05-03', to: '2025-05-03' }, { id: 'b' }] }))
    expect(problems).toEqual([])
    expect(backup).toEqual({ ...noEntries(), savedAt: '2026-12-18T12:00:00Z', version: 1, tripDays: [{ day: '2026-11-13', name: 'Vienna' }] })
  })
})
