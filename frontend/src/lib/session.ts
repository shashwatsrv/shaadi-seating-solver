// Remembers which saved event this browser is working on, so a refresh can
// restore the guest list, floor plan and latest plan from the API. Only IDs
// are stored; the data itself lives in DynamoDB (see AGENTS.md). runId is
// absent until the first solve finishes (or if that run failed).

const KEY = 'shaadi-seating-solver:event'

export interface Session {
  eventId: string
  runId?: string
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (typeof data?.eventId === 'string') {
      return { eventId: data.eventId, runId: typeof data.runId === 'string' ? data.runId : undefined }
    }
    return null
  } catch {
    return null
  }
}

export function saveSession(eventId: string, runId?: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(runId ? { eventId, runId } : { eventId }))
  } catch {
    // Storage full or blocked: the app still works, it just won't survive a refresh.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Ignore.
  }
}
