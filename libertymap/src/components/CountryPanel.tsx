import { footprint, hasVerifiedData, indicatorsForLayer, latest, layerById, series, sourceById } from '../data'
import { fmtNumber, useI18n } from '../i18n'
import type { Indicator, LayerId } from '../schema'

function Spark({ iso3, ind }: { iso3: string; ind: Indicator }) {
  const s = series(iso3, ind.id)
  const pts = s.filter((o) => o.value !== null)
  if (pts.length < 2) return null
  const xs = s.map((o) => o.year)
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  const vals = pts.map((o) => o.value!)
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const pad = (hi - lo) * 0.15 || 1
  const X = (y: number) => ((y - x0) / (x1 - x0 || 1)) * 116 + 2
  const Y = (v: number) => 30 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 28
  const d = pts.map((o, i) => `${i ? 'L' : 'M'}${X(o.year).toFixed(1)},${Y(o.value!).toFixed(1)}`).join('')
  const last = pts[pts.length - 1]
  return (
    <svg className="spark" viewBox="0 0 120 32" role="img" aria-label={`${ind.name}, ${x0}–${x1}: ${pts.map((o) => `${o.year} ${o.value}`).join(', ')}`}>
      <path d={d} />
      <circle cx={X(last.year)} cy={Y(last.value!)} r="2.4" />
    </svg>
  )
}

function ValueCard({ iso3, ind }: { iso3: string; ind: Indicator }) {
  const { t, lang } = useI18n()
  const o = latest(iso3, ind.id)
  const src = sourceById(ind.source)!
  const missing = !o || o.value === null
  return (
    <article className="value-card" data-indicator={ind.id}>
      <header>
        <h4>{ind.name}</h4>
        <span className="unit">{ind.unit}</span>
      </header>
      <div className="value-row">
        {missing ? (
          <p className="value missing" data-testid="value">{t.missing}</p>
        ) : (
          <p className="value" data-testid="value">
            {fmtNumber(o.value!, lang, 1)}
            <small>{ind.unit.startsWith('%') ? ' %' : ''}</small>
          </p>
        )}
        <Spark iso3={iso3} ind={ind} />
      </div>
      <dl className="meta">
        <div><dt>{t.year}</dt><dd>{o?.year ?? '—'}{o?.status === 'estimate' && <span className="flag">{t.estimate}</span>}</dd></div>
        {o?.ci90 && (
          <div><dt>{t.ci}</dt><dd>{fmtNumber(o.ci90.lower, lang, 1)} – {fmtNumber(o.ci90.upper, lang, 1)}</dd></div>
        )}
        <div><dt>{t.source}</dt><dd>{src.publisher}, {src.title}</dd></div>
      </dl>
      <p className="desc">{ind.description}</p>
      <details className="provenance">
        <summary>{t.source} · {t.methodology} · {t.license}</summary>
        <ul>
          {o && <li><a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" data-testid="source-link">{t.openValue}</a> <code>{ind.code}</code></li>}
          <li><a href={src.datasetUrl} target="_blank" rel="noopener noreferrer">{t.dataset}</a></li>
          <li><a href={src.methodologyUrl} target="_blank" rel="noopener noreferrer">{t.methodology}</a></li>
          <li>{t.license}: <a href={src.licenseUrl} target="_blank" rel="noopener noreferrer">{src.license}</a></li>
          <li>{t.comparability}: {src.comparability}</li>
          <li>{src.version}. {t.annualNote}</li>
        </ul>
      </details>
    </article>
  )
}

export function CountryPanel({ iso3, name, layer }: { iso3: string; name: string; layer: LayerId }) {
  const { t } = useI18n()
  const L = layerById(layer)
  const anyData = hasVerifiedData(iso3)
  const inds = indicatorsForLayer(layer)

  if (!anyData) {
    return (
      <div className="no-data" data-testid="no-data">
        <h3>{name}</h3>
        <p className="badge">{t.noVerifiedData}</p>
        <p>{t.noVerifiedDataLong}</p>
      </div>
    )
  }

  return (
    <div>
      <h3 className="country-name">{name} <span className="iso">{iso3}</span></h3>
      <p className="layer-note"><strong>{t.layer[layer]}.</strong> {L.note}</p>
      {layer === 'liberland-footprint' ? (
        <Footprint iso3={iso3} />
      ) : inds.length === 0 || !hasVerifiedData(iso3, layer) ? (
        <div className="no-data inline" data-testid="no-data-layer"><p className="badge">{t.noVerifiedData}</p><p>{t.noVerifiedLayer}</p></div>
      ) : (
        <div className="cards">{inds.map((i) => <ValueCard key={i.id} iso3={iso3} ind={i} />)}</div>
      )}
    </div>
  )
}

function Footprint({ iso3 }: { iso3: string }) {
  const { t } = useI18n()
  const recs = footprint.records.filter((r) => r.iso3 === iso3)
  return (
    <div className="footprint">
      <h4>{t.footprintTitle}</h4>
      {recs.length === 0 ? (
        <div className="no-data inline" data-testid="no-data-layer"><p className="badge">{t.noVerifiedData}</p><p>{t.footprintEmpty}</p><p className="small">{footprint.reviewNote}</p></div>
      ) : (
        <ul>{recs.map((r, i) => <li key={i}><strong>{r.category}</strong> {r.date}: {r.summary} <a href={r.sourceUrl}>{t.source}</a></li>)}</ul>
      )}
      <h4>{t.footprintCategories}</h4>
      <dl className="categories">
        {footprint.categories.map((c) => <div key={c.id}><dt>{c.id}</dt><dd>{c.definition}</dd></div>)}
      </dl>
    </div>
  )
}
