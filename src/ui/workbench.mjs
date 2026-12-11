import { action, el, tags } from '../press/primitives.mjs'

function option(document, value, label) {
  return el(document, 'option', { attrs: { value }, text: label })
}

function select(document, name, items) {
  const node = el(document, 'select', {
    attrs: { 'data-field': name, 'aria-label': name === 'mode' ? '更新路径' : '审读范围' }
  })
  for (const [id, label] of items) node.append(option(document, id, label))
  return node
}

function panel(document, title, id) {
  const node = el(document, 'section', { className: 'panel', attrs: { 'aria-label': title } })
  const heading = el(document, 'h2', { className: 'panel-title', text: title })
  const content = el(document, 'div', { className: 'panel-content', attrs: { 'data-pane': id } })
  node.append(heading, content)
  return { node, content }
}

function labelled(document, title, field) {
  const wrap = el(document, 'label', { className: 'labelled' })
  wrap.append(el(document, 'span', { text: title }), field)
  return wrap
}

export function workbench(root) {
  const document = root.ownerDocument
  const header = el(document, 'header', { className: 'masthead' })
  const identity = el(document, 'div', { className: 'identity' })
  identity.append(
    el(document, 'span', { className: 'brand', text: 'DomReconcilePress' }),
    el(document, 'p', { text: '展板编校 · 更新路径与交接核样' })
  )
  const version = el(document, 'output', { className: 'version', attrs: { 'data-current': '' } })
  header.append(identity, version, action(document, 'reset', '重新开稿'))

  const workspace = el(document, 'div', { className: 'workspace' })
  const left = el(document, 'aside', { className: 'control-column' })
  const incoming = panel(document, '本地来稿架', 'inbox')
  const updateMode = select(document, 'mode', [
    ['incremental', '局部更新'], ['rebuild', '整页重建']
  ])
  incoming.node.insertBefore(labelled(document, '更新路径', updateMode), incoming.content)
  const reading = panel(document, '编校工作夹', 'reading')
  const history = panel(document, '呈现记录', 'history')
  left.append(incoming.node, reading.node, history.node)

  const center = el(document, 'section', { className: 'sheet-column', attrs: { 'aria-label': '校样浏览区' } })
  const toolbar = el(document, 'div', { className: 'sheet-toolbar' })
  const filter = select(document, 'filter', [['all', '全部'], ...Object.entries(tags)])
  toolbar.append(
    labelled(document, '审读范围', filter),
    action(document, 'save-position', '保存阅读位置'),
    action(document, 'take-quote', '暂存选中引文'),
    action(document, 'scope-report', '交接抽样'),
    action(document, 'overflow-report', '查找溢出')
  )
  const scrollFrame = el(document, 'div', {
    className: 'proof-frame',
    attrs: { tabindex: 0, 'aria-label': '校样滚动窗', 'data-frame': '' }
  })
  const surface = el(document, 'div', { className: 'proof-sheet', attrs: { 'data-surface': '' } })
  scrollFrame.append(surface)
  center.append(toolbar, scrollFrame)

  const right = el(document, 'aside', { className: 'measure-column' })
  const measurements = panel(document, '更新实验记录', 'report')
  const decision = panel(document, '交印工作台', 'delivery')
  const comparison = panel(document, '双策略对照', 'compare')
  right.append(measurements.node, comparison.node, decision.node)

  const notices = el(document, 'output', {
    className: 'notices', attrs: { role: 'status', 'data-notice': '' }
  })
  workspace.append(left, center, right)
  root.replaceChildren(header, workspace, notices)
  return {
    root, document, toolbar, version, updateMode, filter, scrollFrame, surface,
    inbox: incoming.content,
    reading: reading.content,
    history: history.content,
    measurements: measurements.content,
    decision: decision.content,
    comparison: comparison.content,
    notices
  }
}
