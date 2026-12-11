import { summarizeReport } from '../measure/compare.mjs'
import { measureScope, reportConditions } from '../measure/environment.mjs'

function cardGeometry(cards) {
  return cards.map(card => [
    card.id, card.lane, card.left, card.top, card.width, card.height, card.onScreen
  ])
}

function continuitySummary({ before, after, changes }) {
  return {
    positionBefore: before.position,
    positionAfter: after.position,
    focusBefore: before.focus,
    focusAfter: after.focus,
    selectionBefore: before.selection?.id ?? null,
    selectionAfter: after.selection?.id ?? null,
    draftLosses: changes.draftLosses,
    readLosses: changes.readLosses,
    tableLosses: changes.tableLosses,
    scrollDelta: changes.scrollDelta,
    anchorChanged: changes.anchorChanged
  }
}

function oneRun(report) {
  const { measurements } = report
  return {
    edition: report.afterEdition.id,
    summary: summarizeReport(report),
    scope: measureScope(report),
    conditions: reportConditions(report),
    continuity: continuitySummary(report.continuity),
    mutations: measurements.mutations,
    geometry: {
      fields: ['card', 'lane', 'left', 'top', 'width', 'height', 'on-screen'],
      before: cardGeometry(measurements.beforeLayout.cards),
      after: cardGeometry(measurements.afterLayout.cards),
      movement: measurements.movement
    },
    frameSamples: measurements.marks
  }
}

export function experimentRecord(report) {
  return {
    suite: 'DomReconcilePress',
    format: 'update-observation-1',
    runs: [oneRun(report)]
  }
}

export function comparisonRecord(comparison) {
  return {
    suite: 'DomReconcilePress',
    format: 'paired-observation-1',
    suggestion: {
      mode: comparison.mode,
      basis: comparison.basis,
      costDelta: comparison.costDelta,
      writeDelta: comparison.writeDelta
    },
    runs: [oneRun(comparison.first), oneRun(comparison.second)]
  }
}
