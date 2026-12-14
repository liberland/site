import { z } from 'zod'
import { Footprint, Indicator, LAYER_IDS, Layer, Observation, Reform, Source } from './schema.ts'

// Natural Earth gives a few de-facto units their own non-ISO code; they are shown as "No verified data" only.
export const NON_ISO_GEOMETRY_IDS = new Set(['KOS', 'CYN', 'SOL'])

type Raw = Record<string, unknown>
export function checkSnapshot(d: {
  sources: Raw; indicators: Raw; observations: Raw; layers: Raw; footprint: unknown; reform: unknown; topo: Raw; manifest: Raw
}): string[] {
  const issues: string[] = []
  const parse = <T,>(label: string, schema: z.ZodType<T>, v: unknown): T | undefined => {
    const r = schema.safeParse(v)
    if (!r.success) { for (const i of r.error.issues) issues.push(`${label}: ${i.path.join('.')} ${i.message}`); return undefined }
    return r.data
  }
  const sources = parse('sources', z.array(Source), d.sources.sources) ?? []
  const indicators = parse('indicators', z.array(Indicator), d.indicators.indicators) ?? []
  const observations = parse('observations', z.array(Observation), d.observations.observations) ?? []
  const layers = parse('layers', z.array(Layer), d.layers.layers) ?? []
  parse('footprint', Footprint, d.footprint)
  const reform = parse('reform', Reform, d.reform)

  const srcIds = new Set(sources.map((s) => s.id))
  const indIds = new Set(indicators.map((i) => i.id))
  if (srcIds.size !== sources.length) issues.push('sources: duplicate id')
  if (indIds.size !== indicators.length) issues.push('indicators: duplicate id')
  for (const i of indicators) if (!srcIds.has(i.source)) issues.push(`indicator ${i.id}: unknown source ${i.source}`)

  // Every layer exists exactly once and points at an indicator of its own layer.
  for (const id of LAYER_IDS) if (layers.filter((l) => l.id === id).length !== 1) issues.push(`layers: ${id} must appear exactly once`)
  for (const l of layers) {
    if (l.primaryIndicator) {
      const ind = indicators.find((i) => i.id === l.primaryIndicator)
      if (!ind) issues.push(`layer ${l.id}: unknown primary indicator ${l.primaryIndicator}`)
      else if (ind.layer !== l.id) issues.push(`layer ${l.id}: primary indicator belongs to ${ind.layer}`)
    }
  }

  const seen = new Set<string>()
  for (const o of observations) {
    const k = `${o.iso3}|${o.indicatorId}|${o.year}`
    if (seen.has(k)) issues.push(`observation duplicate ${k}`)
    seen.add(k)
    const ind = indicators.find((i) => i.id === o.indicatorId)
    if (!ind) { issues.push(`observation ${k}: unknown indicator`); continue }
    if (o.value !== null && ind.unit.startsWith('score 0–100') && (o.value < 0 || o.value > 100)) issues.push(`observation ${k}: score outside 0–100`)
    if (o.value !== null && ind.unit.startsWith('%') && Math.abs(o.value) > 400) issues.push(`observation ${k}: implausible % of GDP`)
    if (ind.ciCodes && o.value !== null && !o.ci90) issues.push(`observation ${k}: WGI value without confidence interval`)
  }

  // Pilot requirement: both countries have verified values in at least two layers.
  for (const iso of ['CZE', 'SRB']) {
    const ls = new Set(observations.filter((o) => o.iso3 === iso && o.value !== null).map((o) => indicators.find((i) => i.id === o.indicatorId)!.layer))
    if (ls.size < 2) issues.push(`${iso}: verified data in only ${ls.size} layer(s); pilot needs ≥ 2`)
  }

  if (reform) for (const s of reform.sourceIds) if (!srcIds.has(s)) issues.push(`reform: unknown source ${s}`)
  if (reform) for (const i of reform.inputs) if (i.sourceId && !srcIds.has(i.sourceId)) issues.push(`reform input ${i.id}: unknown source ${i.sourceId}`)

  const geoms = ((d.topo.objects as Raw)?.countries as { geometries?: { id?: string }[] })?.geometries ?? []
  const gids = geoms.map((g) => g.id ?? '')
  if (gids.length < 150) issues.push(`geometry: only ${gids.length} shapes`)
  if (new Set(gids).size !== gids.length) issues.push('geometry: duplicate ids')
  for (const g of gids) if (!/^[A-Z]{3}$/.test(g)) issues.push(`geometry: bad id "${g}"`)
  for (const iso of new Set(observations.map((o) => o.iso3))) if (!gids.includes(iso)) issues.push(`geometry: no shape for ${iso}`)

  if (!d.manifest.retrievedAt || !Array.isArray(d.manifest.requests) || !(d.manifest.requests as unknown[]).length) issues.push('manifest: missing retrievedAt/requests')
  for (const r of (d.manifest.requests as { sha256?: string }[]) ?? []) if (!/^[0-9a-f]{64}$/.test(r.sha256 ?? '')) issues.push('manifest: request without SHA-256')
  return issues
}
