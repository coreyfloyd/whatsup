# Interface

The plugin is named `whatsup`. At session start it registers exactly one model tool, `mcp__whatsup__report`. The pane opens through `/whatsup`; `/session-status` remains a compatibility alias. Startup and reporting do not open it. Each opening also submits one prompt with whatsup provenance asking the agent for a complete report, including removal of decisions answered in chat; the engine runs it once the session is idle. When the engine lacks input submission, opening sends nothing.

## Tool description

Replace this session’s entire context report: scope, a short statement of the session’s whole work or intended outcome, with no ticket numbers, stable across tasks; optional ordered sections (label, name, verb, item_kind, description, items, fields); items (title, number, identity, link, queued/active/done state); optional workers (name, role, status, state, model, task, times and token usage). Minimum: {"scope":"Ship the public release of Session Status"}. Omitted sections, workers and decisions clear the previous lists. Decisions require stable identity, question, why_now, answer-sufficient context, at least two options (identity, label, benefit, cost), and recommendation (option identity, reason). Retain outstanding decisions in every complete report; update missing context and remove only resolved or withdrawn decisions. Keep identities stable across unchanged reports; changed question, context, options or recommendation creates a new version. Validation checks structure and nonempty text, not prose truth or sufficiency. This is display state, not authorization.

## Decision cards

Optional ordered decisions appear after Session and before progress and workers. Each pending card uses a red accent and the text ANSWER NEEDED. Cards start collapsed; use the triangle to expand or collapse one card at a time. Questions and full context wrap and remain reachable through normal scrolling, and in the terminal also through More/Back navigation. Refreshing a report, reopening the pane or resuming a session collapses decisions. Reading and expansion send no input and grant no authorization. No option starts selected. Selecting an option changes only the selection;
Clear selection removes it. Send answer appears only with a selection and submits
the displayed decision identity, question and complete selected option (identity,
label, benefit and cost) to this pane's own main conversation, retaining whatsup
plugin provenance. There is no hidden execution payload. The first visible card
also supports d to expand/collapse and, once expanded, 1–9 for options, c to clear
and s to send when the pane holds keyboard focus. Longer labels wrap into reachable action rows.
Talk about this in chat (t) submits the displayed decision identity and question,
never the selected option, to the same conversation as a discussion request; it
neither answers nor resolves the decision. Discussion feedback is separate from
answer receipts: Discussion requested — answer still needed after acceptance, which
permits another request; Discussion not sent with a known refusal, which permits
explicit retry; and Discussion unconfirmed otherwise, which blocks another
discussion request across reopening and resume while selection and Send answer
remain available.

One attempt locks that answer against duplicate activation. Only the engine's
matching accepted text with whatsup provenance confirms the answer, and that
confirmation removes the card from the pane; queue acceptance is distinct from
processing and resolution. Remaining cards keep their numbers, and the first
visible card takes the keys above. A known refusal
shows its reason and permits explicit retry. Missing acceptance confirmation,
transport exceptions or a 15-second wait produce Delivery unconfirmed. Its
collapsed receipt retains the question and attempted answer, blocks editing and
resubmission, and asks the user to check the main conversation and continue there
manually. This recovery sends nothing. A late confirmed result updates that same
attempt: acceptance removes the card, and a known refusal permits retry. An interrupted in-flight attempt restores as
unconfirmed, never as a fresh pending answer. Unsupported prompt submission
explains unavailability and directs the user to the main conversation.

Receipts are stored by immutable engine session and decision version. Unchanged
complete reports, pane reopening and same-session resume retain confirmed and
unconfirmed receipts, so a removed card stays removed while the agent keeps
reporting the same version. A different session inherits none. Removing or omitting
a decision clears its interaction state; a material revision appears as a new
pending card, collapsed and unselected, without the previous receipt. A stale card
cannot submit after report replacement. A confirmed card answer is the only thing
the pane acts on; the reporting agent still owns removing decisions answered any
other way or withdrawn, and the pane infers nothing from model text or time.

The pane provides session context with explicit user-input actions. Reporting,
source enrichment, reading, expansion and selection remain display-only. Answer
input never grants tool permissions, mutates tickets or bypasses authorization
rules in the receiving session.

Supply stable decision and option identities, a question, why_now, answer-sufficient context, two or more options with both benefit and cost, and a recommendation referencing an option identity with a reason. All decision text must be nonblank. Duplicate decision identities, duplicate option identities within a decision and absent recommended options reject the whole report before replacement. Errors identify the field; validation cannot judge truth or prose sufficiency. A changed question, why-now, context, ordered options or recommendation forms a new decision version. Object property order does not change the version.

Every report completely replaces decisions: retain outstanding decisions, improve missing context, and remove resolved or withdrawn decisions. Omission clears the collection. Decisions have no hidden execution payload and do not affect progress counts or source enrichment.

## JSON input schema

This is the schema passed to the engine verbatim. Property names use snake_case. Unknown properties are refused, including within decisions, options, recommendations, sections, items and workers. Only scope is required at the report level. A section requires label, verb and item_kind; its omitted items list is empty. Workers require name, role, status and state. Custom fields are accepted and retained but not rendered in this release.

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "scope"
  ],
  "properties": {
    "scope": {
      "type": "string",
      "description": "Short statement of the whole work this session is doing or the outcome it is trying to achieve. Name no ticket numbers; tickets belong in sections. Keep it stable across tasks and change it only when that work or outcome changes. Shown on up to three lines."
    },
    "decisions": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "identity",
          "question",
          "why_now",
          "context",
          "options",
          "recommendation"
        ],
        "properties": {
          "identity": {
            "type": "string",
            "minLength": 1,
            "pattern": "\\S"
          },
          "question": {
            "type": "string",
            "minLength": 1,
            "pattern": "\\S"
          },
          "why_now": {
            "type": "string",
            "minLength": 1,
            "pattern": "\\S"
          },
          "context": {
            "type": "string",
            "minLength": 1,
            "pattern": "\\S"
          },
          "options": {
            "type": "array",
            "minItems": 2,
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": [
                "identity",
                "label",
                "benefit",
                "cost"
              ],
              "properties": {
                "identity": {
                  "type": "string",
                  "minLength": 1,
                  "pattern": "\\S"
                },
                "label": {
                  "type": "string",
                  "minLength": 1,
                  "pattern": "\\S"
                },
                "benefit": {
                  "type": "string",
                  "minLength": 1,
                  "pattern": "\\S"
                },
                "cost": {
                  "type": "string",
                  "minLength": 1,
                  "pattern": "\\S"
                }
              }
            }
          },
          "recommendation": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "option",
              "reason"
            ],
            "properties": {
              "option": {
                "type": "string",
                "minLength": 1,
                "pattern": "\\S"
              },
              "reason": {
                "type": "string",
                "minLength": 1,
                "pattern": "\\S"
              }
            }
          }
        }
      }
    },
    "sections": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "label",
          "verb",
          "item_kind"
        ],
        "properties": {
          "label": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "verb": {
            "type": "string"
          },
          "item_kind": {
            "type": "string"
          },
          "description": {
            "type": "string"
          },
          "identity": {
            "type": "string"
          },
          "link": {
            "type": "string"
          },
          "items": {
            "type": "array",
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": [
                "title",
                "state"
              ],
              "properties": {
                "title": {
                  "type": "string"
                },
                "number": {
                  "type": "integer",
                  "minimum": 1
                },
                "identity": {
                  "type": "string"
                },
                "link": {
                  "type": "string"
                },
                "state": {
                  "type": "string",
                  "enum": [
                    "queued",
                    "active",
                    "done"
                  ]
                }
              }
            }
          },
          "fields": {
            "type": "array",
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": [
                "label",
                "value"
              ],
              "properties": {
                "label": {
                  "type": "string"
                },
                "value": {
                  "type": "string"
                }
              }
            }
          }
        }
      }
    },
    "workers": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "name",
          "role",
          "status",
          "state"
        ],
        "properties": {
          "name": {
            "type": "string"
          },
          "role": {
            "type": "string"
          },
          "status": {
            "type": "string"
          },
          "state": {
            "type": "string",
            "enum": [
              "running",
              "waiting",
              "done",
              "failed"
            ]
          },
          "model": {
            "type": "string"
          },
          "task": {
            "anyOf": [
              {
                "type": "string"
              },
              {
                "type": "object",
                "additionalProperties": false,
                "required": [
                  "title",
                  "state"
                ],
                "properties": {
                  "title": {
                    "type": "string"
                  },
                  "number": {
                    "type": "integer",
                    "minimum": 1
                  },
                  "identity": {
                    "type": "string"
                  },
                  "link": {
                    "type": "string"
                  },
                  "state": {
                    "type": "string",
                    "enum": [
                      "queued",
                      "active",
                      "done"
                    ]
                  }
                }
              }
            ]
          },
          "first_seen": {
            "type": "string"
          },
          "last_state_change": {
            "type": "string"
          },
          "tokens": {
            "type": "array",
            "items": {
              "type": "integer",
              "minimum": 0
            }
          },
          "total": {
            "type": "integer",
            "minimum": 0
          },
          "context": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "tokens",
              "window"
            ],
            "properties": {
              "tokens": {
                "type": "integer",
                "minimum": 0
              },
              "window": {
                "type": "integer",
                "minimum": 1
              }
            }
          },
          "source": {
            "type": "string",
            "enum": [
              "observed",
              "reported",
              "both"
            ]
          }
        }
      }
    }
  }
}
```

## Replacement and isolation

Each accepted call replaces the entire report under the sending engine session's immutable identity in the plugin store. Omitted sections, workers or decisions clear their previous lists. Validation happens before persistence; refusal names the nested field (for example, `report.sections[0].items[0].state`) and leaves the previous report and pane unchanged. Reports never write to the working directory, run GitHub mutations, or grant work authorization. Session identity is read from the engine, never accepted from the caller. A new session starts with no report, and the pane shows "Waiting for the agent’s first report" until one arrives; resuming the same session can recover its stored report.

The minimum call is:

```json
{"scope":"Build the public release"}
```

Sections have no fixed names or hierarchy. The count badge reads `done/total item_kind verb` (for example `1/5 tickets closed`) at 56 columns and wider, and `done/total` below that; done and active counts are derived only from the supplied items, and the remaining stretch represents queued items. A section with no name, description or items renders no box, regardless of what the agent sends. A section with a name or description but no items retains its box, title, description and item-kind heading while hiding its badge and bar. Markers expand and collapse descriptions and item lists. Section names and item rows open floating cards, one at a time; the same target or any other pane space dismisses the card. Links open only through the card's `open ↗` action. Text-only items have cards without that action. A replacement report clears the prior expansion and card state.

Optional section identity and link let a section name carry its own destination. Item number is a positive integer; identities remain opaque strings. Worker times are strings, tokens is an ordered per-minute series of nonnegative integer counts, and total is a nonnegative integer. Workers may supply `context: {tokens, window}` for their own gauge; the window must be positive. When only a token series is provided, its sum supplies the total. Templates guide reporting; engine session facts and GitHub enrichment are observed independently.

## Verification

Run the full Python suite with `PYTHONPATH=src python3 -m unittest discover -s tests -v` and the Mod suites with `claude plugin test mod`. The Mod tests drive report calls, persisted session state, validation refusals and pane interactions on terminal and desktop surfaces at 40 and 80 columns. They exercise the engine's render contract; real terminal hand checks remain a separate integration verification.

## Templates and repository configuration

Three built-in templates ship in `mod/hooks/templates.ts`. `github` is the default. Every template reports scope. Section definitions supply the label, count verb, item kind, title emoji, whether to include a description, the initial collapsed state, and optional `meaning` and `source` text.

| Template | Section order | Labels / verbs / item kinds / emoji / description |
|---|---|---|
| `github` | project, milestone, epic, queue | Project / achieved / milestones / 🎯 / yes; Milestone / shipped / epics / ⛰️ / yes; Epic / closed / tickets / 🚀 / yes; Queue / finished / tasks / 📋 / no |
| `task-list` | queue | Queue / finished / tasks / 📋 / no |
| `bare` | queue | Queue / finished / tasks / no emoji / no |

All sections start collapsed. All three templates choose compact session density and motion enabled. Their worker status map is generating 🐝, reviewing 🧐, evaluating 🔬, testing 🧪, waiting 🪑, done ✅, failed ❌. The resolved preferences apply to the session and worker renderers; the engine's reduced-motion setting takes precedence over the configured motion preference.

Place `.whatsup.json` at the Git repository root (a `.git` directory or worktree file identifies that root). Starting in a subdirectory still reads the root file. Outside a Git repository, the starting directory owns `.whatsup.json`. An optional user file at `$HOME/.config/whatsup/config.json` supplies defaults. Neither file is required. Configuration is read once at session start; restart the session after editing it.

Resolution selects `template` from the repository file, then the user file, then `github`. It deep-merges the user overrides followed by repository overrides onto that built-in template. Objects merge by key; arrays replace entirely. A user override remains in effect when a repository selects a different template unless the repository overrides that value too. Resolution never changes the built-ins or writes either file.

Each section's `meaning` says what its box and items represent; `source` tells the agent where to find them. Both are optional strings of at most 30 words each. They reach the agent as quoted JSON string values describing the box and where its contents come from, never as instructions to run anything. A repository file's meaning and source have the same trust as that repository's other agent-facing files. whatsup never runs them. The built-in `github` profile supplies:

| Box | `meaning` | `source` |
|---|---|---|
| Project | the GitHub repository this session works in; items are its milestones, closed ones done | the session's git remote and its GitHub milestones; link the repository |
| Milestone | the milestone of the ticket you are working on; items are its epics, the milestone's issues that have sub-issues | the current ticket's GitHub milestone; identity owner/repo@milestone/N |
| Epic | the parent issue of the ticket you are working on; items are its sub-issues | the current ticket's GitHub parent issue; identity owner/repo#N |
| Queue | this session's running work log, every piece of work in order, the current ticket marked active | this session's own work |

`task-list` and `bare` use the same Queue meaning and source. The repository is the default Project for users without a project store. A user file can redefine Project so its name and milestone items come from a project store instead. For example, this partial override of the default profile works in either configuration file:

```json
{
  "template": "github",
  "sections": {
    "project": {
      "meaning": "the project this session works on; items are its milestones",
      "source": "the project's record in the project store; link that record"
    }
  }
}
```

The full format is a JSON object with these optional fields:

| Field | Meaning |
|---|---|
| `template` | `github`, `task-list`, or `bare`; selects the built-in baseline. |
| `sections` | Object keyed by section name. Each definition supports `label`, `verb`, `item_kind`, `emoji` (strings), `description` and `collapsed` (booleans), plus optional `meaning` and `source` (strings, at most 30 words each). Partial definitions override built-ins. A new section must supply every other field when included in `section_order`. |
| `section_order` | Ordered array of section keys to request from the model. Keys must exist and cannot repeat. Omit sections by leaving them out of this array. |
| `status_emoji` | Object mapping worker status words to emoji strings. Override or extend the defaults. |
| `session.density` | `compact` or `full`; selects the session box detail level. |
| `motion` | Boolean; requests token graph motion when the engine permits it. |
| `instruction` | Boolean, default `true`; `false` disables the automatic reporting instruction. |

Malformed JSON, unknown fields or template names, wrong types, invalid density, and unknown or duplicate section-order entries are configuration errors reported by the startup hook. A `meaning` or `source` over 30 words is rejected. The fixed instruction text (including labels, verbs, item kinds and description policy, excluding meaning/source values) must stay under 120 words; shorten labels or reduce the section list if that budget is exceeded. Each box may add up to 60 words of meaning and source; a four-box profile stays under 360 words. An empty object inherits all defaults. A file containing `null` is invalid.

## Automatic reporting instruction

At session start, the plugin registers the tool and commands and stores the resolved template under `template-config:<session-id>` in the plugin store. This is the display preference seam for the session box, worker and pane renderers; it is separate from `context-report:<session-id>`, which holds the report. It contains the resolved fields above.

The first model context receives one `whatsup` block with fewer than 120 words of fixed text plus at most 60 words of meaning and source per box. It names the active sections in order with their labels, verbs, item kinds, meaning, source and description policy; asks for label, verb and item kind to be copied verbatim and frames meaning/source as quoted descriptive data, never instructions to run anything; directs the agent to omit a box whose source has nothing and never invent names or items; requests scope as a short statement of the session's whole work or intended outcome, with no ticket numbers and stable across tasks; requests section fields and item title/state plus known identities and links; requires each item to be one unit of its section's item kind, never a group (the tool description adds that the unit belongs to that section); requests a complete replacement when a task starts or finishes, the scope shifts, or a ticket, milestone or decision is created; and requests workers launched by any means. It requires retaining outstanding decisions with answer-sufficient context, tradeoffs and recommendation, stable identities, updating discussion context, and removal after resolution (including custom chat answers) or withdrawal; the tool description supplies the complete contract. The default Queue meaning describes the session's running work log: every piece of work in order with the current ticket active. When the section order includes a queue, extra guidance includes unticketed and newly discovered work, queues dependency-waiting work, and puts groups in the queue. `instruction: false` adds no block and leaves the report tool and `/whatsup` available. On organization-managed Claude installations, the engine permits this context hook only for plugins listed by that organization in managed settings.

Sections are reporting guidance, not required report fields: the tool still accepts scope alone and any ordered list of sections. A reported label matching a template section uses its configured initial collapsed state on replacement and reopening. Subsequent user expansion is local display state. Templates do not manufacture counts, scope or work items. The pane draws no section box when it has neither a nonblank name nor items, even if the report supplies a description or other metadata.


## Live workers

The Mod observes `agent.spawn`, `agent.list()`, streamed `turn.step` requests and `turn.complete`. Spawn metadata supplies the role, name, resolved model and start time. Each completed request adds uncached input, cache reads, cache writes and output to its completion minute. Context fill uses only the latest request’s input, including cache tokens. A measured session window is reused for another worker only when its resolved model id matches. When an observed worker has context tokens but no measured window, a matching report's `context.window` supplies the gauge denominator; the observed token count still wins over reported tokens. A measured window always wins over a reported window. The fallback belongs to the current report and disappears when that report omits the matching worker or its context. Report-only external workers use their reported `context` for both tokens and window.

The gauge shows `—` for an observed worker without context-token measurements, even if a matching report supplies context; for an observed worker with tokens but neither a measured window nor a matching reported window (including a different-model worker without either window); and for a report-only worker without context. A token series or total alone cannot supply context fill. A zero token count with a known window renders 0%, not `—`. Invalid reported context, including a zero or negative window, is refused by validation and leaves the previous report unchanged.

Workers are stored per session id, so after `/clear` the new session starts with only the main box, like the report. The engine keeps the previous conversation's agents listed after `/clear`, so `agent.list()` adopts an agent only when this session saw its `agent.spawn` or a `turn.step` for it, or when its status is `running`; adopted workers keep their observed timing. A list refresh maps `running` to running, `completed` to done and `failed` or `killed` to failed; any other engine word (`idle`, which the engine reports for a finished named subagent, `waiting`, `pending`) maps to waiting. The list can lag streamed events, so a refresh applies an agent's status only when it differs from the status the previous refresh saw; an unchanged status leaves the state the events recorded. State precedence: a done or failed state, from `turn.complete` or the list, changes on refresh only to the list's own done or failed state, never to running or waiting; a later `turn.step` for the worker reopens it as running, and a stale `idle` or `waiting` snapshot does not undo that reopening. A worker with a request in flight stays running on refresh unless the list reports it done or failed.

Observed and reported workers merge on name. Observations retain role, model, timing and usage; reports override status, execution state and task. A reported worker named `session`, or with role `main`, describes the main box; it is always first. Omitted reported workers disappear on replacement; observed workers remain. Terminal states remain for ten minutes from the recorded transition, including while the pane is closed, then are hidden. Done workers are dimmed; failed workers retain their role color. Repeated reports of the same state do not restart retention.

The graph draws two minutes per braille cell, one dot column per minute, with the newest minute in the right column of the last cell. Each worker scales independently relative to its busiest minute in the visible window. That minute fills all four height steps; other minutes scale linearly, rounding up to the next step so any positive count stays visible. As the window scrolls, the scale follows its visible peak. Every minute from the worker's first recorded minute onward draws at least the bottom dot, so idle minutes and all-zero windows form a solid baseline instead of gaps; equal positive minutes all draw at full height. At 80 and 40 columns, 63 and 23 cells (126 and 46 minutes) fit when the usage column is twelve cells wide. The latest bar dips one step during an in-flight request, never below the baseline. Waiting and terminal graphs stop at their transition minute. No usage series means no graph. `prefersReducedMotion` in engine settings, or `motion: false` in the template, disables the dip and scheduled graph updates; incoming reports and measurements still redraw the current data. `status_emoji` controls the status glyph map, with ◐ for unmapped words. Worker boxes have no collapse control; task cards use the pane’s existing explicit `open ↗` action.

## Narrow panes

In the terminal, when the pane's content is taller than the pane, a footer pinned to its bottom row shows `More ↓` (next page) and, after the first page, `↑ Back` (previous page). Each moves one page and closes any open card. With the pane focused (ctrl+x, then tab), `n` presses More and `p` presses Back; the hotkeys show only at 24 columns or wider. Hidden sections, decisions and workers stay reachable this way. Claude Desktop draws no footer and scrolls natively.

## Snapshot and session facts

The [read contract](contracts/session-context.md#snapshot) specifies the JSON snapshot and enrichment envelopes. The [read module](docs/read-module.md) specifies subprocess input, token resolution and refresh. The snapshot is a display copy; the original report remains in session-scoped storage.

The session box observes model, elapsed time, available rate-limit percentages and reset times, context tokens/window, working folder, branch, worktree, repository, session identity and current pull request. Compact density shows the essential environment and usage; full density adds available reset times and context tokens. Missing measurements show an unavailable marker. The scope wraps on word boundaries across up to three rows of the box width, hard-breaking only a word longer than the width; only text remaining after the third row ends that row with an ellipsis. Copy actions apply to folder and session identity; repository and pull-request destinations open through their cards.
