import { action, el, formatCount } from '../press/primitives.mjs'
import { modeLabels, notableContinuityLoss } from '../measure/compare.mjs'
import { evidenceDetails } from './evidence-panel.mjs'

function metric(document, key, label, value, unit = '') {
  const item = el(document, 'div', { className: 'metric', attrs: { 'data-metric': key } })
  item.append(
    el(document, 'dt', { text: label }),
    el(document, 'dd', { text: formatCount(value) + (unit ? ' ' + unit : '') })
  )
  return item
}

function section(document, title) {
  const outer = el(document, 'section', { className: 'metric-section' })
  outer.append(el(document, 'h3', { text: title }))
  return outer
}

function metrics(document, values) {
  const list = el(document, 'dl', { className: 'metrics' })
  for (const entry of values) list.append(metric(document, ...entry))
  return list
}

function timingSection(document, sample) {
  const group = section(document, '浏览器写入与采帧')
  group.append(metrics(document, [
    ['write', '同步写入', sample.writeMs, 'ms'],
    ['first', '首帧取样', sample.firstMs, 'ms'],
    ['duration', '观察窗口', sample.observedMs, 'ms'],
    ['frames', '更新后帧数', sample.marks.length - 1],
    ['extent', '纵向变化', sample.movement.extentDelta, 'px'],
    ['shift', '最大卡位变化', sample.movement.largestShift, 'px']
  ]))
  const pulses = el(document, 'ol', { className: 'pulse-list', attrs: { 'data-pulses': '' } })
  for (const [index, pulse] of sample.marks.entries()) {
    pulses.append(el(document, 'li', {
      text: (index === 0 ? '更新前' : '帧 ' + index) + ' · 高度 ' +
        pulse.extent + ' px · 动画 ' + pulse.activeAnimations,
      attrs: { 'data-pulse': index }
    }))
  }
  group.append(pulses)
  return group
}

function mutationSection(document, mutations) {
  const group = section(document, 'DOM 观察')
  group.append(metrics(document, [
    ['records', '变更记录', mutations.records],
    ['added', '新增节点', mutations.added],
    ['removed', '移除节点', mutations.removed],
    ['text', '文字记录', mutations.text],
    ['attributes', '属性记录', mutations.attributes],
    ['deliveries', '观察送达', mutations.deliveries]
  ]))
  if (mutations.regions.length) {
    const list = el(document, 'ul', { className: 'region-metrics' })
    for (const region of mutations.regions) {
      list.append(el(document, 'li', {
        text: region.region + ' · +' + region.added + ' / −' + region.removed,
        attrs: { 'data-region': region.region }
      }))
    }
    group.append(list)
  }
  return group
}

function continuitySection(document, changes) {
  const group = section(document, '编校连续性')
  group.append(el(document, 'p', {
    className: notableContinuityLoss(changes) ? 'state warning' : 'state',
    text: notableContinuityLoss(changes) ? '检测到状态变化' : '未检测到状态丢失'
  }))
  group.append(metrics(document, [
    ['notes', '旁注丢失', changes.draftLosses.length],
    ['read', '已读丢失', changes.readLosses.length],
    ['table', '表内状态丢失', changes.tableLosses.length],
    ['focus', '焦点变化', changes.focusLost ? 1 : 0],
    ['select', '选区丢失', changes.selectionLost ? 1 : 0],
    ['scroll', '滚动改变量', changes.scrollDelta, 'px']
  ]))
  for (const ids of [changes.draftLosses, changes.readLosses, changes.tableLosses]) {
    if (ids.length) group.append(el(document, 'p', { className: 'muted', text: ids.join(' · ') }))
  }
  return group
}

export function showReport(ui, report) {
  const document = ui.document
  if (!report) {
    ui.measurements.replaceChildren(el(document, 'p', {
      className: 'muted',
      text: '选择一份来稿，比较当前稿件更新后的 DOM、帧与编校状态。'
    }))
    return
  }
  const header = el(document, 'div', { className: 'report-title' })
  header.append(
    el(document, 'strong', { text: modeLabels[report.mode] }),
    el(document, 'span', {
      text: report.from + ' → ' + report.to,
      attrs: { 'data-report-versions': '' }
    })
  )
  ui.measurements.replaceChildren(header,
    timingSection(document, report.measurements),
    mutationSection(document, report.measurements.mutations),
    continuitySection(document, report.continuity.changes),
    evidenceDetails(document, report))
}

function compareSide(document, report) {
  const pane = section(document, modeLabels[report.mode])
  const { measurements, continuity } = report
  pane.setAttribute('data-side', report.mode)
  pane.append(
    el(document, 'p', { text: report.from + ' → ' + report.to, className: 'muted' }),
    metrics(document, [
      ['writes', '节点增减', measurements.mutations.added + measurements.mutations.removed],
      ['notes', '旁注丢失', continuity.changes.draftLosses.length],
      ['time', '同步写入', measurements.writeMs, 'ms']
    ])
  )
  return pane
}

export function showComparison(ui, comparison) {
  const document = ui.document
  if (!comparison) {
    ui.comparison.replaceChildren(el(document, 'p', {
      className: 'muted', text: '来稿架提供局部更新与整页重建的连续试跑。'
    }))
    return
  }
  const header = el(document, 'div', {
    className: 'recommendation',
    attrs: { 'data-recommendation': comparison.mode }
  })
  header.append(
    el(document, 'strong', { text: '建议 ' + modeLabels[comparison.mode] }),
    el(document, 'p', { text: comparison.basis }),
    action(document, 'download-comparison', '下载对照记录', 'button small quiet')
  )
  ui.comparison.replaceChildren(header,
    compareSide(document, comparison.first), compareSide(document, comparison.second))
}
