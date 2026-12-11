import http from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const types = new Map([
  ['.html', 'text/html;charset=utf-8'],
  ['.mjs', 'text/javascript;charset=utf-8'],
  ['.css', 'text/css;charset=utf-8'],
  ['.json', 'application/json;charset=utf-8']
])

export function serve(root, port = 0) {
  const boundary = resolve(root)
  const server = http.createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
      const file = resolve(boundary, '.' + (path === '/' ? '/index.html' : path))
      const rel = file.slice(boundary.length + sep.length).split(sep).join('/')
      const visible = /^(?:index\.html|style\.css|manifest\.json|(?:src|samples)\/[a-z0-9/.-]+\.mjs)$/
      if (!file.startsWith(boundary + sep) || !visible.test(rel)) throw new Error()
      const information = statSync(file)
      if (!information.isFile()) throw new Error()
      response.writeHead(200, {
        'Content-Type': types.get(extname(file)) ?? 'application/octet-stream',
        'Content-Length': information.size,
        'Cache-Control': 'no-store'
      })
      if (request.method === 'HEAD') response.end()
      else {
        const stream = createReadStream(file)
        stream.on('error', () => response.destroy())
        stream.pipe(response)
      }
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain;charset=utf-8' }).end('找不到本地资源')
    }
  })
  return new Promise((accept, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => accept({
      url: 'http://127.0.0.1:' + server.address().port + '/',
      close: () => new Promise(done => server.close(done))
    }))
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL(process.argv.includes('--dist') ? '../dist/' : '../', import.meta.url))
  const { url } = await serve(root, Number(process.env.PORT || 4173))
  console.log('DomReconcilePress ' + url)
}
