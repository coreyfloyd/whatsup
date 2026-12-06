import type { CoreEngineInterface } from 'claude-code'

// All session key builders register here, including families added in the future.
const families = new Set<string>()
export function sessionKey(family: string) {
  families.add(family)
  return (session: string) => `${family}:${session}`
}
const lastWriteKey = sessionKey('last-write')
export class StoreWriteError extends Error {}
const failures = new Map<string, string>()
export const storeFailure = (session: string) => failures.get(session)
function failed($: CoreEngineInterface, session: string, error: unknown) {
  const reason = (error instanceof Error ? error.message : String(error)).replace(/[\x00-\x1f\x7f]/g, ' ')
  // Retain the diagnostic outside the full/failing durable store. Repeated
  // render-time write failures must not trigger an invalidation loop.
  if (failures.get(session) !== reason) {
    failures.set(session, reason)
    $.ui.invalidate('ui.render')
  }
}

/** Record activity before data: a failed timestamp must never leave fresh data
 * eligible for deletion. Propagate failures so an unsaved receipt cannot send. */
export async function writeSession($: CoreEngineInterface, session: string, key: string, value: unknown) {
  try {
    await $.store.set(lastWriteKey(session), await $.clock.now())
    await $.store.set(key, value)
  } catch (error) {
    failed($, session, error)
    throw new StoreWriteError(error instanceof Error ? error.message : String(error))
  }
}

/** Only startup expires sessions; ending a session must preserve resume data. */
export async function cleanSessionStore($: CoreEngineInterface, current: string) {
  try {
    const now = await $.clock.now()
    const sessions = new Map<string, string[]>()
    for (const key of await $.store.keys()) {
      const colon = key.indexOf(':')
      if (colon < 0 || !families.has(key.slice(0, colon))) continue
      const session = key.slice(colon + 1)
      sessions.set(session, [...sessions.get(session) ?? [], key])
    }
    // Delete first, so stale data can free room even when the store is full.
    const legacy: string[] = []
    for (const [session, keys] of sessions) {
      const last = await $.store.get(lastWriteKey(session))
      if (typeof last !== 'number' || !Number.isFinite(last)) { legacy.push(session); continue }
      if (session === current || now - last <= 30 * 86400000) continue
      // Keep the timestamp until all data is removed; a partial cleanup retries.
      for (const key of keys) if (key !== lastWriteKey(session)) await $.store.delete(key)
      await $.store.delete(lastWriteKey(session))
      failures.delete(session)
    }
    for (const session of legacy) await $.store.set(lastWriteKey(session), now)
  } catch (error) { failed($, current, error) }
}
