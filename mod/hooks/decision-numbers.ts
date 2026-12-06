import { sessionKey, writeSession } from './session-store'
import type { CoreEngineInterface } from 'claude-code'
import type { ContextReport } from './report'

export type DecisionNumbers = { next: number; numbers: Record<string, number> }
export const decisionNumbersKey = sessionKey('decision-numbers')

/** Call in the decision lane. Retain retired identities so numbers are never reused. */
export async function assignDecisionNumbers($: CoreEngineInterface, session: string, report: ContextReport | null): Promise<void> {
  const previous = await $.store.get(decisionNumbersKey(session)) as DecisionNumbers | undefined
  const state: DecisionNumbers = { next: previous?.next ?? 1, numbers: { ...previous?.numbers } }
  for (const decision of report?.decisions ?? []) {
    if (!Object.hasOwn(state.numbers, decision.identity)) {
      // Computed properties preserve identities such as "__proto__" as own keys.
      state.numbers = { ...state.numbers, [decision.identity]: state.next++ }
    }
  }
  if (!previous || state.next !== previous.next) await writeSession($, session, decisionNumbersKey(session), state)
}
