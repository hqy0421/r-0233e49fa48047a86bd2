import { action, el } from '../press/primitives.mjs'
import { reviewRoutes, quotation } from '../delivery/documents.mjs'

function section(document, label) {
  const node = el(document, 'div', { className: 'clip-section' })
  node.append(el(document, 'h3', { text: label }))
  return node
}

function actions(document, item, controls) {
  const root = el(document, 'div', {
    className: 'row-actions', attrs: { 'data-item': item }
  })
  for (const [key, label] of controls) root.append(action(document, key, label, 'button small'))
  return root
}

function reviewSection(document, desk) {
  const root = section(document, '待复核派单')
  const routes = reviewRoutes(desk)
  if (routes.length === 0) root.append(el(document, 'p', { className: 'muted', text: '尚无待复核展签。' }))
  for (const route of routes) {
    const group = el(document, 'div', { className: 'route-group', attrs: { 'data-route': route.lane } })
    group.append(el(document, 'h4', { text: route.title }))
    for (const item of route.items) {
      const row = el(document, 'div', { className: 'clip-entry' })
      const detail = item.relocated
        ? '第 ' + item.position + ' 张 · ' + item.filedAt + ' · 原派单于「' + item.originLaneTitle + '」'
        : '第 ' + item.position + ' 张 · ' + item.filedAt
      row.append(
        el(document, 'strong', { text: item.title }),
        el(document, 'span', { text: detail, className: 'muted' }),
        actions(document, item.id, [['locate-review', '定位'], ['dismiss-review', '关闭']])
      )
      group.append(row)
    }
    root.append(group)
  }
  return root
}

function bookmarkSection(document, desk) {
  const root = section(document, '阅读书签')
  if (!desk.bookmarks.length) {
    root.append(el(document, 'p', { className: 'muted', text: '可在校样上方保存当前位置。' }))
  }
  for (const bookmark of desk.bookmarks) {
    const row = el(document, 'div', { className: 'clip-entry' })
    row.append(
      el(document, 'strong', { text: bookmark.title }),
      el(document, 'span', { text: bookmark.filedAt + ' · ' + bookmark.top + ' px', className: 'muted' }),
      actions(document, bookmark.id, [['open-position', '回开']])
    )
    root.append(row)
  }
  return root
}

function quoteSection(document, desk, edition) {
  const root = section(document, '暂存引文')
  const item = quotation(desk, edition)
  if (!item) {
    root.append(el(document, 'p', { className: 'muted', text: '选择校样正文后暂存。' }))
    return root
  }
  root.append(
    el(document, 'blockquote', { text: item.excerpt, attrs: { 'data-quote': '' } }),
    el(document, 'p', { text: item.sourceTitle + ' · ' + item.version }),
    el(document, 'span', { className: 'state', text: item.state, attrs: { 'data-quote-state': '' } }),
    actions(document, desk.quote.id, [['export-quote', '交接引文'], ['clear-quote', '清除']])
  )
  return root
}

function activitySection(document, desk) {
  const root = section(document, '本次编校记录')
  if (!desk.recent.length) {
    root.append(el(document, 'p', { className: 'muted', text: '尚无编校动作。' }))
  }
  for (const item of desk.recent.slice(0, 6)) {
    root.append(el(document, 'p', {
      text: item.action + ' · ' + item.label,
      className: 'activity-item'
    }))
  }
  return root
}

export function showReading(ui, desk, edition) {
  const document = ui.document
  ui.reading.replaceChildren(
    reviewSection(document, desk),
    bookmarkSection(document, desk),
    quoteSection(document, desk, edition),
    activitySection(document, desk)
  )
}
