import { baseEdition, rapidRevisions, revisions } from '../samples/tidal.mjs'
import { readEdition } from './manuscript/edition.mjs'
import { PressBoard } from './press/board.mjs'
import { ReaderDesk } from './reader/desk.mjs'
import { PressRecorder } from './measure/recorder.mjs'
import { RevisionInbox } from './workflow/inbox.mjs'
import { PressHistory } from './workflow/history.mjs'
import { PressSession } from './workflow/session.mjs'
import { DeliveryDesk } from './ui/delivery-desk.mjs'
import { showHistory, showInbox } from './ui/inbox-panel.mjs'
import { showComparison, showReport } from './ui/measurement-panel.mjs'
import { showReading } from './ui/reading-panel.mjs'
import { workbench } from './ui/workbench.mjs'
import { Landmarks } from './ui/landmarks.mjs'

const backAction = new Set([
  'apply', 'compare', 'stream', 'take-quote', 'save-position', 'scope-report', 'overflow-report'
])

function localStore(window) {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function roleInputs(element) {
  return {
    key: element.dataset.action,
    card: element.closest('[data-card]')?.dataset.card,
    batch: element.closest('[data-revision]')?.dataset.revision,
    id: element.closest('[data-item]')?.dataset.item
  }
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

function createApp(root) {
  const ui = workbench(root)
  const board = new PressBoard(ui.surface, ui.scrollFrame)
  const opening = readEdition(baseEdition)
  const inbox = new RevisionInbox(revisions, rapidRevisions)
  const history = new PressHistory(localStore(ui.document.defaultView))
  const recorder = new PressRecorder(board)
  let busy = false
  let session
  let desk
  let delivery

  const announce = text => {
    ui.notices.textContent = text ?? ''
  }

  function showHeader() {
    ui.version.textContent = session.current.revision +
      (busy ? ' · 正在测量' : ' · 当前校样')
    ui.version.dataset.revisionId = session.current.revision
    ui.version.dataset.busy = String(busy)
    ui.root.querySelector('[data-action="reset"]').disabled = busy
  }

  function showLeft() {
    showHeader()
    showInbox(ui, inbox.list(), inbox.stream().length, busy)
    showHistory(ui, history)
  }

  function showReader() {
    showReading(ui, desk, session.current)
  }

  function refresh() {
    showLeft()
    showReader()
    landmarks.refresh()
    showReport(ui, session.latest)
    showComparison(ui, session.comparison)
    delivery.close()
  }

  session = new PressSession({
    opening, board, inbox, recorder, history,
    busy: active => {
      busy = active
      showLeft()
    },
    onReport: report => {
      refresh()
      announce('已呈现 ' + report.to)
    }
  })

  function newDesk() {
    return new ReaderDesk(board, showReader)
  }

  desk = newDesk()
  board.onReconcile = edition => desk.reconcile(edition)
  const landmarks = new Landmarks(ui, board)
  delivery = new DeliveryDesk(ui, session, board, () => desk, announce)

  async function command({ key, card, batch, id }) {
    switch (key) {
      case 'apply':
        await session.apply(batch, ui.updateMode.value)
        return
      case 'compare':
        await session.compare(batch)
        return
      case 'stream': {
        const results = await session.stream(ui.updateMode.value)
        const failed = results.find(item => item.status === 'rejected')
        if (failed) announce('部分来稿未应用 · ' + errorText(failed.reason))
        return
      }
      case 'reset':
        if (session.reset()) {
          desk = newDesk()
          ui.filter.value = 'all'
          ui.updateMode.value = 'incremental'
          refresh()
          announce('已回到开稿')
        }
        return
      case 'mark-review':
        announce('待复核 · ' + desk.addReview(card).title)
        return
      case 'dismiss-review':
        if (desk.dismissReview(id)) announce('已关闭复核')
        return
      case 'locate-review': {
        const target = desk.locateReview(id)
        if (target) announce('已定位 ' + board.card(target).querySelector('h3').textContent)
        ui.filter.value = board.filter
        return
      }
      case 'approve-card':
        announce('已签核 · ' + desk.sign(card).title)
        return
      case 'save-position': {
        const position = desk.takeBookmark()
        announce(position ? '已保存 · ' + position.title : '此处没有可保存的展签')
        return
      }
      case 'open-position': {
        const result = desk.openBookmark(id)
        const title = result?.card ? board.card(result.card)?.querySelector('h3').textContent : ''
        announce(title ? '已回开 · ' + title : '没有可见书签展签')
        return
      }
      case 'take-quote': {
        const result = desk.takeQuote()
        announce(result ? '已暂存引文' : '请在一张展签正文中选择文字')
        return
      }
      case 'lane-jump':
        if (landmarks.goTo(id)) announce('已定位栏目')
        return
      case 'clear-quote':
        desk.clearQuote()
        announce('已清除引文')
        return
      case 'clear-history':
        history.clear()
        showHistory(ui, history)
        announce('已清除本机呈现记录')
        return
      case 'archive-history':
        delivery.save('呈现记录', 'json', history.entries)
        return
      default:
        delivery.handle(key, id)
    }
  }

  ui.root.addEventListener('mousedown', event => {
    const anchor = event.target.closest('[data-action]')
    if (anchor && backAction.has(anchor.dataset.action)) event.preventDefault()
  })

  ui.root.addEventListener('click', event => {
    const anchor = event.target.closest('[data-action]')
    if (!anchor || anchor.disabled) return
    void command(roleInputs(anchor)).catch(error => announce('未完成 · ' + errorText(error)))
  })

  ui.filter.addEventListener('change', () => {
    board.setFilter(ui.filter.value)
    landmarks.refresh()
    delivery.close()
    announce('已更新审读范围')
  })

  refresh()
  announce('已打开潮汐观测展板')
}

createApp(document.getElementById('workbench'))
