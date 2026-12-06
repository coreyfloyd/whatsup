import { describe, expect, test, mock } from 'claude-code/testing'
import type { On } from 'claude-code'
import { writeSession, sessionKey, cleanSessionStore, storeFailure } from '../hooks/session-store'
import { paneTree } from './pane-tree'

const DAY = 86400000
const families = ['session-facts', 'template-config', 'workers', 'context-report', 'github-enrichment', 'decision-answers', 'decision-numbers', 'decision-input-unavailable']
function host(on: On, seed: Record<string, unknown> = {}) {
  const clock = mock.clock(on, { now: 100 * DAY }), store = new Map(Object.entries(seed))
  let failure = ''
  const commands: string[] = []
  on('store.get', (_$, e) => ({ value: store.get(e.key) }))
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('store.delete', (_$, e) => { store.delete(e.key); return { value: undefined } })
  on('store.set', (_$, e) => {
    if (failure) throw Error(failure)
    store.set(e.key, e.value); return { value: undefined }
  })
  on('session.id', () => ({ value: 'current' }))
  on('session.cwd', () => ({ value: '/project' }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('env.get', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: false }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('tool.register', () => ({ value: { tool: 'mcp__whatsup__report' } }))
  on('command.register', (_$, e) => { commands.push(e.name); return { value: { command: e.name } } })
  on('agent.list', () => ({ value: [] }))
  return { store, clock, commands, fail: (reason: string) => { failure = reason } }
}
const start = ($: any) => $.session.start({ cwd: '/project', surface: 'terminal', isInteractive: true })
const nodes = (n: any): any[] => !n || typeof n !== 'object' ? [] : [n, ...(n.children ?? []).flatMap(nodes)]
const text = (n: any): string => typeof n === 'string' ? n : (n?.children ?? []).map(text).join('')

describe('session store retention', () => {
  test('startup deletes every stale family, preserves recent, boundary, current and unrelated keys', async ($, on) => {
    const seed: Record<string, unknown> = { 'last-write:old': 69 * DAY, 'last-write:recent': 99 * DAY, 'last-write:boundary': 70 * DAY, 'last-write:current': 0, preferences: 'keep' }
    for (const session of ['old', 'recent', 'boundary', 'current']) for (const family of families) seed[`${family}:${session}`] = { keep: true }
    // Valid resume records, with no decisions requiring reconciliation.
    seed['context-report:current'] = { scope: 'Resume me' }
    seed['decision-numbers:current'] = { next: 1, numbers: {} }
    seed['workers:current'] = { observed: [], merged: [] }
    const h = host(on, seed)
    await start($)
    for (const family of families) {
      expect(h.store.has(`${family}:old`)).toBe(false)
      for (const session of ['recent', 'boundary']) expect(h.store.get(`${family}:${session}`)).toEqual({ keep: true })
      expect(h.store.has(`${family}:current`)).toBe(true)
    }
    expect(h.store.has('last-write:old')).toBe(false)
    expect(h.store.get('context-report:current')).toEqual({ scope: 'Resume me' })
    expect(h.store.get('preferences')).toBe('keep')
  })
  test('legacy sessions get a durable upgrade-day timestamp and expire only after thirty days', async ($, on) => {
    const h = host(on, { 'context-report:legacy': { scope: 'Legacy' }, 'decision-answers:legacy': { receipt: 'keep' } })
    await start($)
    expect(h.store.get('last-write:legacy')).toBe(100 * DAY)
    await h.clock.advance(30 * DAY)
    await start($)
    expect(h.store.has('decision-answers:legacy')).toBe(true)
    expect(h.store.get('last-write:legacy')).toBe(100 * DAY)
    await h.clock.advance(1)
    await start($)
    expect(h.store.has('context-report:legacy')).toBe(false)
    expect(h.store.has('decision-answers:legacy')).toBe(false)
  })
  test('every family write refreshes last-write time, including receipts and numbering', async ($, on) => {
    const h = host(on)
    for (const family of families) {
      await h.clock.advance(123)
      await writeSession({ store: { get: async (key: string) => h.store.get(key), set: async (key: string, value: unknown) => { h.store.set(key, value) } }, clock: { now: async () => 100 * DAY + (families.indexOf(family) + 1) * 123 }, ui: { invalidate: () => {} } } as any, 'other', `${family}:other`, { value: family })
      expect(h.store.get('last-write:other')).toBe(100 * DAY + (families.indexOf(family) + 1) * 123)
    }
  })
  test('startup keeps the pane command registered when the first save fails', async ($, on) => {
    const h = host(on)
    h.fail('disk full')
    await start($)
    expect(h.commands).toContain('whatsup')
  })
  test('new registered families expire without another cleanup list', async () => {
    const key = sessionKey('future-session-data')
    const store = new Map<string, unknown>([[key('future'), 'stale'], ['last-write:future', 0]])
    await cleanSessionStore({ store: { keys: async () => [...store.keys()], get: async (k: string) => store.get(k), delete: async (k: string) => { store.delete(k) } }, clock: { now: async () => 31 * DAY }, ui: { invalidate: () => {} } } as any, 'current')
    expect(store.has(key('future'))).toBe(false)
    expect(store.has('last-write:future')).toBe(false)
  })
  test('timestamp refusal blocks data and preserves one sanitized quota diagnostic', async () => {
    const writes: string[] = []
    const host: any = { clock: { now: async () => 100 * DAY }, store: { set: async (key: string) => { writes.push(key); throw Error('store exceeds 4 MiB\ntry again') } }, ui: { invalidate: () => {} } }
    let reason = ''
    try { await writeSession(host, 'quota', 'decision-answers:quota', {}) } catch (error) { reason = String(error) }
    expect(reason).toContain('store exceeds 4 MiB')
    expect(writes).toEqual(['last-write:quota'])
    expect(storeFailure('quota')).toBe('store exceeds 4 MiB try again')
  })
  for (const surface of ['terminal', 'desktop'] as const) test(`failed writes leave one dim diagnostic in the ${surface} pane`, async ($, on) => {
    const h = host(on)
    await start($)
    h.fail('store exceeds 4 MiB\ntry again')
    try { await $.tool.call({ tool: 'mcp__whatsup__report', scope: 'Cannot save' }) } catch {}
    const ui = await $.ui.mount({ plugin: 'whatsup', surface, component: 'Pane', requestId: 'session-status', props: { title: 'whatsup', bodyColumns: 100, isFocused: false, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, viewport: { columns: 120, rows: 46, isFullscreen: true } })
    const tree = await paneTree(ui)
    expect(text(tree).split("whatsup couldn't save:").length - 1).toBe(1)
    expect(text(tree)).toContain('no implementation for store.set')
    expect(nodes(tree).some(n => n.props?.dimColor && text(n).includes("whatsup couldn't save:"))).toBe(true)
    expect(h.store.has('context-report:current')).toBe(false)
    await ui.unmount()
  })
})
