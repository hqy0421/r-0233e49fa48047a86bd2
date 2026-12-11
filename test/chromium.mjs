import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { once } from 'node:events'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout } from 'node:timers/promises'
import { serve } from '../tools/serve.mjs'

const source = fileURLToPath(new URL('../', import.meta.url))
const cache = join(source, '.cache')

function browserPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome'
  ]
  const found = candidates.find(existsSync)
  if (!found) throw new Error('Set CHROMIUM_PATH to a local Chromium executable')
  return found
}

export async function eventually(callback, timeout = 5000) {
  const end = Date.now() + timeout
  let lastError
  do {
    try {
      const result = await callback()
      if (result) return result
    } catch (error) {
      lastError = error
    }
    await setTimeout(20)
  } while (Date.now() < end)
  throw new Error('Timed out while waiting for Chromium', { cause: lastError })
}

function connect(url) {
  const socket = new WebSocket(url)
  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    if (!message.id) return
    const item = pending.get(message.id)
    if (!item) return
    pending.delete(message.id)
    if (message.error) item.reject(new Error(JSON.stringify(message.error)))
    else item.resolve(message.result)
  })
  socket.addEventListener('close', () => {
    for (const item of pending.values()) item.reject(new Error('Chromium disconnected'))
    pending.clear()
  })
  const ready = Promise.race([once(socket, 'open'), once(socket, 'error').then(() => {
    throw new Error('Could not open Chromium WebSocket')
  })])
  return {
    close: () => socket.close(),
    async call(method, params = {}) {
      await ready
      const id = ++nextId
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        socket.send(JSON.stringify({ id, method, params }))
      })
    }
  }
}

function pageClient(cdp) {
  return {
    close: cdp.close,
    call: cdp.call,
    async evaluate(expression) {
      const result = await cdp.call('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true
      })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text)
      return result.result.value
    }
  }
}

export async function chromium({ output = false } = {}) {
  await mkdir(cache, { recursive: true })
  const binary = browserPath()
  const site = await serve(output ? join(source, 'dist') : source)
  const profile = await mkdtemp(join(cache, 'chromium-'))
  const child = spawn(binary, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' })
  child.on('error', () => {})
  let browser
  const connections = []
  async function close() {
    if (browser) {
      await Promise.race([browser.call('Browser.close').catch(() => {}), setTimeout(500)])
      browser.close()
    }
    for (const client of connections) client.close()
    if (child.exitCode === null) {
      child.kill()
      await Promise.race([once(child, 'exit').catch(() => {}), setTimeout(600)])
    }
    await site.close()
    const verified = relative(resolve(cache), resolve(profile))
    if (/^chromium-[A-Za-z0-9]+$/.test(verified)) {
      await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 }).catch(() => {})
    }
  }
  try {
    const file = (await eventually(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8'))).trim()
    const [port, wsPath] = file.split(/\r?\n/)
    browser = connect('ws://127.0.0.1:' + port + wsPath)
    const version = await browser.call('Browser.getVersion')
    return {
      version,
      binary,
      url: site.url,
      close,
      async open(width = 1460, height = 980) {
        const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank' })
        const target = await eventually(async () => {
          const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
          return list.find(item => item.id === targetId)
        })
        const page = pageClient(connect(target.webSocketDebuggerUrl))
        connections.push(page)
        await page.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
        await page.call('Page.enable')
        await page.call('Page.navigate', { url: site.url })
        await eventually(() => page.evaluate('document.querySelectorAll("[data-card]").length > 0'))
        page.dispose = () => browser.call('Target.closeTarget', { targetId })
        return page
      }
    }
  } catch (error) {
    await close()
    throw error
  }
}
