import { z } from 'zod'
import { Footprint, Indicator, Layer, Observation, Reform, Source, type LayerId } from '../schema.ts'
import sourcesRaw from './sources.json'
import indicatorsRaw from './indicators.json'
import observationsRaw from './observations.json'
import layersRaw from './layers.json'
import footprintRaw from './footprint.json'
import manifestRaw from './snapshot-manifest.json'
import reformRaw from './reforms/cze-building-permit.json'

export const PILOT_ISO3 = ['CZE', 'SRB'] as const

// Parsed (and therefore validated) at load: a malformed snapshot fails loudly instead of rendering wrong numbers.
export const sources = z.array(Source).parse(sourcesRaw.sources)
export const indicators = z.array(Indicator).parse(indicatorsRaw.indicators)
export const observations = z.array(Observation).parse(observationsRaw.observations)
export const layers = z.array(Layer).parse(layersRaw.layers)
export const footprint = Footprint.parse(footprintRaw)
export const reforms = [Reform.parse(reformRaw)]
export const manifest = manifestRaw as { importerVersion: string; retrievedAt: string; imfVintages: Record<string, string>; geometry?: { url: string; retrievedAt: string } }

export const sourceById = (id: string) => sources.find((s) => s.id === id)
export const indicatorById = (id: string) => indicators.find((i) => i.id === id)
export const indicatorsForLayer = (layer: LayerId) => indicators.filter((i) => i.layer === layer)
export const layerById = (id: LayerId) => layers.find((l) => l.id === id)!

/** Latest year with a non-missing value; if every year is missing, returns the latest missing record (so the UI can say "missing"). */
export function latest(iso3: string, indicatorId: string): Observation | undefined {
  const rows = observations.filter((o) => o.iso3 === iso3 && o.indicatorId === indicatorId).sort((a, b) => b.year - a.year)
  return rows.find((o) => o.value !== null) ?? rows[0]
}

export function series(iso3: string, indicatorId: string): Observation[] {
  return observations.filter((o) => o.iso3 === iso3 && o.indicatorId === indicatorId).sort((a, b) => a.year - b.year)
}

export function hasVerifiedData(iso3: string, layer?: LayerId): boolean {
  if (layer === 'liberland-footprint') return footprint.records.some((r) => r.iso3 === iso3)
  const ids = new Set((layer ? indicatorsForLayer(layer) : indicators).map((i) => i.id))
  return observations.some((o) => o.iso3 === iso3 && ids.has(o.indicatorId) && o.value !== null)
}

export const reformFor = (iso3: string) => reforms.find((r) => r.iso3 === iso3)
