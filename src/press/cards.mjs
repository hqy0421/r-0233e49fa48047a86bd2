import { action, el, renderRuns, tags } from './primitives.mjs'

function renderSpecimen(document, specimen) {
  const node = el(document, 'figure', { className: 'specimen' })
  const visual = el(document, 'div', {
    className: 'specimen-drawing',
    attrs: { 'aria-hidden': true }
  })
  const index = el(document, 'span', { text: specimen.code, className: 'specimen-code' })
  visual.append(index)
  const caption = el(document, 'figcaption')
  caption.append(
    el(document, 'strong', { text: specimen.credit }),
    el(document, 'span', { text: specimen.description })
  )
  node.append(visual, caption)
  return node
}

function renderColumnHead(document, columns) {
  const head = el(document, 'thead')
  const row = el(document, 'tr')
  for (const column of columns) {
    row.append(el(document, 'th', {
      text: column.title,
      attrs: { scope: 'col', 'data-column': column.id }
    }))
  }
  row.append(el(document, 'th', { text: '复读', attrs: { scope: 'col' } }))
  head.append(row)
  return head
}

function renderTableRow(document, row, table, title) {
  const node = el(document, 'tr', { attrs: { 'data-row': row.id } })
  for (const [index, column] of table.columns.entries()) {
    node.append(el(document, index === 0 ? 'th' : 'td', {
      text: row.cells[column.id],
      className: column.numeric ? 'numeric' : '',
      attrs: { scope: index === 0 ? 'row' : null, 'data-column': column.id }
    }))
  }
  const cell = el(document, 'td')
  cell.append(el(document, 'input', {
    attrs: {
      'aria-label': title + ' · 复读行 ' + row.id,
      type: 'checkbox',
      'data-row-check': row.id
    }
  }))
  node.append(cell)
  return node
}

function renderTable(document, card) {
  const table = el(document, 'table')
  const rows = el(document, 'tbody')
  for (const row of card.table.rows) {
    rows.append(renderTableRow(document, row, card.table, card.title))
  }
  table.append(renderColumnHead(document, card.table.columns), rows)
  const window = el(document, 'div', {
    className: 'table-window',
    attrs: { tabindex: 0, 'aria-label': card.title + ' · 表格', 'data-table-window': '' }
  })
  window.append(table)
  return window
}

function renderFold(document, fold) {
  if (!fold.expanded) {
    return el(document, 'p', { className: 'fold-placeholder', text: '校准附页已折起' })
  }
  const unfolded = el(document, 'div', { className: 'fold-window', attrs: { 'data-fold': '' } })
  const rows = el(document, 'dl', { className: 'fold-rows' })
  for (const item of fold.rows) {
    rows.append(el(document, 'div', { className: 'fold-row' }))
    rows.lastElementChild.append(
      el(document, 'dt', { text: item.caption }),
      el(document, 'dd', { text: item.value })
    )
  }
  unfolded.append(rows)
  return unfolded
}

function renderEditorialFields(document, card) {
  const block = el(document, 'footer', { className: 'editorial' })
  const field = el(document, 'label', { className: 'memo' })
  field.append(
    el(document, 'span', { text: '编校旁注' }),
    el(document, 'input', {
      attrs: {
        type: 'text',
        maxlength: 180,
        autocomplete: 'off',
        'data-note': '',
        'aria-label': card.title + ' · 编校旁注'
      }
    })
  )
  const read = el(document, 'label', { className: 'read-mark' })
  read.append(
    el(document, 'input', { attrs: { type: 'checkbox', 'data-read': '' } }),
    el(document, 'span', { text: '已读' })
  )
  const buttons = el(document, 'div', { className: 'editorial-actions' })
  buttons.append(
    action(document, 'mark-review', '标记复核'),
    action(document, 'approve-card', '签核展签')
  )
  block.append(field, read, buttons)
  return block
}

export function renderCardContent(document, card) {
  const fragment = document.createDocumentFragment()
  const header = el(document, 'header', { className: 'card-header' })
  header.append(
    el(document, 'h3', { text: card.title, attrs: { id: 'title-' + card.id } }),
    el(document, 'span', { text: tags[card.tag] ?? card.tag, className: 'card-tag' })
  )
  fragment.append(header, renderRuns(document, card.runs))
  if (card.kind === 'specimen') fragment.append(renderSpecimen(document, card.specimen))
  if (card.kind === 'table') fragment.append(renderTable(document, card))
  if (card.kind === 'fold') fragment.append(renderFold(document, card.fold))
  return fragment
}

export function renderCard(document, card) {
  const node = el(document, 'article', {
    className: 'proof-card proof-card--' + card.tone,
    attrs: {
      tabindex: -1,
      'data-card': card.id,
      'data-kind': card.kind,
      'data-tag': card.tag,
      'aria-labelledby': 'title-' + card.id
    }
  })
  node.append(renderCardContent(document, card))
  node.append(renderEditorialFields(document, card))
  return node
}

// 读出旧表格的复读勾选行与横向滚动，供正文重建后迁移到新表格节点。
function captureTableState(node) {
  const window = node.querySelector('[data-table-window]')
  if (!window) return null
  return {
    checked: Array.from(node.querySelectorAll('[data-row-check]:checked'), item => item.dataset.rowCheck),
    scrollLeft: Math.round(window.scrollLeft)
  }
}

function restoreTableState(node, state) {
  if (!state) return
  for (const row of state.checked) {
    const checkbox = node.querySelector('[data-row-check="' + row + '"]')
    if (checkbox) checkbox.checked = true
  }
  const window = node.querySelector('[data-table-window]')
  if (window) window.scrollLeft = state.scrollLeft
}

// 仅替换展签正文，保留同一卡片节点以及编校旁注、已读框的输入状态与焦点。
// 先把旧正文节点移入离屏片段（板面对这些已连接节点逐条记移除），
// 再以一次 replaceWith 装入「新正文 + 原编校控件」（记一次新增）；
// 控件节点身份不变故旁注、已读保留；表格因结构可能重建，其复读勾选与滚动单独迁移。
export function refreshCardContent(document, node, card) {
  const tableState = captureTableState(node)
  const editorial = node.querySelector('.editorial')
  const detached = document.createDocumentFragment()
  const oldNodes = Array.from(node.children).filter(child => child !== editorial)
  for (const child of oldNodes.slice(1)) detached.append(child)

  const replacement = document.createDocumentFragment()
  replacement.append(renderCardContent(document, card), editorial)
  oldNodes[0].replaceWith(replacement)
  detached.append(oldNodes[0])
  restoreTableState(node, tableState)
}

export function renderLaneHeader(document, lane) {
  const heading = el(document, 'header', { className: 'lane-heading' })
  heading.append(
    el(document, 'h2', { text: lane.title, attrs: { id: 'lane-' + lane.id } }),
    el(document, 'p', { text: lane.subtitle })
  )
  return heading
}

export function renderLane(document, lane) {
  const section = el(document, 'section', {
    className: 'proof-lane',
    attrs: { 'data-lane': lane.id, 'aria-labelledby': 'lane-' + lane.id }
  })
  const cards = el(document, 'div', { className: 'lane-cards' })
  if (lane.cards.length === 0) cards.append(el(document, 'p', {
    className: 'lane-empty', text: '当前栏目没有展签'
  }))
  for (const card of lane.cards) cards.append(renderCard(document, card))
  section.append(renderLaneHeader(document, lane), cards)
  return section
}
