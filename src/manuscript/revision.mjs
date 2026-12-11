import { findCard, findLane, indexCards, key, readCard, readEdition } from './edition.mjs'

function position(value, length) {
  if (!Number.isInteger(value) || value < 0 || value > length) {
    throw new RangeError('插入位置超出版面')
  }
  return value
}

function regroup(edition, op) {
  const lane = findLane(edition, op.lane)
  const inventory = new Map(lane.cards.map(card => [card.id, card]))
  if (op.order.length !== inventory.size) throw new RangeError('换位清单未覆盖栏目')
  const ordered = []
  for (const id of op.order) {
    const card = inventory.get(id)
    if (!card) throw new RangeError('换位清单含未知或重复编号：' + id)
    inventory.delete(id)
    ordered.push(card)
  }
  lane.cards = ordered
}

function relocate(edition, op) {
  const { lane, card, cardIndex } = findCard(edition, op.card)
  const target = findLane(edition, op.lane)
  if (target === lane) throw new RangeError('同栏目换位应指定完整次序')
  lane.cards.splice(cardIndex, 1)
  target.cards.splice(position(op.index, target.cards.length), 0, card)
}

function replaceCard(edition, op) {
  const { lane, card, cardIndex } = findCard(edition, op.card)
  const changed = readCard({ ...card, ...op.fields, id: card.id })
  lane.cards.splice(cardIndex, 1, changed)
}

function spliceCards(edition, op) {
  const lane = findLane(edition, op.lane)
  const removed = new Set(op.remove)
  const kept = lane.cards.filter(card => !removed.delete(card.id))
  if (removed.size) throw new RangeError('撤件不在当前栏目')
  const incoming = op.insert.map(readCard)
  kept.splice(position(op.index, kept.length), 0, ...incoming)
  lane.cards = kept
}

function applyOperation(edition, op) {
  switch (op.type) {
    case 'order':
      regroup(edition, op)
      break
    case 'transfer':
      relocate(edition, op)
      break
    case 'card':
      replaceCard(edition, op)
      break
    case 'splice':
      spliceCards(edition, op)
      break
    case 'edition':
      for (const field of ['summary', 'title', 'density']) {
        if (Object.hasOwn(op.fields, field)) edition[field] = op.fields[field]
      }
      break
    default:
      throw new RangeError('无可用的来稿动作：' + op.type)
  }
}

export function prepareRevision(edition, batch) {
  key(batch.id, 'revision.id')
  if (batch.base && batch.base !== edition.revision) {
    throw new RangeError('来稿基版与当前校样不一致')
  }
  if (!Array.isArray(batch.ops) || batch.ops.length < 1 || batch.ops.length > 30) {
    throw new RangeError('来稿批次条目数量不在范围内')
  }
  const target = structuredClone(edition)
  for (const op of batch.ops) applyOperation(target, op)
  target.revision = batch.id
  return readEdition(target)
}

export function sameCard(left, right) {
  return left && right && JSON.stringify(left) === JSON.stringify(right)
}

function matchingPlacement(previous, next) {
  return previous?.lane.id === next.lane.id && previous.cardIndex === next.cardIndex
}

export function editionDelta(before, after) {
  const oldCards = indexCards(before)
  const newCards = indexCards(after)
  const delta = []
  for (const [id, next] of newCards) {
    const previous = oldCards.get(id)
    if (!previous) {
      delta.push({ id, kind: 'added', from: null, to: next.lane.id, title: next.card.title })
      continue
    }
    if (previous.lane.id !== next.lane.id) {
      delta.push({ id, kind: 'transferred', from: previous.lane.id, to: next.lane.id, title: next.card.title })
      continue
    }
    if (!sameCard(previous.card, next.card)) {
      delta.push({ id, kind: 'revised', from: previous.lane.id, to: next.lane.id, title: next.card.title })
      continue
    }
    if (!matchingPlacement(previous, next)) {
      delta.push({ id, kind: 'shifted', from: previous.lane.id, to: next.lane.id, title: next.card.title })
    }
  }
  for (const [id, previous] of oldCards) {
    if (!newCards.has(id)) {
      delta.push({ id, kind: 'removed', from: previous.lane.id, to: null, title: previous.card.title })
    }
  }
  return delta
}
