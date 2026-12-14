import { useCallback, useEffect, useMemo, useState } from 'react'
import { PILOT_ISO3, hasVerifiedData, indicatorById, latest, layerById, layers, manifest, reformFor, sources } from './data'
import { rampColour, rampT } from './engine/colour'
import { dictionaries, fmtNumber, I18n, type Lang } from './i18n'
import { formatHash, parseHash, type Route } from './route'
import type { LayerId } from './schema'
import { WorldMap, countries, countryName } from './components/WorldMap'
import { CountryPanel } from './components/CountryPanel'
import { ReformCard } from './components/ReformCard'
import { Countdown } from './components/Countdown'
import { Signup } from './components/Signup'

const initialLang = (): Lang => {
  const q = new URLSearchParams(location.search).get('lang')
  if (q === 'cs' || q === 'en') return q
  const s = localStorage.getItem('libertymap.lang')
  return s === 'cs' ? 'cs' : 'en'
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash))
  const [lang, setLangState] = useState<Lang>(initialLang)
  const [view, setView] = useState<'world' | 'europe'>('europe')
  const [mapOpen, setMapOpen] = useState(true)
  const t = dictionaries[lang]

  useEffect(() => {
    const onHash = () => setRoute(parseHash(location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  const setLang = (l: Lang) => { setLangState(l); localStorage.setItem('libertymap.lang', l) }
  const go = useCallback((r: Route) => {
    const h = formatHash(r)
    if (location.hash !== h) location.hash = h
    setRoute(r)
  }, [])
  const select = (iso3: string) => {
    go({ ...route, iso3 })
    if (PILOT_ISO3.includes(iso3 as never)) setView('europe')
    requestAnimationFrame(() => document.getElementById('panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const setLayer = (layer: LayerId) => go({ ...route, layer })

  const layer = layerById(route.layer)
  const primary = layer.primaryIndicator ? indicatorById(layer.primaryIndicator)! : null
  const fillFor = useCallback((iso3: string) => {
    if (!primary) return null
    const o = latest(iso3, primary.id)
    if (!o || o.value === null) return null
    return rampColour(rampT(o.value, primary.scale.min, primary.scale.max))
  }, [primary])
  const labelFor = useCallback((iso3: string) => {
    const name = countryName(iso3)
    if (!primary) return `${name}: ${t.noVerifiedData}`
    const o = latest(iso3, primary.id)
    if (!o || o.value === null) return `${name}: ${t.noVerifiedData}`
    return `${name}: ${primary.name} ${fmtNumber(o.value, lang, 1)} ${primary.unit} (${o.year})`
  }, [primary, t, lang])
  const legendYear = useMemo(() => {
    if (!primary) return null
    const ys = PILOT_ISO3.map((i) => latest(i, primary.id)?.year).filter(Boolean) as number[]
    return ys.length ? Math.max(...ys) : null
  }, [primary])

  const others = useMemo(() => countries.filter((c) => !PILOT_ISO3.includes(c.id as never)).sort((a, b) => a.properties.name.localeCompare(b.properties.name)), [])
  const reform = route.iso3 ? reformFor(route.iso3) : undefined

  return (
    <I18n.Provider value={{ t, lang, setLang }}>
      <a className="skip" href="#panel">{t.skip}</a>
      <header className="top">
        <div className="wrap top-row">
          <a className="brand" href={formatHash({ iso3: null, layer: route.layer })}>Liberty<span>Map</span><sup>v0.1</sup></a>
          <button className="lang" onClick={() => setLang(t.langCode as Lang)} lang={t.langCode}>{t.lang}</button>
        </div>
      </header>

      <main>
        <section className="hero wrap">
          <div>
            <p className="kicker"><span className="rule" />LibertyMap</p>
            <h1>{t.tagline}</h1>
            <p className="lede">{t.intro}</p>
          </div>
          <Countdown />
        </section>

        <section className="wrap controls" aria-label={t.layersLabel}>
          <div className="layer-tabs" role="radiogroup" aria-label={t.layersLabel}>
            {layers.map((l) => (
              <button key={l.id} role="radio" aria-checked={l.id === route.layer} className={`tab${l.id === route.layer ? ' on' : ''}`} onClick={() => setLayer(l.id)} data-layer={l.id}>
                {t.layer[l.id]}
                {l.status === 'no-verified-data' && <small> · {t.noVerifiedData}</small>}
              </button>
            ))}
          </div>

          <div className="pickers">
            <fieldset>
              <legend>{t.pilotCountries}</legend>
              <div className="pilot-list">
                {PILOT_ISO3.map((iso) => (
                  <button key={iso} className={`pill${route.iso3 === iso ? ' on' : ''}`} aria-pressed={route.iso3 === iso} onClick={() => select(iso)} data-country={iso}>
                    {countryName(iso)}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="other">
              <span>{t.otherCountry}</span>
              <select value={route.iso3 && !PILOT_ISO3.includes(route.iso3 as never) ? route.iso3 : ''} onChange={(e) => e.target.value && select(e.target.value)}>
                <option value="">{t.otherCountryPlaceholder}</option>
                {others.map((c) => <option key={c.id} value={c.id}>{c.properties.name}{hasVerifiedData(c.id) ? '' : ` — ${t.noVerifiedData}`}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section className="wrap map-wrap" aria-label={t.mapHeading}>
          <div className="map-tools">
            <div className="seg">
              <button className={view === 'europe' ? 'on' : ''} onClick={() => setView('europe')} aria-pressed={view === 'europe'}>{t.viewEurope}</button>
              <button className={view === 'world' ? 'on' : ''} onClick={() => setView('world')} aria-pressed={view === 'world'}>{t.viewWorld}</button>
            </div>
            <button className="btn ghost small map-toggle" onClick={() => setMapOpen((o) => !o)} aria-expanded={mapOpen}>{mapOpen ? t.hideMap : t.showMap}</button>
          </div>
          {mapOpen && <WorldMap selected={route.iso3} view={view} fillFor={fillFor} labelFor={labelFor} onSelect={select} />}
          <div className="legend" data-testid="legend">
            {primary ? (
              <>
                <p className="legend-title"><strong>{primary.name}</strong> · {primary.unit} · {t.legendYear}: {legendYear} · {sources.find((s) => s.id === primary.source)?.publisher}</p>
                <div className="ramp-row">
                  <span>{primary.scale.min}</span><span className="ramp" aria-hidden="true" /><span>{primary.scale.max}</span>
                  <span className="sw nodata" aria-hidden="true" /> <span>{t.legendNoData}</span>
                </div>
              </>
            ) : (
              <div className="ramp-row"><span className="sw nodata" aria-hidden="true" /> <span>{t.legendNoData}. {layer.id === 'liberland-footprint' ? layer.note : t.legendNoIndicator}</span></div>
            )}
          </div>
        </section>

        <section id="panel" className="wrap panel" tabIndex={-1} aria-label={t.countryPanel}>
          <p className="kicker"><span className="rule" />{t.countryPanel} · {t.layer[route.layer]}</p>
          {route.iso3 ? <CountryPanel key={route.iso3 + route.layer} iso3={route.iso3} name={countryName(route.iso3)} layer={route.layer} /> : <p className="prompt">{t.selectPrompt}</p>}
        </section>

        {route.iso3 && hasVerifiedData(route.iso3) && (
          <section className="wrap" aria-label={t.reformHeading}>
            {reform ? <ReformCard reform={reform} /> : <p className="reform-none" data-testid="reform-none"><span className="kicker">{t.reformHeading}</span> {t.reformNone}</p>}
          </section>
        )}

        <section className="wrap signup-wrap"><Signup /></section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <h2>{t.footerSources}</h2>
          <ul className="src-list">
            {sources.map((s) => (
              <li key={s.id}><a href={s.datasetUrl} target="_blank" rel="noopener noreferrer">{s.publisher} — {s.title}</a> <span className="small">({s.license})</span></li>
            ))}
          </ul>
          <p className="small">{t.snapshot}: {manifest.retrievedAt.slice(0, 10)} · {t.importer} {manifest.importerVersion}</p>
          <p className="small">{t.footerDisclaimer}</p>
        </div>
      </footer>
    </I18n.Provider>
  )
}
