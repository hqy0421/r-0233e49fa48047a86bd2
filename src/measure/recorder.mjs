import { captureReader, readerDifferences } from '../reader/controls.mjs'
import { collectPulse, nextFrame, readLayout, readMovement } from './layout.mjs'
import { MutationSample } from './mutations.mjs'
import { browserConditions } from './environment.mjs'

export class PressRecorder {
  constructor(board) {
    this.board = board
    this.observer = new MutationSample(board.surface)
    this.window = board.document.defaultView
    this.active = false
  }

  async record(target, mode) {
    if (this.active) throw new Error('一次只能观察一个版面更新')
    this.active = true
    try {
      return await this.capture(target, mode)
    } finally {
      this.active = false
      if (this.observer.open) this.observer.close()
    }
  }

  async capture(target, mode) {
    const beforeEdition = this.board.edition
    const beforeReader = captureReader(this.board)
    const beforeLayout = readLayout(this.board)
    const beforeConditions = browserConditions(this.board)
    const marks = [collectPulse(this.board, beforeLayout)]
    this.observer.start()
    const begun = performance.now()
    this.board.update(target, mode)
    const afterWrite = performance.now()
    await nextFrame(this.window)
    const first = readLayout(this.board)
    marks.push(collectPulse(this.board, first))
    await nextFrame(this.window)
    const afterLayout = readLayout(this.board)
    marks.push(collectPulse(this.board, afterLayout))
    const afterReader = captureReader(this.board)
    const afterConditions = browserConditions(this.board)
    const mutations = this.observer.close()
    return {
      mode,
      from: beforeEdition.revision,
      to: target.revision,
      beforeEdition,
      afterEdition: target,
      conditions: { before: beforeConditions, after: afterConditions },
      measurements: {
        mutations,
        marks,
        writeMs: Math.round((afterWrite - begun) * 100) / 100,
        firstMs: Math.round((first.at - begun) * 100) / 100,
        observedMs: Math.round((afterLayout.at - begun) * 100) / 100,
        beforeLayout,
        afterLayout,
        movement: readMovement(beforeLayout, afterLayout)
      },
      continuity: {
        before: beforeReader,
        after: afterReader,
        changes: readerDifferences(beforeReader, afterReader)
      }
    }
  }
}
