import { action, el } from '../press/primitives.mjs'

export function showInbox(ui, items, streamLength, busy) {
  const document = ui.document
  const root = ui.inbox
  const fragment = document.createDocumentFragment()
  fragment.append(action(document, 'stream', '连续来稿 (' + streamLength + ')', 'button primary'))
  fragment.lastElementChild.disabled = busy || !streamLength
  for (const item of items) {
    const row = el(document, 'article', {
      className: 'inbox-item',
      attrs: { 'data-revision': item.id }
    })
    row.append(
      el(document, 'h3', { text: item.title }),
      el(document, 'p', { text: item.hint })
    )
    const controls = el(document, 'div', { className: 'row-actions' })
    const apply = action(document, 'apply', item.consumed ? '已采用' : '应用来稿', 'button small')
    const compare = action(document, 'compare', '双策略试跑', 'button small quiet')
    apply.disabled = busy || item.consumed
    compare.disabled = busy || item.consumed
    controls.append(apply, compare)
    row.append(controls)
    fragment.append(row)
  }
  root.replaceChildren(fragment)
}

export function showHistory(ui, history) {
  const document = ui.document
  const root = ui.history
  const fragment = document.createDocumentFragment()
  const toolbar = el(document, 'div', { className: 'row-actions' })
  toolbar.append(
    el(document, 'span', { text: history.persistent ? '本机记录' : '仅本次会话' }),
    action(document, 'clear-history', '清除', 'button small quiet'),
    action(document, 'archive-history', '归档', 'button small quiet')
  )
  fragment.append(toolbar)
  if (history.entries.length === 0) {
    fragment.append(el(document, 'p', { className: 'muted', text: '尚无呈现记录。' }))
  }
  const list = el(document, 'ol', { className: 'history-list' })
  for (const entry of history.entries) {
    const item = el(document, 'li', { attrs: { 'data-history': entry.revision } })
    item.append(
      el(document, 'strong', { text: entry.title }),
      el(document, 'span', { text: entry.from + ' → ' + entry.revision }),
      el(document, 'span', { className: 'state', text: entry.disposition }),
      el(document, 'span', {
        className: 'muted',
        text: entry.channel + ' · DOM ' + (entry.summary.added + entry.summary.removed)
      })
    )
    list.append(item)
  }
  fragment.append(list)
  root.replaceChildren(fragment)
}
