import { useMemo } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import topo from '../data/world-110m.topo.json'
import { PILOT_ISO3 } from '../data'
import { useI18n } from '../i18n'

export type CountryFeature = Feature<Geometry, { name: string }> & { id: string }
const fc = feature(topo as any, (topo as any).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>
export const countries = fc.features as CountryFeature[]
export const countryName = (iso3: string) => countries.find((c) => c.id === iso3)?.properties.name ?? iso3

const W = 960
const H = 470
const projection = geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], fc)
const path = geoPath(projection)

function box(lon0: number, lat0: number, lon1: number, lat1: number): string {
  const [x0, y0] = projection([lon0, lat1])!
  const [x1, y1] = projection([lon1, lat0])!
  return `${x0} ${y0} ${x1 - x0} ${y1 - y0}`
}
export const VIEWS = { world: `0 0 ${W} ${H}`, europe: box(-12, 34, 42, 62) }

type Props = {
  selected: string | null
  view: keyof typeof VIEWS
  fillFor: (iso3: string) => string | null // null → no verified data
  labelFor: (iso3: string) => string
  onSelect: (iso3: string) => void
}

export function WorldMap({ selected, view, fillFor, labelFor, onSelect }: Props) {
  const { t } = useI18n()
  const paths = useMemo(() => countries.map((c) => ({ id: c.id, d: path(c) ?? '' })), [])
  const pilot = new Set<string>(PILOT_ISO3)
  return (
    <svg className="map" viewBox={VIEWS[view]} role="group" aria-label={t.mapAria} preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="nodata" width="2.5" height="2.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2.5" height="2.5" fill="var(--nodata-bg)" />
          <line x1="0" y1="0" x2="0" y2="2.5" stroke="var(--nodata-line)" strokeWidth="0.5" />
        </pattern>
      </defs>
      {paths.map(({ id, d }) => {
        const fill = fillFor(id)
        const isPilot = pilot.has(id)
        const isSel = id === selected
        return (
          <path
            key={id}
            d={d}
            data-iso3={id}
            className={`country${isPilot ? ' pilot' : ''}${isSel ? ' selected' : ''}`}
            fill={fill ?? 'url(#nodata)'}
            onClick={() => onSelect(id)}
            {...(isPilot
              ? {
                  tabIndex: 0,
                  role: 'button',
                  'aria-pressed': isSel,
                  'aria-label': labelFor(id),
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id) }
                  },
                }
              : { 'aria-hidden': true })}
          >
            <title>{labelFor(id)}</title>
          </path>
        )
      })}
      {/* Draw the selection outline last so neighbours never cover it. */}
      {selected && paths.find((p) => p.id === selected) && (
        <path d={paths.find((p) => p.id === selected)!.d} className="selection-ring" aria-hidden="true" />
      )}
    </svg>
  )
}
