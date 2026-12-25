/** Forms with something typed that isn't saved yet, and how each of them saves it. A load that is still running is one, too. */
const drafts = new Set<() => Promise<void>>()

/** Registers a form, as long as it is on the screen. */
export function keepDraft(keep: () => Promise<void>) {
  drafts.add(keep)
  return () => { drafts.delete(keep) }
}

/** Saves everything that was typed, for a moment when the page is about to be loaded again. Then it is too late for the form itself. */
export const keepDrafts = () => Promise.allSettled([...drafts].map(keep => keep()))
