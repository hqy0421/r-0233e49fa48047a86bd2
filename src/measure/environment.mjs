function supports(browser, name) {
  return typeof browser[name] === 'function'
}

export function browserConditions(board) {
  const browser = board.document.defaultView
  const frame = board.frame
  const style = browser.getComputedStyle(board.surface)
  const fontSet = board.document.fonts
  return {
    surface: {
      width: frame.clientWidth,
      height: frame.clientHeight,
      horizontalGutter: frame.offsetWidth - frame.clientWidth,
      density: board.edition.density,
      filter: board.filter
    },
    window: {
      width: browser.innerWidth,
      height: browser.innerHeight,
      deviceScale: browser.devicePixelRatio,
      visibility: board.document.visibilityState
    },
    browser: {
      agent: browser.navigator.userAgent,
      locale: browser.navigator.language,
      motion: browser.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduce' : 'normal',
      fonts: fontSet?.status ?? 'unknown',
      family: style.fontFamily
    },
    probes: {
      mutation: supports(browser, 'MutationObserver'),
      resize: supports(browser, 'ResizeObserver'),
      frames: supports(browser, 'requestAnimationFrame'),
      animation: typeof board.surface.getAnimations === 'function'
    }
  }
}

function viewportPair(first, second) {
  return first.surface.width === second.surface.width &&
    first.surface.height === second.surface.height
}

export function reportConditions(report) {
  return {
    before: report.conditions.before,
    after: report.conditions.after,
    changed: !viewportPair(report.conditions.before, report.conditions.after)
  }
}

export function measureScope(report) {
  const { measurements } = report
  const areas = measurements.mutations.regions.map(region => region.region)
  return {
    lanes: areas.filter(region => region !== 'surface'),
    coversSurface: areas.includes('surface'),
    observedWidth: measurements.afterLayout.width,
    samples: measurements.marks.length,
    durationMs: measurements.observedMs
  }
}
