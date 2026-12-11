import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium, eventually } from './chromium.mjs'

test('built workbench exercises native input, mutation observation, layout, and normal delivery', {
  timeout: 45000
}, async t => {
  const browser = await chromium({ output: true })
  t.after(() => browser.close())
  const page = await browser.open()
  const run = expression => page.evaluate(expression)
  t.diagnostic(browser.version.product)

  assert.deepEqual(await run(`[
    document.querySelectorAll('[data-lane]').length,
    document.querySelectorAll('[data-card]').length,
    new URL(location.href).hostname,
    typeof MutationObserver,
    document.querySelector('[data-frame]').clientHeight > 300
  ]`), [3, 12, '127.0.0.1', 'function', true])

  await run(`document.querySelector('[data-card="credits"] [data-note]').focus()`)
  await page.call('Input.insertText', { text: '核对材料出处' })
  await run(`document.querySelector('[data-revision="quote-copy"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'quote-copy'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))
  assert.equal(await run(`document.querySelector('[data-card="credits"] [data-note]').value`),
    '核对材料出处')
  assert.match(await run(`document.querySelector('[data-card="coordinates"] [data-copy]').textContent`),
    /四号标尺/)
  // 局部更新就地刷新展签正文：旧正文节点逐条移入离屏片段（本卡两条移除记录），
  // 再一次装入新正文与保留的编校控件（一条新增记录），控件节点身份不变故旁注值得以保留。
  assert.equal(await run(`document.querySelector('[data-metric="records"] dd').textContent`), '3')

  await run(`document.querySelector('[data-action="verify-press"]').click()`)
  assert.match(await run(`document.querySelector('[data-result="approval"]').textContent`), /可交印/)
  await run(`document.querySelector('[data-action="reset"]').click()
    document.querySelector('[data-field="mode"]').value = 'rebuild'
    document.querySelector('[data-revision="quote-copy"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'quote-copy'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))
  assert.equal(await run(`document.querySelector('[data-metric="added"] dd').textContent`), '4')
  assert.match(await run(`document.querySelector('[data-pane="report"]').textContent`), /整页重建/)
  assert.equal(await run(`document.querySelector('[data-card="credits"] [data-note]').value`), '')
})

test('incremental transfer keeps editorial state and routes the review dispatch to the new lane', {
  timeout: 45000
}, async t => {
  const browser = await chromium({ output: true })
  t.after(() => browser.close())
  const page = await browser.open()
  const run = expression => page.evaluate(expression)

  // 在泥面印记写旁注、勾已读，并标记复核。
  await run(`document.querySelector('[data-card="mud-mark"] [data-note]').focus()`)
  await page.call('Input.insertText', { text: '交接泥面边界线' })
  await run(`
    const mark = document.querySelector('[data-card="mud-mark"]')
    mark.querySelector('[data-read]').click()
    mark.querySelector('[data-action="mark-review"]').click()
  `)
  // 旁注输入框保持焦点，记录光标应在文字末尾。
  const cursorBefore = await run(`(() => {
    const note = document.querySelector('[data-card="mud-mark"] [data-note]')
    return { active: document.activeElement === note, end: note.selectionEnd }
  })()`)
  assert.deepEqual(cursorBefore, { active: true, end: 7 })

  // 另一张展签的旁注继续可编辑，不应被移区波及。
  await run(`document.querySelector('[data-card="tide-window"] [data-note]')
    .value = '邻栏旁注保留'`)

  // 局部更新应用「展件移区」。
  await run(`document.querySelector('[data-revision="move-plate"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'move-plate'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))

  // 展签出现在交界断面，且是同一个 DOM 节点接续过来的。
  assert.equal(await run(`document.querySelector(
    '[data-lane="crossings"] [data-card="mud-mark"]') !== null`), true)
  assert.equal(await run(`document.querySelector(
    '[data-lane="foreshore"] [data-card="mud-mark"]')`), null)

  // 旁注、已读状态接续，焦点与光标仍停在旁注末尾。
  const carried = await run(`(() => {
    const mark = document.querySelector('[data-card="mud-mark"]')
    const note = mark.querySelector('[data-note]')
    return {
      note: note.value,
      read: mark.querySelector('[data-read]').checked,
      active: document.activeElement === note,
      cursor: note.selectionEnd
    }
  })()`)
  assert.deepEqual(carried, { note: '交接泥面边界线', read: true, active: true, cursor: 7 })

  // 别的展签旁注仍在、仍可编辑。
  assert.equal(await run(`document.querySelector(
    '[data-card="tide-window"] [data-note]').value`), '邻栏旁注保留')

  // 待复核派单归入新栏目，并保留原派单出处；近岸记录下不再列出。
  const routing = await run(`(() => {
    const groups = Array.from(document.querySelectorAll('[data-route]'))
    return groups.map(group => ({
      lane: group.dataset.route,
      text: group.textContent
    }))
  })()`)
  assert.deepEqual(routing.map(group => group.lane), ['crossings'])
  assert.match(routing[0].text, /泥面印记/)
  assert.match(routing[0].text, /原派单于「近岸记录」/)

  // 第二次移区：派单仍只此一张，跟随到上墙准备，出处仍是最初的近岸记录。
  await run(`document.querySelector('[data-revision="move-plate-again"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'move-plate-again'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))
  const secondRouting = await run(`Array.from(document.querySelectorAll('[data-route]'))
    .map(group => ({ lane: group.dataset.route, text: group.textContent }))`)
  assert.deepEqual(secondRouting.map(group => group.lane), ['pressroom'])
  assert.equal(secondRouting.length, 1)
  assert.match(secondRouting[0].text, /原派单于「近岸记录」/)
  assert.equal(await run(`document.querySelector(
    '[data-lane="pressroom"] [data-card="mud-mark"] [data-note]').value`), '交接泥面边界线')

  // 定位按钮仍能把展签滚入视野。
  await run(`document.querySelector('[data-action="locate-review"]').click()`)
  assert.equal(await run(`document.querySelector('[data-card="mud-mark"]').getBoundingClientRect().height > 0`), true)
})

test('content refresh migrates table re-read checks by row id even when rows are reordered', {
  timeout: 45000
}, async t => {
  const browser = await chromium({ output: true })
  t.after(() => browser.close())
  const page = await browser.open()
  const run = expression => page.evaluate(expression)

  await run(`(() => {
    const card = document.querySelector('[data-card="stations"]')
    card.querySelector('[data-row-check="pier"]').click()
    card.querySelector('[data-row-check="reed"]').click()
    card.querySelector('[data-note]').value = '表格旁注'
  })()`)

  await run(`document.querySelector('[data-revision="table-correction"] [data-action="apply"]').click()`)
  await eventually(() => run(`document.querySelector('[data-current]').dataset.revisionId === 'table-correction'
    && document.querySelector('[data-current]').dataset.busy === 'false'`))

  const carried = await run(`(() => {
    const card = document.querySelector('[data-card="stations"]')
    return {
      rows: Array.from(card.querySelectorAll('[data-row-check]:checked'), item => item.dataset.rowCheck),
      note: card.querySelector('[data-note]').value
    }
  })()`)
  assert.deepEqual(carried.rows.sort(), ['pier', 'reed'])
  assert.equal(carried.note, '表格旁注')
})
