import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { backupSaved, chooseHome, db, deleteEverything, loadFiles, markDay, nameSpot, nameTrip, readEntries, readHome, writeNote } from '../src/data/db'
import { countEntries } from '../src/data/entries'
import { readSetting, setSetting } from '../src/data/settings'

const file = (name: string, text: string) => new File([text], name)

beforeEach(deleteEverything)

it('loads a whole folder, and loading it again changes nothing', async () => {
  const folder = [
    file('health-2026-12-15.txt', 'saved 2026-12-15T22:00:00Z\nsteps\n2026-12-08\n2026-12-15\n8400\n7000'),
    file('health-2026-12-16.txt', 'saved 2026-12-16T22:00:00Z\nsteps\n2026-12-08\n2026-12-16\n1900\n5321'),
    file('location.txt', '2026-12-16T08:00:00Z | 38.72 | -9.14 | Lisbon\n2026-12-16T13:00:00Z | 38.74 | -9.15 | Lisbon'),
    file('screentime-2026-12-15.txt', 'Safari (1h 35m)\nMail (12m)'),
    file('shopping.pdf', 'x'),
    file('.health-2026-12-14.txt.icloud', ''),
  ]
  const first = await loadFiles(folder)
  expect(first).toMatchObject({ filesRead: 4, daysFound: 3, placesAdded: 2, screenDays: 1, ignored: 1, notDownloaded: 1, problems: [] })
  expect((await db.days.get('2026-12-08'))?.steps).toBe(8400)
  expect((await db.meta.get('savedAt'))?.value).toBe('2026-12-16T22:00:00Z')

  const again = await loadFiles(folder)
  expect(again.placesAdded).toBe(0)
  expect([await db.days.count(), await db.points.count(), await db.screen.count()]).toEqual([3, 2, 2])
})

it('replaces a Screen Time day when its file is saved again', async () => {
  await loadFiles([file('screentime-2026-12-15.txt', 'Safari (1h)\nMail (12m)')])
  await loadFiles([file('screentime-2026-12-15.txt', 'Safari (2h)')])
  expect(await db.screen.toArray()).toEqual([{ date: '2026-12-15', app: 'Safari', seconds: 7200 }])
})

it('keeps good files when one cannot be opened', async () => {
  const broken = { name: 'location.txt', size: 10, text: () => Promise.reject(new Error('not available')) }
  const result = await loadFiles([broken, file('health-2026-12-16.txt', 'steps\n2026-12-16\n5321')])
  expect(result.filesRead).toBe(1)
  expect(result.problems[0].text).toContain('syncing')
  expect(await db.days.count()).toBe(1)
})

it('remembers the home city, and forgets it together with the data', async () => {
  expect(await readHome()).toBeUndefined()
  await chooseHome({ lat: 46.2044, lon: -6.1432 })
  await setSetting('solid', true)
  expect(await readHome()).toEqual({ lat: 46.2044, lon: -6.1432 })
  await deleteEverything()
  expect(await readHome()).toBeUndefined()
  // A choice about the app itself says nothing about the person, so it stays.
  expect(await readSetting('solid')).toBe(true)
  await setSetting('solid', false)
})

describe('names and notes', () => {
  const backup = (name: string, savedAt: string, note: string) => file(name, JSON.stringify({
    backup: 'Traces', version: 1, savedAt, home: { lat: 38.72, lon: -9.14 },
    places: [{ id: 'flat', lat: 38.72, lon: -9.14, name: 'Flat', kind: 'home' }], areas: [], days: [{ day: '2026-12-16', note }], trips: [],
  }))

  it('come back from a backup, but never over a newer change', async () => {
    const first = await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])
    expect(first.backup).toEqual({ used: true, savedAt: '2026-12-16T21:00:00Z', entries: '1 place name, your home city and 1 note' })
    expect((await readEntries()).spotNames).toEqual([{ id: 'flat', lat: 38.72, lon: -9.14, name: 'Flat', kind: 'home' }])
    expect(await readHome()).toEqual({ lat: 38.72, lon: -9.14 })

    await writeNote('2026-12-16', 'Moved in. Boxes everywhere.')
    expect((await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])).backup?.used).toBe(false)
    expect((await db.dayNotes.get('2026-12-16'))?.note).toBe('Moved in. Boxes everywhere.')
  })

  it('say nothing about a backup that is already in place', async () => {
    expect((await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])).backup?.used).toBe(true)
    expect((await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])).backup).toBeUndefined()
    await writeNote('2026-12-17', 'Unpacked.')
    // Saved after that change, as the Save a backup button does.
    const savedAt = new Date(Date.now() + 1000).toISOString()
    await backupSaved(savedAt)
    expect((await loadFiles([backup('backup.json', savedAt, 'Moved in.')])).backup).toBeUndefined()
    expect((await db.dayNotes.get('2026-12-17'))?.note).toBe('Unpacked.')
  })

  it('come from the newest backup when both copies were kept', async () => {
    await loadFiles([backup('backup 2.json', '2026-12-17T08:00:00Z', 'Newer'), backup('backup.json', '2026-12-16T21:00:00Z', 'Older')])
    expect((await db.dayNotes.get('2026-12-16'))?.note).toBe('Newer')
  })

  it('are deleted with the loaded data, and the next load brings them back', async () => {
    await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])
    await deleteEverything()
    expect(countEntries(await readEntries())).toBe(0)
    expect(await db.meta.get('entriesChangedAt')).toBeUndefined()
    expect((await loadFiles([backup('backup.json', '2026-12-16T21:00:00Z', 'Moved in.')])).backup?.used).toBe(true)
  })

  it('remove a day once it has neither a note nor a mark', async () => {
    await writeNote('2026-12-10', 'Ice skating.')
    await markDay('2026-12-10', 'holiday')
    await writeNote('2026-12-10', '   ')
    expect(await db.dayNotes.get('2026-12-10')).toEqual({ day: '2026-12-10', mark: 'holiday' })
    await markDay('2026-12-10', undefined)
    expect(await db.dayNotes.get('2026-12-10')).toBeUndefined()
    expect((await db.meta.get('entriesChangedAt'))?.value).toBeTruthy()
  })

  it('keep one name for each trip, and the kind of a place', async () => {
    await nameTrip({ from: '2026-11-13', to: '2026-11-16' }, 'Vienna')
    await nameTrip({ from: '2026-11-12', to: '2026-11-16' }, 'Vienna, the conference')
    expect(await db.tripNames.toArray()).toEqual([{ day: '2026-11-12', name: 'Vienna, the conference' }])
    await nameSpot({ id: 'office', lat: 38.72, lon: -9.14 }, 'Office', 'work')
    expect(await db.spotNames.toArray()).toEqual([{ id: 'office', lat: 38.72, lon: -9.14, name: 'Office', kind: 'work' }])
  })
})
