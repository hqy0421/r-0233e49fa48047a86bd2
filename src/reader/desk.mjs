import { findCard, indexCards } from '../manuscript/edition.mjs'
import { readSelection, readingPosition, restorePixelPosition } from './selection.mjs'

const maximumJournal = 30

export class ReaderDesk {
  constructor(board, notify) {
    this.board = board
    this.notify = notify
    this.review = new Map()
    this.signoffs = new Map()
    this.bookmarks = []
    this.quote = null
    this.recent = []
    this.sequence = 0
  }

  journal(action, id, label) {
    const entry = { sequence: ++this.sequence, action, id, label, revision: this.board.edition.revision }
    this.recent = [entry, ...this.recent].slice(0, maximumJournal)
    this.notify()
    return entry
  }

  addReview(id) {
    const { lane, cardIndex, card } = findCard(this.board.edition, id)
    const current = this.review.get(id)
    if (current) return current
    const entry = {
      id,
      title: card.title,
      lane: lane.id,
      laneTitle: lane.title,
      // 原派单出处固定在首次标记的栏目，移区后也不改动。
      originLane: lane.id,
      originLaneTitle: lane.title,
      slot: cardIndex,
      filedAt: this.board.edition.revision
    }
    this.review.set(id, entry)
    this.journal('待复核', id, card.title)
    return entry
  }

  // 版面更新后按展签编号对账：派单跟随展签归入新栏目与新槽位，
  // 已撤件的派单随之关闭；Map 按键去重，多次移区同一张展签仍只派一次。
  reconcile(edition) {
    const placement = indexCards(edition)
    for (const [id, entry] of this.review) {
      const current = placement.get(id)
      if (!current) {
        this.review.delete(id)
        continue
      }
      entry.lane = current.lane.id
      entry.laneTitle = current.lane.title
      entry.slot = current.cardIndex
      entry.title = current.card.title
    }
  }

  dismissReview(id) {
    const entry = this.review.get(id)
    if (!entry) return false
    this.review.delete(id)
    this.journal('关闭复核', id, entry.title)
    return true
  }

  locateReview(id) {
    const task = this.review.get(id)
    if (!task) return null
    return this.board.goTo(this.board.cardAt(task.lane, task.slot))
  }

  sign(id) {
    const { card } = findCard(this.board.edition, id)
    const proof = {
      id,
      title: card.title,
      kind: card.kind,
      stamp: card.stamp,
      revision: this.board.edition.revision
    }
    this.signoffs.set(id, proof)
    this.journal('已签核', id, card.title)
    return proof
  }

  revoke(id) {
    const proof = this.signoffs.get(id)
    if (!proof) return false
    this.signoffs.delete(id)
    this.journal('撤销签核', id, proof.title)
    return true
  }

  takeBookmark() {
    const position = readingPosition(this.board)
    if (!position.card) return null
    const { card } = findCard(this.board.edition, position.card)
    const record = {
      id: 'place-' + (this.sequence + 1),
      top: position.top,
      title: card.title,
      filedAt: this.board.edition.revision
    }
    this.bookmarks = [record, ...this.bookmarks].slice(0, 8)
    this.journal('保存位置', record.id, record.title)
    return record
  }

  openBookmark(id) {
    const bookmark = this.bookmarks.find(item => item.id === id)
    if (!bookmark) return null
    return restorePixelPosition(this.board, bookmark)
  }

  takeQuote() {
    const selection = readSelection(this.board.surface)
    if (!selection) return null
    const { card } = findCard(this.board.edition, selection.id)
    this.quote = {
      ...selection,
      title: card.title,
      revision: this.board.edition.revision
    }
    this.journal('暂存引文', selection.id, card.title)
    return this.quote
  }

  clearQuote() {
    if (!this.quote) return false
    const old = this.quote
    this.quote = null
    this.journal('清除引文', old.id, old.title)
    return true
  }
}
