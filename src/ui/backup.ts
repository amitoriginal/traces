export const BACKUP_FILE = 'backup.json'

/**
 * Hands the backup to the iPhone's share menu, where Save to Files puts it in the Traces folder. A web page can't
 * write there by itself. Where the menu can't take files, the browser downloads the file instead.
 */
export async function shareBackup(text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], BACKUP_FILE, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      throw error
    }
  }
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: BACKUP_FILE })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
