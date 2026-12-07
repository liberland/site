// Záložní lokální server pro prezentaci bez internetu (bez závislostí, jen Node.js ≥ 18).
// Obvykle stačí otevřít offline/ceska-motorova-pila.html dvojklikem; server je pro počítače,
// kde prohlížeč soubory z disku blokuje.   Spuštění:  node offline/serve.mjs   → http://localhost:8080
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'ceska-motorova-pila.html'))
const port = Number(process.env.PORT ?? 8080)
createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(html)
}).listen(port, '127.0.0.1', () => console.log(`Česká motorová pila běží offline na http://localhost:${port}`))
