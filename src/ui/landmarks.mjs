import { action, el, tags } from '../press/primitives.mjs'
import { readingPosition } from '../reader/selection.mjs'

function landmarkItem(document, lane, filter) {
  const count = filter === 'all' ? lane.cards.length : lane.cards.filter(card => card.tag === filter).length
  const button = action(document, 'lane-jump', lane.title, 'button quiet small', {
    'data-item': lane.id,
    'aria-label': lane.title + '，' + count + ' 张展签'
  })
  button.disabled = count === 0
  const number = el(document, 'span', { className: 'landmark-count', text: count })
  button.append(number)
  return button
}

function labelFor(board, position) {
  const title = position.card ? board.card(position.card)?.querySelector('h3').textContent : null
  const width = position.width + ' px'
  if (!title) return width + ' · 当前没有可读展签'
  return width + ' · ' + title
}

export class Landmarks {
  constructor(ui, board) {
    this.ui = ui
    this.board = board
    this.framePending = false
    this.mount()
    const browser = ui.document.defaultView
    this.onPosition = () => {
      if (this.framePending) return
      this.framePending = true
      browser.requestAnimationFrame(() => {
        this.framePending = false
        this.showPosition()
      })
    }
    board.frame.addEventListener('scroll', this.onPosition, { passive: true })
    this.resizes = new browser.ResizeObserver(this.onPosition)
    this.resizes.observe(board.frame)
  }

  mount() {
    const document = this.ui.document
    this.bar = el(document, 'div', { className: 'landmark-bar' })
    this.links = el(document, 'nav', { attrs: { 'aria-label': '展板栏目' } })
    this.where = el(document, 'output', { className: 'where', attrs: { 'data-position': '' } })
    this.bar.append(this.links, this.where)
    this.ui.scrollFrame.after(this.bar)
  }

  refresh() {
    const { board } = this
    const filter = board.filter
    this.links.setAttribute('aria-label', '展板栏目 · ' + (tags[filter] ?? '全部'))
    this.links.replaceChildren(...board.edition.lanes.map(lane =>
      landmarkItem(this.ui.document, lane, filter)
    ))
    this.showPosition()
  }

  showPosition() {
    const position = readingPosition(this.board)
    this.where.textContent = labelFor(this.board, position)
    this.where.dataset.cardPosition = position.card ?? ''
    const current = position.card ?
      this.board.card(position.card)?.closest('[data-lane]').dataset.lane : null
    for (const button of this.links.children) {
      if (button.dataset.item === current) button.setAttribute('aria-current', 'location')
      else button.removeAttribute('aria-current')
    }
  }

  goTo(id) {
    const list = this.board.lane(id)
    const target = list?.querySelector('[data-card]:not([hidden])')
    const landed = this.board.goTo(target)
    this.showPosition()
    return landed
  }
}
