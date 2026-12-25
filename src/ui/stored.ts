import { useLiveQuery } from 'dexie-react-hooks'
import { createContext } from 'react'
import { db, readStored, type Stored } from '../data/db'
import { makeStore, useStore } from './store'

/**
 * What is stored next to the data itself. It is read once for the whole app and kept up to date. If each page read it on
 * its own, the page would appear without it first and then jump. And as a part of the data, every change of it would work
 * out the whole model again.
 */
export const useStored = () => useLiveQuery(() => readStored().catch(error => {
  // The app waits for this before it shows anything. Then it says that the storage didn't open.
  console.error('What is stored could not be read', error)
  return { ...NOTHING, failed: true as const }
}), [])

const NOTHING: Stored = { files: [], filesGone: false, skipped: [] }

export const StoredHere = createContext<Stored>(NOTHING)

const held = makeStore(false)
// A moment later, outside of what the database is doing right now.
db.on('blocked', () => { setTimeout(held.set, 0, true) })

/**
 * Whether another window with an older version keeps the storage from being opened. An open window lets go by itself, but not
 * one that the browser has put to sleep. Once it is closed, the app goes on by itself.
 */
export const useHeldElsewhere = () => useStore(held)
