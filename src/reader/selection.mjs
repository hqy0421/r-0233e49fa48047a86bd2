function enclosingCopy(node, surface) {
  const element = node?.nodeType === 1 ? node : node?.parentElement
  const copy = element?.closest('[data-copy]')
  if (copy && surface.contains(copy)) return copy
  return null
}

function offsetIn(element, node, offset) {
  const range = element.ownerDocument.createRange()
  range.selectNodeContents(element)
  range.setEnd(node, offset)
  return range.toString().length
}

export function readSelection(surface) {
  const selection = surface.ownerDocument.getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return null
  const range = selection.getRangeAt(0)
  const copy = enclosingCopy(range.startContainer, surface)
  if (!copy || enclosingCopy(range.endContainer, surface) !== copy) return null
  const card = copy.closest('[data-card]')
  if (!card) return null
  const start = offsetIn(copy, range.startContainer, range.startOffset)
  const end = offsetIn(copy, range.endContainer, range.endOffset)
  if (end <= start) return null
  const text = copy.textContent
  return {
    id: card.dataset.card,
    start,
    end,
    text: range.toString(),
    before: text.slice(Math.max(0, start - 20), start),
    after: text.slice(end, end + 20),
    backward: selection.anchorNode === range.endContainer &&
      selection.anchorOffset === range.endOffset
  }
}

function paintable(node, viewport) {
  if (node.hidden) return false
  const rect = node.getBoundingClientRect()
  return rect.height > 0 && rect.bottom > viewport.top + 12 && rect.top < viewport.bottom - 12
}

export function readingPosition(board) {
  const { frame } = board
  const viewport = frame.getBoundingClientRect()
  const cards = board.cardNodes().filter(node => paintable(node, viewport))
  const firstInside = cards.find(node => node.getBoundingClientRect().top >= viewport.top)
  const anchor = firstInside ?? cards[0]
  return {
    card: anchor?.dataset.card ?? null,
    offset: anchor ? Math.round(anchor.getBoundingClientRect().top - viewport.top) : null,
    top: Math.round(frame.scrollTop),
    height: frame.clientHeight,
    width: frame.clientWidth
  }
}

export function restorePixelPosition(board, bookmark) {
  board.frame.scrollTop = bookmark.top
  return readingPosition(board)
}
