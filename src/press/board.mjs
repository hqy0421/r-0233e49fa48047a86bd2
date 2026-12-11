import { sameCard } from '../manuscript/revision.mjs'
import { renderCard, renderLane, renderLaneHeader, refreshCardContent } from './cards.mjs'
import { el } from './primitives.mjs'

function renderHeading(document, edition) {
  const head = el(document, 'header', { className: 'edition-heading' })
  head.append(
    el(document, 'p', { className: 'colophon', text: '潮线工作组 / 展厅工作稿' }),
    el(document, 'h2', { text: edition.title }),
    el(document, 'p', { className: 'edition-summary', text: edition.summary })
  )
  return head
}

function focusSelector(node) {
  if (node.hasAttribute('data-note')) return '[data-note]'
  if (node.hasAttribute('data-read')) return '[data-read]'
  if (node.hasAttribute('data-row-check')) return '[data-row-check="' + node.dataset.rowCheck + '"]'
  if (node.hasAttribute('data-table-window')) return '[data-table-window]'
  if (node.dataset.action) return '[data-action="' + node.dataset.action + '"]'
  return null
}

function captureFocus(board) {
  const node = board.document.activeElement
  if (!node || !board.surface.contains(node)) return null
  const card = node.closest('[data-card]')
  if (!card) return null
  const snapshot = { id: card.dataset.card, selector: focusSelector(node) }
  if (node.hasAttribute('data-note')) {
    snapshot.start = node.selectionStart
    snapshot.end = node.selectionEnd
    snapshot.direction = node.selectionDirection
  }
  return snapshot
}

function restoreFocus(board, snapshot) {
  if (!snapshot) return
  const card = board.card(snapshot.id)
  if (!card) return
  const target = snapshot.selector ? card.querySelector(snapshot.selector) : card
  if (!target) return
  target.focus({ preventScroll: true })
  if (snapshot.selector === '[data-note]') {
    try {
      target.setSelectionRange(snapshot.start, snapshot.end, snapshot.direction)
    } catch {
      // 输入框不支持选区时仅保留焦点。
    }
  }
}

function laneCardsContainer(node) {
  return node.querySelector('.lane-cards')
}

function emptyPlaceholder(document) {
  return el(document, 'p', { className: 'lane-empty', text: '当前栏目没有展签' })
}

// 按展签编号调和栏目：节点池覆盖整个板面，跨栏移区时也能取到原节点。
// 只在成员或次序变化时重排容器，内容变化就地刷新正文，未变化的栏目不产生任何 DOM 写入，
// 从而保留旁注、已读框、表格复读状态以及正在编辑的焦点与光标。
function reconcileLane(document, node, next, nodePool, cardPool) {
  const container = laneCardsContainer(node)
  const currentIds = Array.from(container.children)
    .filter(child => child.hasAttribute('data-card'))
    .map(child => child.dataset.card)
  const desiredIds = next.cards.map(card => card.id)

  const desiredNodes = next.cards.map(card => {
    const existing = nodePool.get(card.id)
    if (existing) {
      if (!sameCard(cardPool.get(card.id), card)) {
        refreshCardContent(document, existing, card)
      }
      return existing
    }
    return renderCard(document, card)
  })

  const orderChanged = currentIds.length !== desiredIds.length ||
    currentIds.some((id, index) => id !== desiredIds[index])
  if (!orderChanged) return
  container.replaceChildren(...desiredNodes)
  if (desiredNodes.length === 0) container.append(emptyPlaceholder(document))
}

function renderEdition(document, edition) {
  const fragment = document.createDocumentFragment()
  fragment.append(renderHeading(document, edition))
  for (const lane of edition.lanes) fragment.append(renderLane(document, lane))
  return fragment
}

export class PressBoard {
  constructor(surface, frame) {
    this.surface = surface
    this.frame = frame
    this.document = surface.ownerDocument
    this.edition = null
    this.filter = 'all'
    this.onReconcile = null
  }

  rebuild(edition) {
    this.surface.dataset.density = edition.density
    this.surface.replaceChildren(renderEdition(this.document, edition))
    this.edition = edition
  }

  update(edition, mode) {
    const previous = this.edition
    // 栏目数量与顺序不变时，跨栏移区、区内换位、插页撤件都交由按编号调和处理；
    // 只有显式整页重建或版式密度变化才放弃节点复用。
    if (mode === 'rebuild' || !previous || previous.density !== edition.density) {
      this.rebuild(edition)
      this.onReconcile?.(edition, 'rebuild')
      return
    }
    if (previous.title !== edition.title || previous.summary !== edition.summary) {
      this.surface.firstElementChild.replaceWith(renderHeading(this.document, edition))
    }

    // 板面级节点池：无论展签在哪个栏目，都复用同一个现有 DOM 节点。
    const nodePool = new Map(
      this.cardNodes().map(node => [node.dataset.card, node])
    )
    const cardPool = new Map(
      previous.lanes.flatMap(lane => lane.cards).map(card => [card.id, card])
    )

    const focus = captureFocus(this)
    for (const [index, lane] of edition.lanes.entries()) {
      const laneNode = this.surface.children[index + 1]
      const priorLane = previous.lanes[index]
      if (priorLane.title !== lane.title || priorLane.subtitle !== lane.subtitle) {
        laneNode.firstElementChild.replaceWith(renderLaneHeader(this.document, lane))
      }
      reconcileLane(this.document, laneNode, lane, nodePool, cardPool)
    }
    this.edition = edition
    this.setFilter(this.filter)
    restoreFocus(this, focus)
    this.onReconcile?.(edition, 'incremental')
  }

  setFilter(tag) {
    this.filter = tag
    for (const node of this.cardNodes()) {
      node.hidden = tag !== 'all' && node.dataset.tag !== tag
    }
  }

  cardNodes() {
    return Array.from(this.surface.querySelectorAll('[data-card]'))
  }

  card(id) {
    return this.cardNodes().find(node => node.dataset.card === id) ?? null
  }

  lane(id) {
    return Array.from(this.surface.querySelectorAll('[data-lane]'))
      .find(lane => lane.dataset.lane === id) ?? null
  }

  cardAt(laneId, index) {
    const lane = this.lane(laneId)
    return lane?.querySelector('.lane-cards').children[index] ?? null
  }

  goTo(node) {
    if (!node?.isConnected || !this.surface.contains(node)) return null
    if (node.hidden) this.setFilter('all')
    node.focus({ preventScroll: true })
    const frameTop = this.frame.getBoundingClientRect().top
    const delta = node.getBoundingClientRect().top - frameTop
    this.frame.scrollTop += delta - 20
    return node.dataset.card
  }

  goToId(id) {
    return this.goTo(this.card(id))
  }
}
