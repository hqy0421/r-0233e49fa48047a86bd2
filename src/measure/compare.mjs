import { mutationCost } from './mutations.mjs'

export const modeLabels = Object.freeze({
  incremental: '局部更新',
  rebuild: '整页重建'
})

function costOf(report) {
  return mutationCost(report.measurements.mutations)
}

function chooseByCost(left, right) {
  const leftCost = costOf(left)
  const rightCost = costOf(right)
  if (leftCost !== rightCost) return leftCost < rightCost ? left : right
  const leftTime = left.measurements.writeMs
  const rightTime = right.measurements.writeMs
  return leftTime <= rightTime ? left : right
}

export function compareReports(first, second) {
  const faster = chooseByCost(first, second)
  return {
    first,
    second,
    costDelta: costOf(second) - costOf(first),
    writeDelta: Math.round((second.measurements.writeMs - first.measurements.writeMs) * 100) / 100,
    mode: faster.mode,
    basis: '以记录的直接 DOM 改动次数排序，同次时比较同步写入耗时。'
  }
}

export function notableContinuityLoss(changes) {
  return changes.draftLosses.length > 0 || changes.readLosses.length > 0 ||
    changes.tableLosses.length > 0 || changes.focusLost || changes.selectionLost ||
    changes.anchorChanged
}

export function pressLimit(mode) {
  return mode === 'incremental' ? 26 : 120
}

export function summarizeReport(report) {
  const { measurements, continuity } = report
  return {
    mode: report.mode,
    from: report.from,
    to: report.to,
    added: measurements.mutations.added,
    removed: measurements.mutations.removed,
    mutationRecords: measurements.mutations.records,
    frames: measurements.marks.length - 1,
    extentDelta: measurements.movement.extentDelta,
    firstMs: measurements.firstMs,
    writeMs: measurements.writeMs,
    viewportWidth: measurements.afterLayout.width,
    lost: notableContinuityLoss(continuity.changes)
  }
}
