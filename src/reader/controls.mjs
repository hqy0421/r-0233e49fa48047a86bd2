import { readSelection, readingPosition } from './selection.mjs'

function cardControls(node) {
  const note = node.querySelector('[data-note]')
  const read = node.querySelector('[data-read]')
  const rows = Array.from(node.querySelectorAll('[data-row-check]:checked'), item =>
    item.dataset.rowCheck)
  const table = node.querySelector('[data-table-window]')
  return {
    note: note.value,
    read: read.checked,
    rows,
    tableLeft: table ? Math.round(table.scrollLeft) : null
  }
}

function focusState(board) {
  const node = board.document.activeElement
  if (!board.surface.contains(node)) return null
  const card = node.closest('[data-card]')
  if (!card) return null
  let field = 'card'
  if (node.hasAttribute('data-note')) field = 'note'
  else if (node.hasAttribute('data-read')) field = 'read'
  else if (node.hasAttribute('data-row-check')) field = 'row:' + node.dataset.rowCheck
  else if (node.hasAttribute('data-table-window')) field = 'table'
  else if (node.dataset.action) field = node.dataset.action
  const focused = { id: card.dataset.card, field }
  if (field === 'note') {
    focused.start = node.selectionStart
    focused.end = node.selectionEnd
    focused.direction = node.selectionDirection
  }
  return focused
}

export function captureReader(board) {
  return {
    position: readingPosition(board),
    focus: focusState(board),
    selection: readSelection(board.surface),
    controls: Object.fromEntries(board.cardNodes().map(node => [node.dataset.card, cardControls(node)]))
  }
}

function focusChanged(before, after) {
  if (!before) return false
  return !after || before.id !== after.id || before.field !== after.field ||
    before.start !== after.start || before.end !== after.end || before.direction !== after.direction
}

export function readerDifferences(before, after) {
  const draftLosses = []
  const readLosses = []
  const tableLosses = []
  for (const [id, state] of Object.entries(before.controls)) {
    const current = after.controls[id]
    if (state.note && state.note !== current?.note) draftLosses.push(id)
    if (state.read && !current?.read) readLosses.push(id)
    const differentRows = state.rows.some(row => !current?.rows.includes(row))
    if (differentRows || (state.tableLeft && state.tableLeft !== current?.tableLeft)) tableLosses.push(id)
  }
  const selectionLost = Boolean(before.selection && (
    before.selection.id !== after.selection?.id || before.selection.text !== after.selection?.text
  ))
  const anchorChanged = Boolean(before.position.card && before.position.card !== after.position.card)
  return {
    draftLosses,
    readLosses,
    tableLosses,
    focusLost: focusChanged(before.focus, after.focus),
    selectionLost,
    anchorChanged,
    scrollDelta: after.position.top - before.position.top
  }
}
