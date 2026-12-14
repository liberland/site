// Serves dist/ under /libertymap/ the way GitHub Pages serves a project site, to verify sub-path builds locally.
//   npm run build && npm run serve   →  http://localhost:4173/libertymap/
// Like Pages: /libertymap redirects to /libertymap/, unknown paths are 404 (no SPA rewrite — routing is in the hash).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = '/libertymap/'
const ROOT = fileURLToPath(new URL('../dist/', import.meta.url))
const PORT = Number(process.env.PORT ?? 4173)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.txt': 'text/plain' }

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (url.pathname === BASE.slice(0, -1)) { res.writeHead(301, { location: BASE + url.search }); return res.end() }
  if (!url.pathname.startsWith(BASE)) { res.writeHead(404); return res.end('Not found (outside /libertymap/)') }
  let rel = decodeURIComponent(url.pathname.slice(BASE.length)) || 'index.html'
  if (rel.endsWith('/')) rel += 'index.html'
  const file = normalize(join(ROOT, rel))
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
  try {
    if (!(await stat(file)).isFile()) throw new Error()
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(await readFile(file))
  } catch {
    res.writeHead(404); res.end('Not found')
  }
}).listen(PORT, () => console.log(`LibertyMap: http://localhost:${PORT}${BASE}`))
