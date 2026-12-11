import { sameCard } from '../manuscript/revision.mjs'
import { renderCard, renderLane, renderLaneHeader } from './cards.mjs'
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

function sameMembership(oldItems, newItems) {
  return oldItems.length === newItems.length && oldItems.every((item, index) =>
    item.id === newItems[index].id)
}

function refreshLane(document, node, previous, next) {
  if (!sameMembership(previous.cards, next.cards)) {
    node.replaceWith(renderLane(document, next))
    return
  }

  if (previous.title !== next.title || previous.subtitle !== next.subtitle) {
    node.firstElementChild.replaceWith(renderLaneHeader(document, next))
  }
  const cards = node.querySelector('.lane-cards')
  for (const [index, card] of next.cards.entries()) {
    if (!sameCard(previous.cards[index], card)) {
      cards.children[index].replaceWith(renderCard(document, card))
    }
  }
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
  }

  rebuild(edition) {
    this.surface.dataset.density = edition.density
    this.surface.replaceChildren(renderEdition(this.document, edition))
    this.edition = edition
  }

  update(edition, mode) {
    const previous = this.edition
    if (mode === 'rebuild' || !previous ||
      previous.density !== edition.density ||
      !sameMembership(previous.lanes, edition.lanes)) {
      this.rebuild(edition)
      return
    }
    if (previous.title !== edition.title || previous.summary !== edition.summary) {
      this.surface.firstElementChild.replaceWith(renderHeading(this.document, edition))
    }

    for (const [index, lane] of edition.lanes.entries()) {
      refreshLane(this.document, this.surface.children[index + 1], previous.lanes[index], lane)
    }
    this.edition = edition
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
