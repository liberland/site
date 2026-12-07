// Deterministické výpočetní jádro. Nezávislé na Reactu; všechny částky v celých Kč.
//
// Pravidla zaokrouhlení: vstupy se ukládají v celých Kč. Násobení podílem (např. realizace
// v prvním roce) se zaokrouhluje funkcí roundKc — na nejbližší celou korunu, polovina od nuly.

import { deduplicate, poolClaims } from './deduplicate.ts'
import {
  PARAM_DEFS,
  PARAM_KEYS,
  type BudgetNode,
  type EngineWarning,
  type ParamKey,
  type Pool,
  type PropertyDisposal,
  type PropertyResult,
  type PropertyValues,
  type Reform,
  type ReformParams,
  type ReformResult,
  type ScenarioResult,
  type Variant,
} from './types.ts'

export function roundKc(x: number): number {
  return x < 0 ? -Math.round(-x) : Math.round(x)
}

const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0)

export function emptyValues(): Record<ParamKey, number | null> {
  return Object.fromEntries(PARAM_KEYS.map((k) => [k, null])) as Record<ParamKey, number | null>
}

export function emptyParams(): ReformParams {
  return { values: emptyValues(), firstYearRecurringShare: 1, firstYearOneOffShare: 1 }
}

const keysOf = (group: string) => PARAM_DEFS.filter((d) => d.group === group).map((d) => d.key as ParamKey)
const REMOVED = keysOf('removed')
const ADDED = keysOf('added')
const REVENUE = keysOf('revenue')
const ONE_OFF = keysOf('oneOff')

const sumKnown = (v: Record<ParamKey, number | null>, keys: ParamKey[]) => keys.reduce((a, k) => a + (v[k] ?? 0), 0)

/**
 * Výsledek jedné reformy v jednom scénáři.
 * Čistá roční úspora = odstraněné opakované výdaje − nové opakované výdaje − výpadky příjmů.
 * Přínos v 1. roce = realizovaná část čisté roční úspory − vzniklá část jednorázových nákladů.
 */
export function calculateReform(reform: Reform, variant: Variant, node?: BudgetNode): ReformResult {
  const p = reform.params[variant]
  const v = p.values
  const unknownFields = PARAM_KEYS.filter((k) => v[k] === null)

  // Strop: odstraněné platy nemohou převýšit doložené platy cílové jednotky.
  const capped: Record<Pool, number> = { personnel: 0, nonPersonnel: 0 }
  const values = { ...v }
  if (node?.payroll != null && values.payroll != null && values.payroll > node.payroll) {
    capped.personnel = values.payroll - node.payroll
    values.payroll = node.payroll
  }
  // Strop: odstraněné nepersonální výdaje nemohou převýšit celkové výdaje jednotky.
  if (node?.totalAmount != null) {
    const np = (values.operations ?? 0) + (values.subsidies ?? 0) + (values.otherRecurring ?? 0)
    const room = node.totalAmount - (node.payroll ?? 0)
    if (np > room) {
      capped.nonPersonnel = np - Math.max(0, room)
      // Snížení se uplatní nejprve na „další výdaje“, pak provoz, pak dotace.
      let excess = capped.nonPersonnel
      for (const k of ['otherRecurring', 'operations', 'subsidies'] as const) {
        const cur = values[k] ?? 0
        const cut = Math.min(cur, excess)
        if (values[k] !== null) values[k] = cur - cut
        excess -= cut
      }
    }
  }

  const removedRecurring = sumKnown(values, REMOVED)
  const addedRecurring = sumKnown(values, ADDED)
  const revenueLoss = sumKnown(values, REVENUE)
  const oneOffCosts = sumKnown(values, ONE_OFF)
  const netAnnual = removedRecurring - addedRecurring - revenueLoss
  const firstYear =
    roundKc(netAnnual * clamp01(p.firstYearRecurringShare)) - roundKc(oneOffCosts * clamp01(p.firstYearOneOffShare))

  return {
    reformId: reform.id,
    variant,
    removedRecurring,
    addedRecurring,
    revenueLoss,
    netAnnual,
    oneOffCosts,
    firstYear,
    unknownFields,
    complete: unknownFields.length === 0,
    claims: poolClaims(values),
    capped,
  }
}

const PROPERTY_KEYS: (keyof PropertyValues)[] = [
  'marketValue',
  'saleCosts',
  'relocationCosts',
  'newRentAnnual',
  'avoidedOperatingAnnual',
]

/**
 * Prodej majetku: jednorázový čistý výnos = tržní hodnota − náklady prodeje − vyklizení/stěhování.
 * Opakovaný efekt (zaniklý provoz − nový nájem) je oddělený a do jednorázového výnosu se nemíchá.
 * Stejná nemovitost se započte jen jednou, i když ji obsahuje více návrhů.
 */
export function calculateProperties(
  disposals: PropertyDisposal[],
  properties: Record<string, PropertyValues>,
): { results: PropertyResult[]; warnings: EngineWarning[] } {
  const seen = new Map<string, string>()
  const warnings: EngineWarning[] = []
  const results = disposals.map((d): PropertyResult => {
    const pv = properties[d.propertyId]
    const firstId = seen.get(d.propertyId)
    if (!pv) {
      warnings.push({
        level: 'danger',
        code: 'UNKNOWN_PROPERTY',
        message: `Návrh „${d.proposal}“ odkazuje na neexistující nemovitost ${d.propertyId}; nezapočteno.`,
        reformIds: [d.id],
      })
      return { disposalId: d.id, propertyId: d.propertyId, counted: false, oneOffNet: 0, recurringNet: 0, firstYear: 0, unknownFields: [] }
    }
    if (firstId) {
      warnings.push({
        level: 'danger',
        code: 'DUPLICATE_PROPERTY',
        message: `Nemovitost ${d.propertyId} je už prodávána v jiném návrhu; druhý prodej (${d.proposal}) se nezapočítává.`,
        reformIds: [firstId, d.id],
      })
      return { disposalId: d.id, propertyId: d.propertyId, counted: false, oneOffNet: 0, recurringNet: 0, firstYear: 0, unknownFields: [] }
    }
    seen.set(d.propertyId, d.id)
    const unknownFields = PROPERTY_KEYS.filter((k) => pv[k] === null)
    const oneOffNet = (pv.marketValue ?? 0) - (pv.saleCosts ?? 0) - (pv.relocationCosts ?? 0)
    const recurringNet = (pv.avoidedOperatingAnnual ?? 0) - (pv.newRentAnnual ?? 0)
    const firstYear = d.realizedFirstYear ? oneOffNet + recurringNet : 0
    return { disposalId: d.id, propertyId: d.propertyId, counted: true, oneOffNet, recurringNet, firstYear, unknownFields }
  })
  return { results, warnings }
}

export interface ScenarioInput {
  variant: Variant
  reforms: Reform[]
  disposals: PropertyDisposal[]
  properties: Record<string, PropertyValues>
  nodes: Record<string, BudgetNode>
}

export function calculateScenario(input: ScenarioInput): ScenarioResult {
  const { variant, reforms, nodes } = input
  const warnings: EngineWarning[] = []

  const reformResults = reforms.map((r) => {
    const node = nodes[r.targetId]
    if (!node) {
      warnings.push({
        level: 'danger',
        code: 'UNKNOWN_TARGET',
        message: `Reforma „${r.label}“ odkazuje na neznámou položku ${r.targetId}.`,
        reformIds: [r.id],
      })
    }
    const res = calculateReform(r, variant, node)
    if (res.capped.personnel > 0 || res.capped.nonPersonnel > 0) {
      warnings.push({
        level: 'warning',
        code: 'CAPPED',
        message: `„${r.label}“: zadané odstraněné výdaje převyšují doložené historické výdaje položky; započtena jen doložená výše.`,
        reformIds: [r.id],
      })
    }
    if (!res.complete) {
      warnings.push({
        level: 'info',
        code: 'UNKNOWN_VALUES',
        message: `„${r.label}“: neznámé hodnoty (${res.unknownFields.length}) — zobrazena pouze vyčíslená část.`,
        reformIds: [r.id],
      })
    }
    if (node?.protectedFunction && (r.action === 'abolish' || r.action === 'merge')) {
      warnings.push({
        level: 'danger',
        code: 'PROTECTED',
        message: `„${node.name}“ zajišťuje chráněnou základní funkci státu. Návrh musí popsat, jak bude funkce zachována.`,
        reformIds: [r.id],
      })
    }
    if (
      node?.legallyMandatory &&
      ['abolish', 'merge', 'transfer', 'end-programme'].includes(r.action) &&
      r.legalPlan.trim() === ''
    ) {
      warnings.push({
        level: 'warning',
        code: 'NO_LEGAL_PLAN',
        message: `„${r.label}“: chybí způsob zachování či převodu zákonné agendy nebo potřebná legislativní změna.`,
        reformIds: [r.id],
      })
    }
    if (node?.synthetic) {
      warnings.push({
        level: 'info',
        code: 'SYNTHETIC',
        message: `„${r.label}“ používá syntetická testovací data, nikoliv ověřený potenciál úspor.`,
        reformIds: [r.id],
      })
    }
    return res
  })

  const dedup = deduplicate(reforms, reformResults, nodes)
  for (const d of dedup) {
    warnings.push({ level: 'warning', code: 'OVERLAP', message: d.explanation, reformIds: d.reformIds })
  }

  const props = calculateProperties(input.disposals, input.properties)
  warnings.push(...props.warnings)

  const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)
  const dedupExcluded = sum(dedup, (d) => d.excluded)
  // Vyloučený překryv snižuje i první rok, a to s nejvyšším podílem realizace dotčených reforem (konzervativně).
  const shareOf = (id: string) => reforms.find((r) => r.id === id)?.params[variant].firstYearRecurringShare ?? 1
  const dedupFirstYear = sum(dedup, (d) => roundKc(d.excluded * clamp01(Math.max(...d.reformIds.map(shareOf)))))
  const counted = props.results.filter((p) => p.counted)
  const propertyRecurring = sum(counted, (p) => p.recurringNet)
  const removedRecurring = sum(reformResults, (r) => r.removedRecurring)
  const addedRecurring = sum(reformResults, (r) => r.addedRecurring)
  const revenueLoss = sum(reformResults, (r) => r.revenueLoss)
  const unknownCount =
    sum(reformResults, (r) => r.unknownFields.length) + sum(counted, (p) => p.unknownFields.length)

  return {
    variant,
    reforms: reformResults,
    dedup,
    properties: props.results,
    warnings,
    totals: {
      removedRecurring,
      addedRecurring,
      revenueLoss,
      dedupExcluded,
      propertyRecurring,
      netAnnual: removedRecurring - dedupExcluded - addedRecurring - revenueLoss + propertyRecurring,
      oneOffCosts: sum(reformResults, (r) => r.oneOffCosts),
      oneOffIncome: sum(counted, (p) => p.oneOffNet),
      firstYear: sum(reformResults, (r) => r.firstYear) - dedupFirstYear + sum(counted, (p) => p.firstYear),
      complete: unknownCount === 0,
      unknownCount,
      reformCount: reforms.length,
    },
  }
}
