// Schéma uživatelského scénáře pro uložení, export a import (verzované).
import { z } from 'zod'
import { PARAM_KEYS, type ParamKey } from '../engine/types.ts'
import { criterionKey } from './data.ts'

export const SCENARIO_SCHEMA = 'ceska-motorova-pila/scenario'
export const SCENARIO_SCHEMA_VERSION = 1

const kcN = z.number().int().nullable()
const share = z.number().min(0).max(1)
const variant = z.enum(['low', 'mid', 'high'])

const valuesShape = Object.fromEntries(PARAM_KEYS.map((k) => [k, kcN])) as Record<ParamKey, typeof kcN>

export const reformParamsSchema = z.object({
  values: z.object(valuesShape).strict(),
  firstYearRecurringShare: share,
  firstYearOneOffShare: share,
})

export const reformSchema = z.object({
  id: z.string().min(1).max(80),
  targetId: z.string().min(1).max(80),
  action: z.enum(['automate', 'merge', 'abolish', 'transfer', 'reduce-programme', 'end-programme', 'synthetic']),
  origin: z.enum(['user', 'demo', 'automation', 'desu', 'synthetic-test']),
  label: z.string().max(300),
  legalPlan: z.string().max(4000),
  note: z.string().max(4000),
  params: z.object({ low: reformParamsSchema, mid: reformParamsSchema, high: reformParamsSchema }),
})

export const propertyValuesSchema = z.object({
  marketValue: kcN,
  saleCosts: kcN,
  relocationCosts: kcN,
  newRentAnnual: kcN,
  avoidedOperatingAnnual: kcN,
})

export const scenarioSchema = z.object({
  name: z.string().max(200),
  variant,
  profileId: z.enum(['stihly-stat', 'neutralni']),
  weights: z.record(criterionKey, z.number().min(0).max(100)),
  scoreOverrides: z.record(z.string(), z.partialRecord(criterionKey, z.number().min(0).max(5).nullable())),
  reforms: z.array(reformSchema).max(500),
  disposals: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        propertyId: z.string().min(1).max(80),
        proposal: z.string().max(300),
        realizedFirstYear: z.boolean(),
      }),
    )
    .max(200),
  propertyValues: z.record(z.string(), propertyValuesSchema),
  automation: z.object({
    included: z.boolean(),
    targetId: z.string(),
    casesPerYear: z.number().min(0).max(1e9),
    minutesBefore: z.number().min(0).max(1e5),
    minutesAfter: z.number().min(0).max(1e5),
    automatableShare: share,
    implementationCost: kcN,
    annualOperations: kcN,
    humanOversightAnnual: kcN,
    mode: z.enum(['speed', 'avoidHiring', 'budgetCut']),
    realizedBudgetReduction: kcN,
    avoidedFutureHiring: kcN,
    productiveHoursPerFte: z.number().min(1).max(8760),
    firstYearRecurringShare: share,
  }),
  desu: z.object({
    included: z.boolean(),
    capacityReduction: share,
    extraBudgetReduction: z.number().int().min(0),
    transitionCosts: kcN,
  }),
})

export const scenarioFileSchema = z.object({
  schema: z.literal(SCENARIO_SCHEMA),
  schemaVersion: z.literal(SCENARIO_SCHEMA_VERSION),
  exportedAt: z.string(),
  dataVersion: z.string(),
  scenario: scenarioSchema,
})

export type Scenario = z.infer<typeof scenarioSchema>
export type ScenarioFile = z.infer<typeof scenarioFileSchema>
