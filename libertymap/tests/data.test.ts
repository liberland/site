import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { checkSnapshot } from '../src/validate'
import { Observation, Reform } from '../src/schema'

const read = (p: string) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'))
const snapshot = () => ({
  sources: read('sources.json'), indicators: read('indicators.json'), observations: read('observations.json'),
  layers: read('layers.json'), footprint: read('footprint.json'), reform: read('reforms/cze-building-permit.json'),
  topo: read('world-110m.topo.json'), manifest: read('snapshot-manifest.json'),
})

describe('data snapshot', () => {
  it('passes schema and integrity validation', () => {
    expect(checkSnapshot(snapshot())).toEqual([])
  })

  it('has verified CZE and SRB values in at least two layers, with WGI intervals', () => {
    const s = snapshot()
    const obs = s.observations.observations as Observation[]
    const wgi = obs.filter((o) => o.indicatorId === 'wgi-rl' && o.year === 2025)
    expect(wgi.map((o) => o.iso3).sort()).toEqual(['CZE', 'SRB'])
    for (const o of wgi) expect(o.ci90!.lower).toBeLessThan(o.ci90!.upper)
  })

  it('flags the latest IMF year as an estimate, never as an observation', () => {
    const obs = snapshot().observations.observations as Observation[]
    const imf2025 = obs.filter((o) => o.indicatorId.startsWith('fm-') && o.year === 2025)
    expect(imf2025.length).toBeGreaterThan(0)
    for (const o of imf2025) expect(o.status).toBe('estimate')
  })

  it('rejects a missing value stored as zero-with-missing status, or a value outside its interval', () => {
    const base = { iso3: 'CZE', indicatorId: 'wgi-rl', year: 2025, sourceUrl: 'https://example.org' }
    expect(Observation.safeParse({ ...base, value: 0, ci90: null, status: 'missing' }).success).toBe(false)
    expect(Observation.safeParse({ ...base, value: null, ci90: null, status: 'observed' }).success).toBe(false)
    expect(Observation.safeParse({ ...base, value: 90, ci90: { lower: 10, upper: 20 }, status: 'observed' }).success).toBe(false)
    expect(Observation.safeParse({ ...base, value: null, ci90: null, status: 'missing' }).success).toBe(true)
  })

  it('detects broken references and a pilot country without data', () => {
    const s = snapshot()
    s.layers.layers[0].primaryIndicator = 'nope'
    s.observations.observations = (s.observations.observations as Observation[]).filter((o) => o.iso3 !== 'SRB')
    const issues = checkSnapshot(s)
    expect(issues.some((i) => i.includes('unknown primary indicator'))).toBe(true)
    expect(issues.some((i) => i.startsWith('SRB'))).toBe(true)
  })

  it('requires a source for every verified calculator input', () => {
    const r = read('reforms/cze-building-permit.json')
    r.inputs[0].sourceUrl = undefined
    expect(Reform.safeParse(r).success).toBe(false)
  })
})
