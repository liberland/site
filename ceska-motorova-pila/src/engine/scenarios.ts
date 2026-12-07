// Výchozí, demonstrační a syntetické scénáře a sestavení vstupu pro výpočet.
import {
  budgetNodes,
  defaultPropertyValues,
  entityById,
  political,
  scenariosData,
} from '../data/index.ts'
import type { Scenario } from '../schemas/scenario.ts'
import { reformSchema } from '../schemas/scenario.ts'
import { automationToReform, defaultAutomation } from './automation.ts'
import { calculateScenario } from './calculate.ts'
import { defaultDesu, desuToReform } from './desu.ts'
import { VARIANTS, type Reform, type ScenarioResult, type Variant } from './types.ts'

const stihly = political.profiles.find((p) => p.id === 'stihly-stat')!

/** Výchozí stav: všechny výdaje ponechány, nulová změna. Priority přednastavené, ale bez úspor. */
export function defaultScenario(): Scenario {
  return {
    name: 'Můj scénář',
    variant: 'mid',
    profileId: 'stihly-stat',
    weights: { ...stihly.weights } as Scenario['weights'],
    scoreOverrides: {},
    reforms: [],
    disposals: [],
    propertyValues: structuredClone(defaultPropertyValues),
    automation: defaultAutomation(),
    desu: defaultDesu(),
  }
}

const demo = scenariosData.demoScenario
const synthetic = scenariosData.syntheticTestModel

export function demoReforms(): Reform[] {
  return demo.reforms.map((r) => reformSchema.parse(r) as Reform)
}

export function syntheticReform(): Reform {
  return reformSchema.parse(synthetic.reform) as Reform
}

export function demoScenario(): Scenario {
  return {
    ...defaultScenario(),
    name: demo.title,
    reforms: demoReforms(),
    disposals: demo.disposals.map((d) => ({ ...d })),
  }
}

export function syntheticScenario(): Scenario {
  return { ...defaultScenario(), name: synthetic.title, reforms: [syntheticReform()] }
}

export const syntheticExpected = synthetic.expected as {
  netAnnual: Record<Variant, number>
  firstYear: Record<Variant, number>
}

/** Všechny reformy, které vstupují do výpočtu (uživatelské + zahrnutá automatizace a DESÚ). */
export function effectiveReforms(s: Scenario): Reform[] {
  const list: Reform[] = [...(s.reforms as Reform[])]
  if (s.automation.included) list.push(automationToReform(s.automation))
  if (s.desu.included) list.push(desuToReform(entityById['org-desu']!.payroll!, s.desu))
  return list
}

export function computeScenario(s: Scenario, variant: Variant = s.variant): ScenarioResult {
  return calculateScenario({
    variant,
    reforms: effectiveReforms(s),
    disposals: s.disposals,
    properties: s.propertyValues,
    nodes: budgetNodes,
  })
}

export function computeAllVariants(s: Scenario): Record<Variant, ScenarioResult> {
  return Object.fromEntries(VARIANTS.map((v) => [v, computeScenario(s, v)])) as Record<Variant, ScenarioResult>
}
