function newBucket() {
  return {
    records: 0,
    added: 0,
    removed: 0,
    text: 0,
    attributes: 0
  }
}

function targetLane(target) {
  const element = target.nodeType === 1 ? target : target.parentElement
  return element?.closest('[data-lane]')?.dataset.lane ?? 'surface'
}

function recordInto(bucket, entry) {
  bucket.records += 1
  if (entry.type === 'childList') {
    bucket.added += entry.addedNodes.length
    bucket.removed += entry.removedNodes.length
  } else if (entry.type === 'characterData') {
    bucket.text += 1
  } else if (entry.type === 'attributes') {
    bucket.attributes += 1
  }
}

export class MutationSample {
  constructor(surface) {
    this.surface = surface
    this.observer = new surface.ownerDocument.defaultView.MutationObserver(records => {
      this.accept(records)
    })
    this.open = false
  }

  start() {
    if (this.open) throw new Error('已有 DOM 变更采样')
    this.total = newBucket()
    this.regions = new Map()
    this.deliveries = 0
    this.open = true
    this.observer.observe(this.surface, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })
  }

  accept(records) {
    if (!this.open || records.length === 0) return
    this.deliveries += 1
    for (const entry of records) {
      const key = targetLane(entry.target)
      if (!this.regions.has(key)) this.regions.set(key, newBucket())
      recordInto(this.total, entry)
      recordInto(this.regions.get(key), entry)
    }
  }

  close() {
    if (!this.open) throw new Error('DOM 观察尚未开始')
    this.accept(this.observer.takeRecords())
    this.observer.disconnect()
    this.open = false
    return {
      ...this.total,
      deliveries: this.deliveries,
      regions: Array.from(this.regions, ([region, counts]) => ({ region, ...counts }))
    }
  }
}

export function mutationCost(report) {
  if (!report) return 0
  return report.added + report.removed + report.attributes + report.text
}
