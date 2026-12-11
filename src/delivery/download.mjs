const jsonMedia = 'application/json;charset=utf-8'
const csvMedia = 'text/csv;charset=utf-8'

function options(kind, value) {
  if (kind === 'csv') {
    return {
      contents: ['\uFEFF', value],
      format: csvMedia,
      suffix: 'csv'
    }
  }
  return {
    contents: [JSON.stringify(value, null, 2), '\n'],
    format: jsonMedia,
    suffix: 'json'
  }
}

export function saveDocument(document, label, kind, value) {
  const { contents, format, suffix } = options(kind, value)
  const browser = document.defaultView
  const blob = new browser.Blob(contents, { type: format })
  const url = browser.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = label + '.' + suffix
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  browser.setTimeout(() => browser.URL.revokeObjectURL(url), 1200)
}
