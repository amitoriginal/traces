import { useLiveQuery } from 'dexie-react-hooks'
import { createContext } from 'react'
import { readStored, type Stored } from '../data/db'

/**
 * What is stored next to the data itself. It is read once for the whole app and kept up to date. If each page read it on
 * its own, the page would appear without it first and then jump. And as a part of the data, every change of it would work
 * out the whole model again.
 */
export const useStored = () => useLiveQuery(() => readStored().catch(error => {
  // The app waits for this before it shows anything. Where the storage is blocked, nothing is stored.
  console.error('What is stored could not be read', error)
  return NOTHING
}), [])

const NOTHING: Stored = { files: [], filesGone: false, skipped: [] }

export const StoredHere = createContext<Stored>(NOTHING)
