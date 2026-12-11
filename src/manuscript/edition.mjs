export const cardKinds = Object.freeze(['essay', 'specimen', 'table', 'fold'])
export const tones = Object.freeze(['slate', 'brass', 'indigo'])
export const densities = Object.freeze(['standard', 'compact'])
const identifier = /^[a-z][a-z0-9-]{0,47}$/

function object(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(path + ' 必须是对象')
  }
  return value
}

function list(value, path, maximum, minimum = 0) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    throw new TypeError(path + ' 的条目数量不在范围内')
  }
  return value
}

function field(value, path, maximum, minimum = 0) {
  if (typeof value !== 'string' || value.length < minimum || value.length > maximum) {
    throw new TypeError(path + ' 的文字长度不在范围内')
  }
  return value
}

export function key(value, path) {
  if (typeof value !== 'string' || !identifier.test(value)) {
    throw new TypeError(path + ' 必须是有效标识')
  }
  return value
}

function choice(value, allowed, path) {
  if (!allowed.includes(value)) {
    throw new TypeError(path + ' 的选项不可用')
  }
  return value
}

function unique(values, selector, path) {
  const seen = new Set()
  for (const value of values) {
    const id = selector(value)
    if (seen.has(id)) throw new TypeError(path + ' 重复：' + id)
    seen.add(id)
  }
  return values
}

function readRuns(value, path) {
  return list(value, path, 40, 1).map((run, index) => {
    const location = path + '[' + index + ']'
    object(run, location)
    return {
      text: field(run.text, location + '.text', 1200, 1),
      style: choice(run.style, ['plain', 'em', 'strong'], location + '.style')
    }
  })
}

function readTable(value) {
  object(value, 'table')
  const columns = unique(list(value.columns, 'columns', 12, 2).map(column => {
    object(column, 'column')
    return {
      id: key(column.id, 'column.id'),
      title: field(column.title, 'column.title', 90, 1),
      numeric: column.numeric === true
    }
  }), column => column.id, '列标识')
  const rows = unique(list(value.rows, 'rows', 100).map(row => {
    object(row, 'row')
    const source = object(row.cells, 'row.cells')
    const cells = Object.fromEntries(columns.map(column => [
      column.id, field(source[column.id], 'cell.' + column.id, 300)
    ]))
    return { id: key(row.id, 'row.id'), cells }
  }), row => row.id, '行标识')
  return { columns, rows }
}

function readSpecimen(value) {
  const data = object(value, 'specimen')
  return {
    credit: field(data.credit, 'specimen.credit', 100, 1),
    code: field(data.code, 'specimen.code', 100, 1),
    description: field(data.description, 'specimen.description', 450, 1)
  }
}

function readFold(value) {
  object(value, 'fold')
  return {
    expanded: value.expanded === true,
    rows: list(value.rows, 'fold.rows', 24, 1).map(row => {
      object(row, 'fold.row')
      return {
        caption: field(row.caption, 'fold.caption', 110, 1),
        value: field(row.value, 'fold.value', 220, 1)
      }
    })
  }
}

export function readCard(value) {
  const card = object(value, 'card')
  const kind = choice(card.kind, cardKinds, 'card.kind')
  const result = {
    id: key(card.id, 'card.id'),
    title: field(card.title, 'card.title', 100, 1),
    kind,
    tag: key(card.tag, 'card.tag'),
    tone: choice(card.tone ?? 'slate', tones, 'card.tone'),
    runs: readRuns(card.runs, 'card.runs'),
    stamp: field(card.stamp ?? '', 'card.stamp', 48)
  }
  if (kind === 'table') result.table = readTable(card.table)
  if (kind === 'specimen') result.specimen = readSpecimen(card.specimen)
  if (kind === 'fold') result.fold = readFold(card.fold)
  return result
}

function readLane(value) {
  const lane = object(value, 'lane')
  return {
    id: key(lane.id, 'lane.id'),
    title: field(lane.title, 'lane.title', 100, 1),
    subtitle: field(lane.subtitle, 'lane.subtitle', 180),
    cards: list(lane.cards, 'lane.cards', 60).map(readCard)
  }
}

export function readEdition(value) {
  object(value, 'edition')
  const lanes = unique(list(value.lanes, 'edition.lanes', 12, 1).map(readLane),
    lane => lane.id, '栏目')
  unique(lanes.flatMap(lane => lane.cards), card => card.id, '卡片')
  return {
    id: key(value.id, 'edition.id'),
    revision: key(value.revision, 'edition.revision'),
    title: field(value.title, 'edition.title', 100, 1),
    summary: field(value.summary, 'edition.summary', 250),
    density: choice(value.density, densities, 'edition.density'),
    lanes
  }
}

export function indexCards(edition) {
  const cards = new Map()
  for (const [laneIndex, lane] of edition.lanes.entries()) {
    for (const [cardIndex, card] of lane.cards.entries()) {
      cards.set(card.id, { lane, card, laneIndex, cardIndex })
    }
  }
  return cards
}

export function printText(card) {
  return card.runs.map(run => run.text).join('')
}

export function findLane(edition, id) {
  const lane = edition.lanes.find(item => item.id === id)
  if (!lane) throw new RangeError('未找到栏目：' + id)
  return lane
}

export function findCard(edition, id) {
  const found = indexCards(edition).get(id)
  if (!found) throw new RangeError('未找到展签：' + id)
  return found
}
