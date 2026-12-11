import { action, el } from '../press/primitives.mjs'
import { reportConditions } from '../measure/environment.mjs'

function namedValue(document, label, value, attrs = {}) {
  const row = el(document, 'div', { className: 'evidence-value' })
  row.append(
    el(document, 'dt', { text: label }),
    el(document, 'dd', { text: value, attrs })
  )
  return row
}

function size(view) {
  return view.width + ' × ' + view.height + ' px'
}

function facts(document, report) {
  const value = reportConditions(report)
  const notes = el(document, 'dl', { className: 'evidence-facts' })
  const conditions = value.after
  notes.append(
    namedValue(document, '观察前窗口', size(value.before.surface)),
    namedValue(document, '观察后窗口', size(conditions.surface)),
    namedValue(document, '浏览器缩放', conditions.window.deviceScale + ' 倍'),
    namedValue(document, '动画偏好', conditions.browser.motion === 'reduce' ? '减弱动态' : '常规'),
    namedValue(document, '页面状态', conditions.window.visibility),
    namedValue(document, '字体状态', conditions.browser.fonts),
    namedValue(document, '原生观察', conditions.probes.mutation ? 'MutationObserver' : '不可用')
  )
  if (value.changed) notes.append(namedValue(document, '采样变化', '观察窗尺寸在运行中变化'))
  return notes
}

function movedTitles(document, report) {
  const moved = report.measurements.movement.moved
  const root = el(document, 'ul', { className: 'move-list' })
  if (!moved.length) root.append(el(document, 'li', { text: '没有同一展签发生纵向位移。' }))
  for (const item of moved) {
    root.append(el(document, 'li', {
      text: item.id + ' · ' + item.vertical + ' px',
      attrs: { 'data-layout-move': item.id }
    }))
  }
  return root
}

export function evidenceDetails(document, report) {
  const detail = el(document, 'details', { className: 'evidence-details' })
  const summary = el(document, 'summary', { text: '测量条件与位移明细' })
  const form = el(document, 'div', { className: 'evidence-body' })
  form.append(facts(document, report), movedTitles(document, report),
    action(document, 'download-experiment', '下载更新观测', 'button small quiet'))
  detail.append(summary, form)
  return detail
}
