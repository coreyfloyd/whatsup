import { cleanSessionStore, writeSession } from './session-store'
import { assignDecisionNumbers } from './decision-numbers'
import { REFRESH_TEXT, decisionLane, inputUnavailableKey, reconcileAnswers } from './decision-input'
import { update } from 'claude-code'
import type { Register } from 'claude-code'

import { registerEnrichment } from './enrichment'
import { readSessionEnvironment, registerSessionFacts } from './session-facts'
import { paneWorkers, registerWorkers } from './workers'
import { registerReportPane } from './report-pane'
import { REPORT_SCHEMA, REPORT_DESCRIPTION, REPORT_TOOL, reportArguments, reportError, reportKey } from './report'
import type { ContextReport } from './report'
import { configKey, initialExpanded, resolveConfig, sessionInstruction } from './templates'
import type { Template } from './templates'

const PANE = 'session-status'
const TITLE = 'Session Status'

export const register: Register = (on, options) => {
  registerWorkers(on)
  registerSessionFacts(on)
  registerReportPane(on)
  registerEnrichment(on, typeof options.githubIssueKinds === 'string' ? options.githubIssueKinds : undefined)

  on('session.start', async ($, e, next) => {
    // Make the pane available even when the first durable write fails.
    await $.command.register({ name: 'whatsup', description: 'Show this session’s scope, progress and workers' })
    // Registers the command only; the pane opens when the person asks for it.
    await $.command.register({ name: 'session-status', description: 'Show this session’s project, progress and in-progress tickets' })
    await $.tool.register({ name: 'report', description: REPORT_DESCRIPTION, inputSchema: REPORT_SCHEMA })
    await cleanSessionStore($, await $.session.id())
    await readSessionEnvironment($, await $.session.id(), e.cwd)
    const home = await $.env.get('HOME')
    const userPath = home ? `${home}/.config/whatsup/config.json` : null
    let directory = e.cwd.replace(/\/$/, '') || '/'
    while (directory !== '/' && !await $.fs.exists(`${directory}/.git`)) directory = directory.slice(0, directory.lastIndexOf('/')) || '/'
    if (directory === '/' && !await $.fs.exists('/.git')) directory = e.cwd.replace(/\/$/, '')
    const repoPath = `${directory}/.whatsup.json`
    const user = userPath && await $.fs.exists(userPath) ? JSON.parse(await $.fs.read(userPath)) : undefined
    const repository = await $.fs.exists(repoPath) ? JSON.parse(await $.fs.read(repoPath)) : undefined
    const config = resolveConfig(user, repository)
    sessionInstruction(config) // Validate the instruction budget at startup.
    const session = await $.session.id()
    await writeSession($, session, configKey(session), config)
    const report = await $.store.get(reportKey(session)) as ContextReport | null
    await decisionLane(session, async () => {
      await assignDecisionNumbers($, session, report)
      await reconcileAnswers($, session, report, true)
    })
    await update($, { plugin: 'whatsup', key: 'reportViews' } as const, all => ({ ...all, [session]: { shown: null, expanded: initialExpanded(config, report) } }))
    $.ui.invalidate('ui.render')
    // Core may cache prompt.context before this async startup handler finishes.
    $.ui.invalidate('prompt.context')
    return next(e)
  })

  on('prompt.context', async ($, e, next) => {
    const result = await next(e)
    const config = await $.store.get(configKey(await $.session.id())) as Template | undefined
    const instruction = config ? sessionInstruction(config) : ''
    return instruction ? { ...result, blocks: [...result.blocks, { name: 'whatsup', text: instruction }] } : result
  })

  on('tool.call', { tool: REPORT_TOOL }, async ($, e) => {
    const input = reportArguments(e)
    const error = reportError(input)
    if (error) return { deny: error }
    const session = await $.session.id()
    await decisionLane(session, async () => {
      await assignDecisionNumbers($, session, input as ContextReport)
      await writeSession($, session, reportKey(session), input as ContextReport)
      await reconcileAnswers($, session, input as ContextReport)
    })
    await paneWorkers($, await $.clock.now())
    const config = await $.store.get(configKey(session)) as Template | undefined
    await update($, { plugin: 'whatsup', key: 'reportViews' } as const, all => ({ ...all, [session]: { shown: null, expanded: initialExpanded(config ?? resolveConfig(), input as ContextReport) } }))
    $.ui.invalidate('ui.render')
    // A registered tool answers with plain text; the engine refuses an MCP-style content object.
    return { result: 'Context report replaced.' }
  })

  for (const command of ['whatsup', 'session-status']) on('command.run', { command }, async $ => {
    const session = await $.session.id()
    const config = await $.store.get(configKey(session)) as Template | undefined
    const report = await $.store.get(reportKey(session)) as ContextReport | null
    await update($, { plugin: 'whatsup', key: 'reportViews' } as const, all => ({ ...all, [session]: { shown: null, expanded: initialExpanded(config ?? resolveConfig(), report) } }))
    await $.ui.open({ id: PANE, title: TITLE })
    if (await $.store.get(inputUnavailableKey(session))) return { text: 'whatsup opened for this session.' }
    // The engine refuses prompt.submit inside command.run, whose turn it would wait on.
    // Submit once the command returns; a plugin's prompt runs when the session is idle.
    $.clock.after(0, () => { void $.prompt.submit({ text: REFRESH_TEXT }).catch(() => {}) })
    return { text: 'whatsup opened; asked the agent for a fresh report.' }
  })
}
