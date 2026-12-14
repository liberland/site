import { useMemo, useState } from 'react'
import { sourceById } from '../data'
import { calculate, type CalcValues } from '../engine/reformCalc'
import { fmtCZK, fmtNumber, useI18n } from '../i18n'
import type { Reform } from '../schema'

const defaults = (r: Reform) => Object.fromEntries(r.inputs.map((i) => [i.id, i.default])) as CalcValues

export function ReformCard({ reform }: { reform: Reform }) {
  const { t, lang } = useI18n()
  const [raw, setRaw] = useState<Record<string, string>>(() => Object.fromEntries(reform.inputs.map((i) => [i.id, String(i.default)])))
  const values = useMemo(() => {
    const v = { ...defaults(reform) }
    for (const i of reform.inputs) v[i.id] = raw[i.id].trim() === '' ? NaN : Number(raw[i.id].replace(',', '.'))
    return v
  }, [raw, reform])
  const res = calculate(values)

  return (
    <article className="reform" data-testid="reform-card">
      <header className="reform-head">
        <p className="kicker">{t.reformHeading} · {reform.iso3} · <span className="flag">{t.draft}</span></p>
        <h3>{reform.title}</h3>
        <p className="small">{t.reviewed}: {reform.lastReviewed}. {reform.sourceIds.map((id) => sourceById(id)!).map((s) => s.title).join(' · ')}</p>
      </header>

      <div className="reform-grid">
        <section>
          <h4>{t.currentProcess}</h4>
          <ol className="cited">
            {reform.currentProcess.map((c, i) => (
              <li key={i}>{c.text} <a href={c.url} target="_blank" rel="noopener noreferrer" className="cite">{c.cite}</a></li>
            ))}
          </ol>
          <h4>{t.problem}</h4>
          <ul className="cited">
            {reform.problem.map((c, i) => (
              <li key={i}>{c.text} <a href={c.url} target="_blank" rel="noopener noreferrer" className="cite">{c.cite}</a></li>
            ))}
          </ul>
          <h4>{t.proposal}</h4>
          <ul>{reform.proposal.map((p, i) => <li key={i}>{p}</li>)}</ul>
          <h4>{t.assumptions}</h4>
          <ul>{reform.assumptions.map((p, i) => <li key={i}>{p}</li>)}</ul>
          <h4>{t.humanChecks}</h4>
          <ul className="checks">{reform.humanChecks.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </section>

        <section className="calc" aria-labelledby="calc-h">
          <h4 id="calc-h">{t.calculator}</h4>
          <form onSubmit={(e) => e.preventDefault()} noValidate>
            {reform.inputs.map((i) => {
              const bad = res.errors.includes(i.id)
              return (
                <div className={`field${bad ? ' bad' : ''}`} key={i.id}>
                  <label htmlFor={`in-${i.id}`}>
                    {i.label}
                    <span className={`prov ${i.provenance}`}>{i.provenance === 'verified' ? t.verified : t.illustrative}</span>
                  </label>
                  <div className="input-row">
                    <input
                      id={`in-${i.id}`}
                      name={i.id}
                      type="number"
                      inputMode="decimal"
                      min={i.min}
                      max={i.max}
                      step={i.step}
                      value={raw[i.id]}
                      aria-invalid={bad}
                      aria-describedby={`note-${i.id}`}
                      onChange={(e) => setRaw((r) => ({ ...r, [i.id]: e.target.value }))}
                    />
                    <span className="unit">{i.unit}</span>
                  </div>
                  <p className="note" id={`note-${i.id}`}>
                    {bad ? <strong className="err">{t.invalidInput} </strong> : null}
                    {i.note}
                    {i.sourceUrl && <> <a href={i.sourceUrl} target="_blank" rel="noopener noreferrer">{t.source}</a></>}
                  </p>
                </div>
              )
            })}
            <button type="button" className="btn ghost" onClick={() => setRaw(Object.fromEntries(reform.inputs.map((i) => [i.id, String(i.default)])))}>{t.reset}</button>
          </form>

          <div className="results" aria-live="polite" data-testid="results">
            <div className="result big"><span>{t.annualGross}</span><strong data-testid="annual-gross">{res.valid ? fmtCZK(res.annualGross, lang) : '—'}</strong></div>
            <div className="result big"><span>{t.year1Net}</span><strong data-testid="year1-net" className={res.valid && res.year1Net < 0 ? 'neg' : ''}>{res.valid ? fmtCZK(res.year1Net, lang) : '—'}</strong></div>
            <div className="result"><span>{t.year1Gross}</span><strong>{res.valid ? fmtCZK(res.year1Gross, lang) : '—'}</strong></div>
            <div className="result"><span>{t.avoided}</span><strong>{res.valid ? fmtNumber(res.affectedCases, lang, 0) : '—'}</strong></div>
            <div className="result"><span>{t.hoursPerYear}</span><strong>{res.valid ? fmtNumber(res.hoursPerYear, lang, 0) : '—'}</strong></div>
            <div className="result"><span>{t.payback}</span><strong>{!res.valid ? '—' : res.paybackYears === null ? t.paybackNever : `${fmtNumber(res.paybackYears, lang, 1)} ${t.years}`}</strong></div>
            <p className="disclaimer">{t.calcDisclaimer}</p>
            <ul className="not-claimed">{reform.notClaimed.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </div>
        </section>
      </div>
    </article>
  )
}
