// Export a import scénářů (JSON, CSV). Import je striktně validován.
import { budgetNodes, entityById, manifest, propertiesData } from '../data/index.ts'
import {
  SCENARIO_SCHEMA,
  SCENARIO_SCHEMA_VERSION,
  scenarioFileSchema,
  type Scenario,
  type ScenarioFile,
} from '../schemas/scenario.ts'
import { calculateReform } from './calculate.ts'
import { computeAllVariants, effectiveReforms } from './scenarios.ts'
import { ACTION_LABEL, PARAM_DEFS, VARIANTS, VARIANT_LABEL } from './types.ts'

export const DATA_VERSION = `szu-2025@${manifest.source.sha256.slice(0, 12)}`

export function exportScenarioJson(s: Scenario, now = new Date()): string {
  const file: ScenarioFile = {
    schema: SCENARIO_SCHEMA,
    schemaVersion: SCENARIO_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    dataVersion: DATA_VERSION,
    scenario: s,
  }
  return JSON.stringify(file, null, 2)
}

export type ImportResult = { ok: true; scenario: Scenario; warnings: string[] } | { ok: false; errors: string[] }

export function importScenarioJson(text: string): ImportResult {
  if (text.length > 5_000_000) return { ok: false, errors: ['Soubor je příliš velký.'] }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['Soubor není platný JSON.'] }
  }
  const parsed = scenarioFileSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, 8).map((i) => `Neplatná hodnota v poli „${i.path.join('.') || '(kořen)'}“: ${i.message}`),
    }
  }
  const s = parsed.data.scenario
  const errors: string[] = []
  for (const r of s.reforms) if (!budgetNodes[r.targetId]) errors.push(`Reforma „${r.label}“ odkazuje na neznámou položku ${r.targetId}.`)
  const knownProps = new Set(propertiesData.properties.map((p) => p.id))
  for (const d of s.disposals) if (!knownProps.has(d.propertyId)) errors.push(`Prodej odkazuje na neznámou nemovitost ${d.propertyId}.`)
  for (const id of Object.keys(s.propertyValues)) if (!knownProps.has(id)) errors.push(`Neznámá nemovitost ${id}.`)
  if (!budgetNodes[s.automation.targetId]) errors.push(`Automatizace odkazuje na neznámou položku ${s.automation.targetId}.`)
  const ids = new Set<string>()
  for (const r of s.reforms) {
    if (ids.has(r.id)) errors.push(`Duplicitní ID reformy ${r.id}.`)
    ids.add(r.id)
  }
  if (errors.length) return { ok: false, errors }
  const warnings: string[] = []
  if (parsed.data.dataVersion !== DATA_VERSION) {
    warnings.push(`Scénář byl vytvořen nad jinou verzí dat (${parsed.data.dataVersion}); výsledky se mohou lišit.`)
  }
  return { ok: true, scenario: s, warnings }
}

/** Ochrana proti CSV formula injection: textové buňky začínající =, +, -, @, tabulátorem či CR se prefixují apostrofem. */
export function csvText(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}
const csvNum = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))

export function exportScenarioCsv(s: Scenario): string {
  const all = computeAllVariants(s)
  const reforms = effectiveReforms(s)
  const paramCols = PARAM_DEFS.map((d) => `${d.label} (Kč)`)
  const header = [
    'Typ řádku',
    'ID položky',
    'Název položky',
    'Kapitola',
    'Kód programu/složky',
    'Historické výdaje 2025 (Kč)',
    'Historické platy a OPPP 2025 (Kč)',
    'Reformní akce',
    'Popis návrhu',
    'Scénář',
    ...paramCols,
    'Podíl realizace opakovaných úspor v 1. roce',
    'Podíl jednorázových nákladů v 1. roce',
    'Odstraněné opakované výdaje (Kč)',
    'Nové opakované výdaje (Kč)',
    'Výpadek příjmů (Kč)',
    'Čistá roční úspora (Kč)',
    'Jednorázové náklady (Kč)',
    'Jednorázové výnosy (Kč)',
    'Výsledek prvního roku (Kč)',
    'Úplnost výpočtu',
    'Neznámé hodnoty',
    'Stav ověření historických dat',
    'Zdroj',
  ]
  const rows: string[][] = [header.map(csvText)]
  const blankParams = PARAM_DEFS.map(() => '')

  for (const v of VARIANTS) {
    const res = all[v]
    reforms.forEach((r, i) => {
      const e = entityById[r.targetId]
      const rr = res.reforms[i] ?? calculateReform(r, v, budgetNodes[r.targetId])
      const p = r.params[v]
      rows.push([
        csvText('Reforma'),
        csvText(r.targetId),
        csvText(e?.name ?? r.targetId),
        csvText(e?.chapterCode ? String(e.chapterCode) : ''),
        csvText(e && e.kind !== 'chapter' ? e.code : ''),
        csvNum(e?.amount),
        csvNum(e?.payroll),
        csvText(ACTION_LABEL[r.action]),
        csvText(r.label),
        csvText(VARIANT_LABEL[v]),
        ...PARAM_DEFS.map((d) => csvNum(p.values[d.key])),
        String(p.firstYearRecurringShare).replace('.', ','),
        String(p.firstYearOneOffShare).replace('.', ','),
        csvNum(rr.removedRecurring),
        csvNum(rr.addedRecurring),
        csvNum(rr.revenueLoss),
        csvNum(rr.netAnnual),
        csvNum(rr.oneOffCosts),
        '0',
        csvNum(rr.firstYear),
        csvText(rr.complete ? 'Úplný' : 'Vyčíslená část'),
        csvText(rr.unknownFields.map((k) => PARAM_DEFS.find((d) => d.key === k)!.label).join(', ')),
        csvText(e?.kind === 'synthetic' ? 'Syntetická data' : 'Ověřeno importem ze SZÚ 2025; reformní parametry jsou předpoklady'),
        csvText(e?.sources.map((x) => x.url).join(' | ') ?? ''),
      ])
    })
    for (const d of res.dedup) {
      rows.push([
        csvText('Vyloučení překryvu'),
        csvText(`kap-${d.chapterCode}`),
        csvText(d.explanation),
        csvText(String(d.chapterCode)),
        csvText(''),
        '',
        '',
        csvText(''),
        csvText(d.reformIds.join(', ')),
        csvText(VARIANT_LABEL[v]),
        ...blankParams,
        '',
        '',
        csvNum(-d.excluded),
        '',
        '',
        csvNum(-d.excluded),
        '',
        '',
        '',
        csvText(''),
        csvText(''),
        csvText('Pravidlo deduplikace D3'),
        csvText(''),
      ])
    }
    for (const pr of res.properties) {
      const prop = propertiesData.properties.find((x) => x.id === pr.propertyId)
      const disp = s.disposals.find((d) => d.id === pr.disposalId)
      rows.push([
        csvText('Prodej majetku'),
        csvText(pr.propertyId),
        csvText(prop?.name ?? pr.propertyId),
        csvText(''),
        csvText(''),
        '',
        '',
        csvText('Prodej nepotřebného majetku'),
        csvText(disp?.proposal ?? ''),
        csvText(VARIANT_LABEL[v]),
        ...blankParams,
        '',
        '',
        '',
        '',
        '',
        csvNum(pr.counted ? pr.recurringNet : 0),
        '',
        csvNum(pr.counted ? pr.oneOffNet : 0),
        csvNum(pr.firstYear),
        csvText(pr.counted ? (pr.unknownFields.length ? 'Vyčíslená část' : 'Úplný') : 'Nezapočteno (duplicitní prodej)'),
        csvText(pr.unknownFields.join(', ')),
        csvText('Syntetický příklad'),
        csvText('https://www.uzsvm.gov.cz/dislokace'),
      ])
    }
    const t = res.totals
    rows.push([
      csvText('Celkem scénář'),
      csvText(''),
      csvText(s.name),
      ...['', ''].map(csvText),
      '',
      '',
      csvText(''),
      csvText(''),
      csvText(VARIANT_LABEL[v]),
      ...blankParams,
      '',
      '',
      csvNum(t.removedRecurring - t.dedupExcluded),
      csvNum(t.addedRecurring),
      csvNum(t.revenueLoss),
      csvNum(t.netAnnual),
      csvNum(t.oneOffCosts),
      csvNum(t.oneOffIncome),
      csvNum(t.firstYear),
      csvText(t.complete ? 'Úplný' : `Vyčíslená část (${t.unknownCount} neznámých hodnot)`),
      csvText(''),
      csvText(''),
      csvText(''),
    ])
  }
  return '﻿' + rows.map((r) => r.join(';')).join('\r\n') + '\r\n'
}
