export const tags = Object.freeze({
  writing: '文字',
  field: '现场',
  figures: '图表'
})

export function el(document, tag, options = {}) {
  const node = document.createElement(tag)
  if (options.className) node.className = options.className
  if (options.text !== undefined) node.textContent = options.text
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value !== undefined && value !== null) node.setAttribute(name, String(value))
  }
  return node
}

export function action(document, key, label, className = 'button quiet', attributes = {}) {
  return el(document, 'button', {
    text: label,
    className,
    attrs: { type: 'button', 'data-action': key, ...attributes }
  })
}

export function renderRuns(document, runs) {
  const paragraph = el(document, 'p', { className: 'card-copy', attrs: { 'data-copy': '' } })
  for (const [index, run] of runs.entries()) {
    const tag = run.style === 'plain' ? 'span' : run.style
    paragraph.append(el(document, tag, { text: run.text, attrs: { 'data-run': index } }))
  }
  return paragraph
}

export function formatCount(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(value)
}
