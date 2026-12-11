export class RevisionInbox {
  constructor(revisions, rapid) {
    this.ordered = [...revisions]
    this.rapid = [...rapid]
    this.byId = new Map([...revisions, ...rapid].map(item => [item.id, item]))
    this.consumed = new Set()
  }

  get(id) {
    return this.byId.get(id) ?? null
  }

  wasApplied(id) {
    return this.consumed.has(id)
  }

  applied(id) {
    this.consumed.add(id)
  }

  list() {
    return this.ordered.map(batch => ({
      id: batch.id,
      title: batch.title,
      hint: batch.hint,
      consumed: this.wasApplied(batch.id)
    }))
  }

  stream() {
    return this.rapid.filter(batch => !this.wasApplied(batch.id))
  }

  reset() {
    this.consumed.clear()
  }
}

export class SerialDesk {
  constructor(onBusy) {
    this.onBusy = onBusy
    this.jobs = []
    this.running = false
  }

  submit(job) {
    return new Promise((resolve, reject) => {
      this.jobs.push({ job, resolve, reject })
      if (!this.running) void this.drain()
    })
  }

  async drain() {
    this.running = true
    this.onBusy(true)
    try {
      while (this.jobs.length) {
        const next = this.jobs.shift()
        try {
          next.resolve(await next.job())
        } catch (error) {
          next.reject(error)
        }
      }
    } finally {
      this.running = false
      this.onBusy(false)
    }
  }
}
