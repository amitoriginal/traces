import { useContext, useState } from 'react'
import { backupSaved } from '../data/db'
import { countEntries, describeEntries, toBackupText } from '../data/entries'
import type { Model } from '../model'
import { shareFile } from './shareFile'
import { StoredHere } from './stored'

type BackupState = 'idle' | 'saving' | 'downloaded' | 'failed'

const BACKUP_FILE = 'backup.json'
const STEPS = 'In the menu that opens, choose Save to Files, then the Traces folder.'

/**
 * Saving a backup of names and notes. They live only in this browser, and a backup in the Traces folder keeps them safe.
 * The Data tab reminds of it, and the page Names and notes always offers it.
 */
export function useBackup(model: Model) {
  const { changedAt, backupAt } = useContext(StoredHere)
  const [state, setState] = useState<BackupState>('idle')
  // The names and notes of the made-up person are nobody's, and must never end up in a backup.
  const own = model.data.isSample ? undefined : model.data
  const count = own ? countEntries(own) : 0
  const what = own ? describeEntries(own) : ''
  const changedSince = Boolean(backupAt && changedAt && Date.parse(changedAt) > Date.parse(backupAt))
  // Safari opens the share menu only right after a tap, so the file is made from what is already loaded, without waiting.
  const save = async () => {
    if (!own) return
    setState('saving')
    try {
      // Never before the last change. After a wrong clock was set right, it would look older than what it holds.
      const savedAt = new Date(Math.max(Date.now(), Date.parse(changedAt ?? '') || 0)).toISOString()
      const handed = await shareFile(new File([toBackupText(own, savedAt)], BACKUP_FILE, { type: 'application/json' }))
      if (handed !== 'cancelled') await backupSaved(savedAt)
      setState(handed === 'downloaded' ? 'downloaded' : 'idle')
    } catch (error) {
      console.error('The backup could not be handed over', error)
      setState('failed')
    }
  }
  const note = state === 'downloaded' ? 'The backup is in Downloads. In the Files app, move it to the Traces folder.'
    : state === 'failed' ? 'The backup could not be made. Please try again.' : undefined
  /** Names and notes that no backup holds yet. */
  const behind = count > 0 && (!backupAt || changedSince)
  // Every backup holds everything, so the last one can go. Keep Both does no harm either: the newest one counts. But a backup
  // that this app has never seen, as on a new phone, holds names and notes that would be gone.
  const steps = `${STEPS} ${backupAt ? 'If your iPhone asks, choose Replace.' : 'If a backup is already there, cancel, and load the Traces folder first. Its names and notes then come back.'}`
  return { backupAt, state, count, what, changedSince, behind, note, steps, save }
}

export type BackupSaving = ReturnType<typeof useBackup>
