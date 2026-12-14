// Schema + integrity validation of the bundled snapshot. Run: npm run validate:data
// Exits non-zero on the first class of problems found, listing every issue in it.
import { readFileSync } from 'node:fs'
import { checkSnapshot } from '../src/validate.ts'

const read = (p: string) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'))
const issues = checkSnapshot({
  sources: read('sources.json'),
  indicators: read('indicators.json'),
  observations: read('observations.json'),
  layers: read('layers.json'),
  footprint: read('footprint.json'),
  reform: read('reforms/cze-building-permit.json'),
  topo: read('world-110m.topo.json'),
  manifest: read('snapshot-manifest.json'),
})
if (issues.length) {
  console.error(`✗ ${issues.length} data issue(s):\n- ` + issues.join('\n- '))
  process.exit(1)
}
console.log('✓ Snapshot valid: schemas, references, units, intervals, geometry ids and manifest.')
