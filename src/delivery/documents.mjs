import { findCard, indexCards, printText } from '../manuscript/edition.mjs'
import { modeLabels, summarizeReport } from '../measure/compare.mjs'
import { tags } from '../press/primitives.mjs'

export function reviewRoutes(desk) {
  const lanes = new Map()
  for (const item of desk.review.values()) {
    if (!lanes.has(item.lane)) lanes.set(item.lane, {
      lane: item.lane,
      title: item.laneTitle,
      items: []
    })
    lanes.get(item.lane).items.push({
      id: item.id,
      title: item.title,
      position: item.slot + 1,
      filedAt: item.filedAt,
      originLane: item.originLane ?? item.lane,
      originLaneTitle: item.originLaneTitle ?? item.laneTitle,
      relocated: (item.originLane ?? item.lane) !== item.lane
    })
  }
  return Array.from(lanes.values())
}

export function quotation(desk, edition) {
  if (!desk.quote) return null
  const source = desk.quote
  return {
    document: edition.title,
    sourceTitle: source.title,
    version: source.revision,
    displayedRevision: edition.revision,
    excerpt: source.text,
    state: '可交接'
  }
}

export function changeSlip(report) {
  if (!report) return []
  const current = indexCards(report.afterEdition)
  return report.editionDelta.filter(change => current.has(change.id)).map(change => {
    const { lane, cardIndex } = current.get(change.id)
    return {
      id: change.id,
      title: change.title,
      change: change.kind,
      lane: lane.title,
      position: cardIndex + 1
    }
  })
}

export function samplePacket(board) {
  const edition = board.edition
  return {
    title: edition.title,
    revision: edition.revision,
    scope: tags[board.filter] ?? '全部',
    lanes: edition.lanes.map(lane => ({
      lane: lane.title,
      cards: lane.cards.map(card => ({
        id: card.id,
        title: card.title,
        tag: tags[card.tag] ?? card.tag,
        copy: printText(card)
      }))
    }))
  }
}

function asCell(value) {
  const text = String(value)
  if (/[",\r\n]/.test(text)) return '"' + text.replaceAll('"', '""') + '"'
  return text
}

export function transcription(opening, id) {
  const { card } = findCard(opening, id)
  if (card.kind !== 'table') throw new RangeError('所选开稿展签没有抄录底表')
  const columns = card.table.columns
  const records = [columns.map(column => column.title)]
  for (const row of card.table.rows) {
    records.push(columns.map(column => row.cells[column.id]))
  }
  return {
    title: card.title,
    revision: opening.revision,
    rows: records,
    csv: records.map(row => row.map(asCell).join(',')).join('\r\n') + '\r\n'
  }
}

export function pressReceipt(edition, report, desk, approval) {
  const evidence = report ? summarizeReport(report) : null
  return {
    press: 'DomReconcilePress',
    proof: edition.title,
    edition: edition.revision,
    density: edition.density,
    strategy: evidence ? modeLabels[evidence.mode] : null,
    evidence,
    outcome: approval.passed ? '可交印' : '须复核',
    causes: approval.causes,
    approvals: Array.from(desk.signoffs.values()),
    at: new Date().toISOString()
  }
}
