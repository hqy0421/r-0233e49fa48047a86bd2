import { createHash } from 'node:crypto'
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'dist')
const manifest = []
const paths = ['index.html', 'style.css', 'src', 'samples']

async function inventory(at) {
  const info = await readdir(join(root, at), { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOTDIR') return null
    throw error
  })
  if (info) {
    for (const child of info) {
      if (child.isDirectory() || child.isFile()) await inventory(at + '/' + child.name)
    }
    return
  }
  const bytes = await readFile(join(root, at))
  manifest.push({ path: at, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
}

for (const path of paths) await inventory(path)
await mkdir(output, { recursive: true })
for (const path of paths) await cp(join(root, path), join(output, path), { recursive: true })
manifest.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
await writeFile(join(output, 'manifest.json'), JSON.stringify({ files: manifest }, null, 2) + '\n')
console.log('Built ' + manifest.length + ' files, ' +
  manifest.reduce((sum, item) => sum + item.bytes, 0) + ' bytes into dist/')
