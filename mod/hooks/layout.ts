// Terminal text measurement and card placement for the pane. Plain data, no drawing.

import { cells, fit } from './session-facts'

export type Part = { text: string; dim?: boolean; bold?: boolean; underline?: boolean; color?: string }

export type Item = {
  /** Unique within the pane; addresses the item's Box and Buttons. */
  key: string
  /** The source-supplied page, or null: such an item opens nothing. */
  page: string | null
  /** The card's logical detail lines, unwrapped; the page is not among them. */
  details: string[]
}

export const OPEN_LABEL = 'open ↗'

/** One row of text: newlines and tabs folded, clipped to `width` cells with an ellipsis. */
export function clip(text: string, width: number): string {
  const flat = text.replace(/[\t\r\n]+/g, ' ')
  if (width <= 0) return ''
  return cells(flat) <= width ? flat : fit(flat, width - 1) + '…'
}

/** Word-wraps one logical detail line to `width`, continuation lines indented under its text unless `hanging` is false. */
export function wrap(line: string, width: number, hanging = true): string[] {
  const out: string[] = []
  for (const paragraph of line.split('\n')) {
    const indent = paragraph.match(/^\s*/)?.[0] ?? ''
    const checklist = /^- \[[ xX]\] /.test(paragraph.slice(indent.length))
    const hang = hanging ? ' '.repeat(Math.min(indent.length + (checklist ? 6 : 2), Math.max(0, width - 8))) : ''
    let current = indent
    let fresh = true
    for (const word of paragraph.slice(indent.length).split(/\s+/).filter(Boolean)) {
      let rest = word
      while (rest.length > 0) {
        const room = width - cells(current) - (fresh ? 0 : 1)
        if (cells(rest) <= room) {
          current += (fresh ? '' : ' ') + rest
          rest = ''
          fresh = false
        } else if (!fresh) {
          out.push(current)
          current = hang
          fresh = true
        } else {
          const take = Math.max(1, width - cells(current))
          const piece = fit(rest, take)
          out.push(current + (piece || clip(rest, take)))
          rest = rest.slice(piece.length || [...rest][0]!.length)
          current = hang
        }
      }
    }
    if (!fresh || out.length === 0 || current.trim().length > 0) out.push(current)
  }
  return out.map(text => fit(text, width))
}

/** The card's rows within `rows`: the overflow replaced by "… N more lines", shortened only where the card is too narrow for it. */
export function fitCard(lines: string[], rows: number, width = Infinity): string[] {
  if (lines.length <= rows) return lines
  if (rows <= 0) return []
  const kept = lines.slice(0, rows - 1)
  const hidden = lines.length - kept.length
  const marker = [`… ${hidden} more lines`, `… ${hidden} more`, `…${hidden}`].find(text => text.length <= width) ?? '…'
  return [...kept, marker]
}

export type CardBox = {
  /** Offset from the item's row: 1 directly below, negative above. */
  top: number
  width: number
  bordered: boolean
  lines: string[]
}

const CARD_MAX_WIDTH = 80

/**
 * Seats a card inside the pane's window without covering its item: below the
 * item when it fits there, above when it fits there, otherwise on the roomier
 * side, truncated. A window too short for that is covered whole.
 *
 * The first line is `head`, the card's action line; the details follow.
 * `row` is the item's row in the tree, `offset` the window's first row and
 * `windowRows` how many rows the window shows.
 */
export function placeCard(head: string, details: string[], row: number, offset: number, windowRows: number, columns: number): CardBox {
  const width = Math.max(1, Math.min(columns, CARD_MAX_WIDTH))
  const bordered = width >= 8 && windowRows >= 3
  const frame = bordered ? 2 : 0
  const inner = width - (bordered ? 4 : 0)
  // The head line (open ↗ or No page) is never wrapped and never cut off.
  const wrapped = [clip(head, inner), ...details.flatMap(line => wrap(line, inner))]
  const fit = (rows: number) => (rows <= 1 ? wrapped.slice(0, 1) : fitCard(wrapped, rows, inner))
  const seen = Math.min(Math.max(row - offset, 0), Math.max(windowRows - 1, 0))
  const below = windowRows - seen - 1
  const above = seen
  const full = wrapped.length + frame
  if (full <= below) return { top: 1, width, bordered, lines: wrapped }
  if (full <= above) return { top: -full, width, bordered, lines: wrapped }
  const side = Math.max(below, above)
  if (side >= frame + 2) {
    const lines = fit(side - frame)
    return { top: below >= above ? 1 : -side, width, bordered, lines }
  }
  return { top: -seen, width, bordered, lines: fit(Math.max(1, windowRows - frame)) }
}
