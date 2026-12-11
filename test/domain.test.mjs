import assert from 'node:assert/strict'
import test from 'node:test'
import { baseEdition, rapidRevisions, revisions } from '../samples/tidal.mjs'
import { findCard, printText, readEdition } from '../src/manuscript/edition.mjs'
import { editionDelta, prepareRevision } from '../src/manuscript/revision.mjs'
import { reviewRoutes, transcription } from '../src/delivery/documents.mjs'
import { readerDifferences } from '../src/reader/controls.mjs'
import { compareReports } from '../src/measure/compare.mjs'
import { ReaderDesk } from '../src/reader/desk.mjs'

const opening = readEdition(baseEdition)
const byId = Object.fromEntries(revisions.map(batch => [batch.id, batch]))

test('opening manuscript validates and normalizes the intended set of lanes and tables', () => {
  assert.equal(opening.lanes.length, 3)
  assert.equal(opening.lanes.flatMap(lane => lane.cards).length, 12)
  assert.equal(findCard(opening, 'stations').card.table.rows.length, 5)
  assert.match(printText(findCard(opening, 'coordinates').card), /三号标尺/)
})

test('all independent incoming revisions can be prepared against the opening draft', () => {
  for (const batch of revisions) {
    const next = prepareRevision(opening, batch)
    assert.equal(next.revision, batch.id)
    assert.equal(next.id, opening.id)
  }
  assert.equal(opening.revision, 'opening')
  assert.equal(findCard(opening, 'mud-mark').lane.id, 'foreshore')
})

test('a chained receipt must have the indicated base', () => {
  assert.throws(() => prepareRevision(opening, rapidRevisions[1]), /基版/)
  const trial = prepareRevision(opening, rapidRevisions[0])
  const release = prepareRevision(trial, rapidRevisions[1])
  assert.equal(release.revision, 'copy-release')
  assert.equal(findCard(release, 'coordinates').card.tone, 'brass')
})

test('transfers, additions and removals are represented in the logical change inventory', () => {
  const moved = prepareRevision(opening, byId['move-plate'])
  const transfer = editionDelta(opening, moved).find(change => change.kind === 'transferred')
  assert.deepEqual([transfer.id, transfer.from, transfer.to], ['mud-mark', 'foreshore', 'crossings'])
  const swapped = prepareRevision(opening, byId['swap-plate'])
  const change = editionDelta(opening, swapped)
  assert.ok(change.some(value => value.kind === 'removed' && value.id === 'mud-mark'))
  assert.ok(change.some(value => value.kind === 'added' && value.id === 'sand-glint'))
})

test('revisions reject invalid order and duplicate manuscript identity', () => {
  const invalid = structuredClone(byId['lane-order'])
  invalid.ops[0].order[0] = invalid.ops[0].order[1]
  assert.throws(() => prepareRevision(opening, invalid), /重复/)
  const duplicate = structuredClone(opening)
  duplicate.lanes[1].cards[0].id = duplicate.lanes[0].cards[0].id
  assert.throws(() => readEdition(duplicate), /卡片 重复/)
})

test('review routing groups records and transcription emits quoted tabular cells', () => {
  const entries = [
    { id: 'first', title: '首件', lane: 'lane', laneTitle: '栏目', slot: 2, filedAt: 'opening' },
    { id: 'second', title: '次件', lane: 'lane', laneTitle: '栏目', slot: 4, filedAt: 'opening' }
  ]
  assert.deepEqual(reviewRoutes({ review: new Map(entries.map(item => [item.id, item])) })[0]
    .items.map(item => item.position), [3, 5])
  const draft = structuredClone(opening)
  findCard(draft, 'stations').card.table.rows[0].cells.note = '逗号,引号"'
  const extract = transcription(draft, 'stations')
  assert.equal(extract.rows[0][0], '站位')
  assert.match(extract.csv, /"逗号,引号"""/)
})

test('reader state differences separate native focus, note and table losses', () => {
  const before = {
    position: { card: 'stations', top: 30 },
    controls: { stations: { note: 'draft', read: false, rows: ['pier'], tableLeft: 90 } },
    focus: { id: 'stations', field: 'note', start: 0, end: 3 },
    selection: null
  }
  const after = structuredClone(before)
  after.controls.stations.note = ''
  after.controls.stations.tableLeft = 0
  after.focus.end = 0
  assert.deepEqual(readerDifferences(before, after), {
    draftLosses: ['stations'], readLosses: [], tableLosses: ['stations'], focusLost: true,
    selectionLost: false, anchorChanged: false, scrollDelta: 0
  })
})

test('comparison measures direct mutations and uses immediate write time as a tie-breaker', () => {
  const report = (mode, cost, writeMs) => ({
    mode,
    measurements: { mutations: { added: cost, removed: 0, attributes: 0, text: 0 }, writeMs }
  })
  assert.equal(compareReports(report('incremental', 2, 3), report('rebuild', 6, 1)).mode, 'incremental')
  assert.equal(compareReports(report('incremental', 2, 3), report('rebuild', 2, 1)).mode, 'rebuild')
})

test('review dispatch follows a transferred card while keeping the original source lane', () => {
  const opening = readEdition(baseEdition)
  const desk = new ReaderDesk({ edition: opening }, () => {})
  desk.addReview('mud-mark')

  const moved = prepareRevision(opening, byId['move-plate'])
  desk.reconcile(moved)

  const routes = reviewRoutes(desk)
  assert.equal(routes.length, 1)
  assert.equal(routes[0].lane, 'crossings')
  const route = routes[0].items[0]
  assert.equal(route.id, 'mud-mark')
  assert.equal(route.position, 2)
  assert.equal(route.originLane, 'foreshore')
  assert.equal(route.relocated, true)
  assert.equal(route.filedAt, 'opening')

  // 再次标记同一展签不会产生新派单。
  assert.equal(desk.addReview('mud-mark'), desk.review.get('mud-mark'))
  assert.equal(desk.review.size, 1)
})

test('repeated transfers keep a single dispatch per card and track the newest placement', () => {
  const opening = readEdition(baseEdition)
  const desk = new ReaderDesk({ edition: opening }, () => {})
  desk.addReview('mud-mark')

  const first = prepareRevision(opening, byId['move-plate'])
  desk.reconcile(first)
  const second = prepareRevision(first, byId['move-plate-again'])
  desk.reconcile(second)

  assert.equal(desk.review.size, 1)
  const routes = reviewRoutes(desk)
  assert.deepEqual(routes.map(route => route.lane), ['pressroom'])
  const item = routes[0].items[0]
  assert.equal(item.position, 1)
  assert.equal(item.originLane, 'foreshore')
  assert.equal(item.relocated, true)
})

test('reconcile closes dispatches for withdrawn cards and leaves survivors editable', () => {
  const opening = readEdition(baseEdition)
  const desk = new ReaderDesk({ edition: opening }, () => {})
  desk.addReview('mud-mark')
  desk.addReview('tide-window')

  const swapped = prepareRevision(opening, byId['swap-plate'])
  desk.reconcile(swapped)

  assert.equal(desk.review.has('mud-mark'), false)
  assert.equal(desk.review.has('tide-window'), true)
  assert.equal(desk.review.get('tide-window').lane, 'foreshore')
})
