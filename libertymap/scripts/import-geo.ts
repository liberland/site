// Builds src/data/world-110m.topo.json from Natural Earth Admin 0 (1:110m, public domain).
// Keeps only a stable ISO3 id and an English name per feature; quantised TopoJSON keeps the bundle small.
// Run: npm run import:geo
import { createHash } from 'node:crypto'
import { writeFileSync, readFileSync } from 'node:fs'
import { topology } from 'topojson-server'

const URL_NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson'
const r = await fetch(URL_NE, { headers: { 'user-agent': 'libertymap-importer/0.1' } })
if (!r.ok) throw new Error(`${r.status} ${URL_NE}`)
const body = await r.text()
type F = { type: 'Feature'; properties: Record<string, string | number>; geometry: unknown }
const gj = JSON.parse(body) as { features: F[] }

// ISO_A3 is "-99" for a few features (e.g. France, Norway, Kosovo in some releases); fall back to ISO_A3_EH / ADM0_A3.
function iso3(p: Record<string, string | number>): string {
  for (const k of ['ISO_A3', 'ISO_A3_EH', 'ADM0_A3']) {
    const v = String(p[k] ?? '')
    if (/^[A-Z]{3}$/.test(v)) return v
  }
  throw new Error(`No ISO3 for ${p.NAME}`)
}
// Short English names used across the app (Natural Earth's NAME_EN keeps some long forms).
const NAME_OVERRIDES: Record<string, string> = { CZE: 'Czechia' }
const features = gj.features
  .filter((f) => f.properties.ADM0_A3 !== 'ATA') // Antarctica: no data, wastes vertical space
  .map((f) => ({ type: 'Feature' as const, id: iso3(f.properties), properties: { name: NAME_OVERRIDES[iso3(f.properties)] ?? String(f.properties.NAME_EN ?? f.properties.NAME) }, geometry: f.geometry }))

const ids = new Set<string>()
for (const f of features) { if (ids.has(f.id)) throw new Error(`Duplicate ISO3 ${f.id}`); ids.add(f.id) }
for (const need of ['CZE', 'SRB']) if (!ids.has(need)) throw new Error(`Pilot country ${need} missing from geometry`)

const topo = topology({ countries: { type: 'FeatureCollection', features } } as never, 1e4)
writeFileSync(new URL('../src/data/world-110m.topo.json', import.meta.url), JSON.stringify(topo))

const mPath = new URL('../src/data/snapshot-manifest.json', import.meta.url)
const m = JSON.parse(readFileSync(mPath, 'utf8'))
m.geometry = { url: URL_NE, sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length, retrievedAt: new Date().toISOString(), features: features.length }
writeFileSync(mPath, JSON.stringify(m, null, 2) + '\n')
console.log(`Wrote ${features.length} country shapes.`)
