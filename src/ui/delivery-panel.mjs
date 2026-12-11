import { action, el } from '../press/primitives.mjs'

function toolbar(document) {
  const box = el(document, 'div', { className: 'delivery-tools' })
  box.append(
    action(document, 'verify-press', '交付检查', 'button primary'),
    action(document, 'change-slip', '交付变更单'),
    action(document, 'transcription', '观测表抄录')
  )
  return box
}

function pill(document, text, warning) {
  return el(document, 'span', { className: warning ? 'state warning' : 'state', text })
}

function renderApproval(document, value) {
  const root = el(document, 'section', {
    className: 'delivery-result',
    attrs: { 'data-result': 'approval', 'aria-label': '签样检查结果' }
  })
  const header = el(document, 'header', { className: 'result-header' })
  header.append(pill(document, value.passed ? '可交印' : '须复核', !value.passed),
    el(document, 'span', { className: 'muted', text: value.revision }))
  root.append(header)
  for (const cause of value.causes) {
    root.append(el(document, 'p', {
      className: 'delivery-cause', text: cause.category + ' · ' + cause.text
    }))
  }
  if (value.signoffs.length) {
    const proofs = el(document, 'ul', { className: 'decision-list' })
    for (const proof of value.signoffs) {
      const item = el(document, 'li', { attrs: { 'data-signoff': proof.id } })
      item.append(
        el(document, 'span', { text: proof.title }),
        pill(document, proof.accepted ? '签核有效' : '待撤回', !proof.accepted),
        action(document, 'revoke-signoff', '撤销', 'button small quiet', { 'data-item': proof.id })
      )
      proofs.append(item)
    }
    root.append(proofs)
  }
  root.append(action(document, 'receipt', '下载签样回执'))
  return root
}

const changes = {
  added: '新增',
  shifted: '换位',
  revised: '修订',
  transferred: '移区',
  removed: '撤件'
}

function renderChanges(document, value) {
  const root = el(document, 'section', { className: 'delivery-result', attrs: { 'data-result': 'changes' } })
  root.append(el(document, 'h3', { text: '交付变更单' }))
  if (!value.length) root.append(el(document, 'p', { className: 'muted', text: '当前没有可列展签。' }))
  const rows = el(document, 'ul', { className: 'decision-list' })
  for (const entry of value) {
    rows.append(el(document, 'li', {
      text: (changes[entry.change] ?? entry.change) + ' · ' + entry.title + ' · ' + entry.lane,
      attrs: { 'data-change': entry.id }
    }))
  }
  root.append(rows, action(document, 'download-changes', '下载变更单'))
  return root
}

function renderSample(document, value) {
  const root = el(document, 'section', { className: 'delivery-result', attrs: { 'data-result': 'sample' } })
  root.append(el(document, 'h3', { text: '交接抽样 · ' + value.scope }))
  for (const lane of value.lanes) {
    const group = el(document, 'div', { className: 'sample-lane' })
    group.append(el(document, 'strong', { text: lane.lane }))
    const list = el(document, 'ul', { className: 'decision-list' })
    for (const card of lane.cards) {
      list.append(el(document, 'li', { text: card.title + ' · ' + card.tag, attrs: { 'data-sample': card.id } }))
    }
    group.append(list)
    root.append(group)
  }
  root.append(action(document, 'download-sample', '下载抽样'))
  return root
}

function renderTranscription(document, value) {
  const root = el(document, 'section', { className: 'delivery-result', attrs: { 'data-result': 'transcription' } })
  root.append(
    el(document, 'h3', { text: value.title + ' · 抄录件' }),
    el(document, 'p', { text: '底表 ' + value.revision + ' · ' + (value.rows.length - 1) + ' 行' }),
    el(document, 'p', { text: value.rows[0].join(' / '), attrs: { 'data-csv-head': '' } }),
    action(document, 'download-table', '下载 CSV')
  )
  return root
}

function renderOverflow(document, value) {
  const root = el(document, 'section', { className: 'delivery-result', attrs: { 'data-result': 'overflow' } })
  root.append(el(document, 'h3', { text: '溢出定位 · 窗宽 ' + value.width + ' px' }))
  if (!value.spots.length) {
    root.append(el(document, 'p', { className: 'muted', text: '未找到超出版心的展签。' }))
  }
  const list = el(document, 'ul', { className: 'decision-list' })
  for (const spot of value.spots) {
    const item = el(document, 'li')
    item.append(el(document, 'span', { text: spot.title + ' · ' + spot.pixels + ' px' }),
      action(document, 'locate-overflow', '定位', 'button small quiet', { 'data-item': spot.id }))
    list.append(item)
  }
  root.append(list)
  return root
}

const results = {
  approval: renderApproval,
  changes: renderChanges,
  sample: renderSample,
  transcription: renderTranscription,
  overflow: renderOverflow
}

export function showDelivery(ui, result) {
  const document = ui.document
  const content = result ? results[result.type](document, result.value) : el(document, 'p', {
    text: '检查签核与 DOM 预算，或打开交接材料。',
    className: 'muted'
  })
  ui.decision.replaceChildren(toolbar(document), content)
}
