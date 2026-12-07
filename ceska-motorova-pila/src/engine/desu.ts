// Případ DESÚ → Úřad rozvoje území ČR (zákon č. 215/2026 Sb., čl. II).
// Pouhý převod agendy, zaměstnanců a majetku nesmí vytvořit úsporu.
import { emptyParams, roundKc } from './calculate.ts'
import { VARIANTS, type Reform, type ReformParams, type Variant } from './types.ts'

export interface DesuInput {
  included: boolean
  /** Explicitní snížení kapacity převáděných zaměstnanců (0–1). */
  capacityReduction: number
  /** Další explicitní změna rozpočtových výdajů (Kč/rok, kladná = snížení). */
  extraBudgetReduction: number
  /** Náklady samotného přechodu — dokud nejsou známy, zůstávají null. */
  transitionCosts: number | null
}

export function defaultDesu(): DesuInput {
  return { included: false, capacityReduction: 0, extraBudgetReduction: 0, transitionCosts: null }
}

export function desuToReform(payroll2025: number, d: DesuInput): Reform {
  const make = (): ReformParams => {
    const p = emptyParams()
    const v = { ...p.values }
    for (const k of Object.keys(v) as (keyof typeof v)[]) v[k] = 0
    // Agenda i zaměstnanci odcházejí z DESÚ (hrubě) a pokračují v nástupnické instituci.
    v.payroll = payroll2025
    v.retainedStaff = payroll2025 - roundKc(payroll2025 * Math.min(1, Math.max(0, d.capacityReduction)))
    v.otherRecurring = Math.max(0, d.extraBudgetReduction)
    // Neznámé náklady přechodu zůstávají neznámé.
    v.reorganization = d.transitionCosts
    return { values: v, firstYearRecurringShare: 1, firstYearOneOffShare: 1 }
  }
  return {
    id: 'desu-transfer',
    targetId: 'org-desu',
    action: 'transfer',
    origin: 'desu',
    label: 'DESÚ → Úřad rozvoje území ČR (převod ze zákona)',
    legalPlan:
      'Zákon č. 215/2026 Sb., čl. II: DESÚ zaniká 31. 12. 2026; působnost, zaměstnanci, majetek a závazky přecházejí na Úřad rozvoje území ČR.',
    note: 'Personální a provozní výdaje převáděné agendy pokračují v nástupnické instituci.',
    params: Object.fromEntries(VARIANTS.map((v) => [v, make()])) as Record<Variant, ReformParams>,
  }
}
