// Modelování automatizace. Ušetřená pracovní hodina NENÍ automaticky rozpočtová úspora.
import { emptyParams } from './calculate.ts'
import { VARIANTS, type Reform, type ReformParams, type Variant } from './types.ts'

export type AutomationMode = 'speed' | 'avoidHiring' | 'budgetCut'

export const AUTOMATION_MODE_LABEL: Record<AutomationMode, string> = {
  speed: 'Zrychlit službu bez propouštění',
  avoidHiring: 'Omezit budoucí nábor (proti referenčnímu scénáři)',
  budgetCut: 'Skutečně snížit rozpočtované výdaje',
}

export interface AutomationInput {
  included: boolean
  targetId: string
  casesPerYear: number
  minutesBefore: number
  minutesAfter: number
  /** 0–1 */
  automatableShare: number
  implementationCost: number | null
  annualOperations: number | null
  humanOversightAnnual: number | null
  mode: AutomationMode
  /** Skutečně realizované snížení rozpočtových výdajů (Kč/rok), jen v režimu budgetCut. */
  realizedBudgetReduction: number | null
  /** Vyhnuté náklady budoucího náboru proti samostatnému referenčnímu scénáři (Kč/rok). */
  avoidedFutureHiring: number | null
  productiveHoursPerFte: number
  firstYearRecurringShare: number
}

export interface AutomationOutput {
  automatedCases: number
  hoursSaved: number
  fteCapacity: number
  speedup: number | null
  budgetSavings: number
  avoidedFutureCosts: number
  annualCosts: number
  netBudgetAnnual: number
  oneOff: number
  firstYear: number
  unknown: string[]
}

export function defaultAutomation(): AutomationInput {
  return {
    included: false,
    targetId: 'kap-346',
    casesPerYear: 200_000,
    minutesBefore: 45,
    minutesAfter: 15,
    automatableShare: 0.6,
    implementationCost: 40_000_000,
    annualOperations: 6_000_000,
    humanOversightAnnual: 4_000_000,
    mode: 'speed',
    realizedBudgetReduction: null,
    avoidedFutureHiring: null,
    productiveHoursPerFte: 1_600,
    firstYearRecurringShare: 0.5,
  }
}

export function calculateAutomation(a: AutomationInput): AutomationOutput {
  const share = Math.min(1, Math.max(0, a.automatableShare))
  const automatedCases = Math.round(Math.max(0, a.casesPerYear) * share)
  const deltaMin = Math.max(0, a.minutesBefore - a.minutesAfter)
  const hoursSaved = Math.round((automatedCases * deltaMin) / 60)
  const fteCapacity = a.productiveHoursPerFte > 0 ? Math.round((hoursSaved / a.productiveHoursPerFte) * 10) / 10 : 0
  const speedup = a.minutesAfter > 0 ? Math.round((a.minutesBefore / a.minutesAfter) * 10) / 10 : null
  const budgetSavings = a.mode === 'budgetCut' ? (a.realizedBudgetReduction ?? 0) : 0
  const avoidedFutureCosts = a.mode === 'avoidHiring' ? (a.avoidedFutureHiring ?? 0) : 0
  const annualCosts = (a.annualOperations ?? 0) + (a.humanOversightAnnual ?? 0)
  const netBudgetAnnual = budgetSavings - annualCosts
  const oneOff = a.implementationCost ?? 0
  const s = Math.min(1, Math.max(0, a.firstYearRecurringShare))
  const firstYear = Math.round(netBudgetAnnual * s) - oneOff
  const unknown: string[] = []
  if (a.implementationCost === null) unknown.push('Náklady zavedení')
  if (a.annualOperations === null) unknown.push('Roční provoz')
  if (a.humanOversightAnnual === null) unknown.push('Lidská kontrola')
  if (a.mode === 'budgetCut' && a.realizedBudgetReduction === null) unknown.push('Realizované snížení výdajů')
  if (a.mode === 'avoidHiring' && a.avoidedFutureHiring === null) unknown.push('Vyhnutý budoucí nábor')
  return {
    automatedCases,
    hoursSaved,
    fteCapacity,
    speedup,
    budgetSavings,
    avoidedFutureCosts,
    annualCosts,
    netBudgetAnnual,
    oneOff,
    firstYear,
    unknown,
  }
}

/**
 * Převede automatizaci na reformu pro souhrnný scénář.
 * Rozpočtová úspora vzniká jen v režimu „skutečně snížit výdaje“. Vyhnutý budoucí nábor
 * se do rozpočtové úspory nezapočítává — nesnižuje dnešní výdaje, jen budoucí referenční scénář.
 * Každý náklad je zadán právě jednou (provoz AI, lidská kontrola, vývoj).
 */
export function automationToReform(a: AutomationInput): Reform {
  const make = (): ReformParams => {
    const p = emptyParams()
    const v = { ...p.values }
    for (const k of Object.keys(v) as (keyof typeof v)[]) v[k] = 0
    v.payroll = a.mode === 'budgetCut' ? a.realizedBudgetReduction : 0
    v.aiOperations = a.annualOperations
    v.humanOversight = a.humanOversightAnnual
    v.systemDevelopment = a.implementationCost
    return { values: v, firstYearRecurringShare: a.firstYearRecurringShare, firstYearOneOffShare: 1 }
  }
  return {
    id: 'automation',
    targetId: a.targetId,
    action: 'automate',
    origin: 'automation',
    label: 'Automatizace agendy (modul AI a automatizace)',
    legalPlan: 'Agenda zůstává zachována; mění se způsob jejího výkonu.',
    note: AUTOMATION_MODE_LABEL[a.mode],
    params: Object.fromEntries(VARIANTS.map((v) => [v, make()])) as Record<Variant, ReformParams>,
  }
}
