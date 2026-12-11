import { summarizeReport } from '../measure/compare.mjs'

const historyLimit = 36
const historyStorage = 'dom-reconcile-press:history:1'

function readHistory(storage) {
  try {
    const value = JSON.parse(storage.getItem(historyStorage) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter(entry =>
      Number.isInteger(entry?.sequence) &&
      typeof entry.title === 'string' &&
      typeof entry.revision === 'string' &&
      typeof entry.summary?.mode === 'string'
    ).slice(0, historyLimit)
  } catch {
    return []
  }
}

export class PressHistory {
  constructor(storage) {
    this.storage = storage
    this.entries = readHistory(storage)
    this.sequence = Math.max(0, ...this.entries.map(entry => entry.sequence))
    this.persistent = true
  }

  add(batch, report, channel) {
    const entry = {
      sequence: ++this.sequence,
      title: batch.title,
      revision: report.to,
      from: report.from,
      channel,
      disposition: '呈现完成',
      summary: summarizeReport(report),
      visible: report.measurements.afterLayout.visible,
      time: new Date().toISOString()
    }
    this.entries = [entry, ...this.entries].slice(0, historyLimit)
    this.persist()
    return entry
  }

  persist() {
    try {
      this.storage.setItem(historyStorage, JSON.stringify(this.entries))
      this.persistent = true
    } catch {
      this.persistent = false
    }
  }

  clear() {
    this.entries = []
    this.persist()
  }
}
