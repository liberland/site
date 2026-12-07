// Načtení a validace verzovaných dat. Oficiální data se nikdy nepřepisují uživatelským scénářem.
import budgetJson from '../../data/official/budget-2025.json'
import payrollJson from '../../data/official/payroll-2025.json'
import programmesJson from '../../data/official/programmes-2025.json'
import institutionsJson from '../../data/assumptions/institutions.json'
import profileJson from '../../data/assumptions/political-profile.json'
import scenariosJson from '../../data/assumptions/scenarios.json'
import propertiesJson from '../../data/synthetic/properties.json'
import caseJson from '../../data/synthetic/construction-case.json'
import sourcesJson from '../../data/sources.json'
import manifestJson from '../../data/import-manifest.json'
import {
  budgetFile,
  constructionCaseFile,
  institutionsFile,
  payrollFile,
  politicalProfileFile,
  programmesFile,
  propertiesFile,
} from '../schemas/data.ts'
import type { BudgetNode, PropertyValues } from '../engine/types.ts'

export const budget = budgetFile.parse(budgetJson)
export const payroll = payrollFile.parse(payrollJson)
export const programmes = programmesFile.parse(programmesJson).programmes
export const institutions = institutionsFile.parse(institutionsJson)
export const political = politicalProfileFile.parse(profileJson)
export const propertiesData = propertiesFile.parse(propertiesJson)
export const scenariosData = scenariosJson
export const constructionCase = constructionCaseFile.parse(caseJson)
export const sources = sourcesJson.sources
export const manifest = manifestJson

export type EntityKind = 'chapter' | 'programme' | 'orgUnit' | 'synthetic'

export interface SourceLink {
  label: string
  url: string
}

export interface Entity {
  id: string
  kind: EntityKind
  chapterCode: number | null
  code: string
  name: string
  shortName: string
  /** Skutečné výdaje 2025 (Kč); u organizační složky neznámé. */
  amount: number | null
  payroll: number | null
  employees: number | null
  parentId: string | null
  children: string[]
  sources: SourceLink[]
  agendas: string
  legalConstraints: string
  legallyMandatory: boolean
  protectedFunction: boolean
  group: string
}

const info = (id: string) => institutions.institutions[id]

const chapters: Entity[] = budget.chapters.map((c) => {
  const pay = payroll.chapters.find((p) => p.chapterCode === c.chapterCode)
  const emp = payroll.employees.find((p) => p.chapterCode === c.chapterCode)
  const i = info(c.id)
  return {
    id: c.id,
    kind: 'chapter',
    chapterCode: c.chapterCode,
    code: String(c.chapterCode),
    name: c.name,
    shortName: i?.shortName ?? c.name,
    amount: c.amount,
    payroll: pay?.amount ?? null,
    employees: emp?.amount ?? null,
    parentId: null,
    children: [
      ...programmes.filter((p) => p.parentId === c.id).map((p) => p.id),
      ...payroll.orgUnits.filter((o) => o.chapterCode === c.chapterCode).map((o) => o.id),
    ],
    sources: [
      { label: `${c.source.table}, s. ${c.source.page}`, url: c.source.url },
      ...(pay ? [{ label: `${pay.source.table}, s. ${pay.source.page}`, url: pay.source.url }] : []),
      ...(emp ? [{ label: `${emp.source.table}, s. ${emp.source.page}`, url: emp.source.url }] : []),
    ],
    agendas: i?.agendas ?? '',
    legalConstraints: i?.legalConstraints ?? '',
    legallyMandatory: i?.legallyMandatory ?? true,
    protectedFunction: i?.protectedFunction ?? false,
    group: i?.group ?? 'ustredni-urad',
  }
})

const programmeEntities: Entity[] = programmes.map((p) => {
  const i = info(p.id)
  return {
    id: p.id,
    kind: 'programme',
    chapterCode: p.chapterCode,
    code: p.programmeCode,
    name: p.name,
    shortName: i?.shortName ?? p.name,
    amount: p.amount,
    payroll: null,
    employees: null,
    parentId: p.parentId,
    children: [],
    sources: [{ label: `${p.source.table}, s. ${p.source.page}`, url: p.source.url }],
    agendas: i?.agendas ?? '',
    legalConstraints: i?.legalConstraints ?? '',
    legallyMandatory: i?.legallyMandatory ?? false,
    protectedFunction: false,
    group: 'program',
  }
})

const orgUnitEntities: Entity[] = payroll.orgUnits.map((o) => {
  const i = info(o.id)
  return {
    id: o.id,
    kind: 'orgUnit',
    chapterCode: o.chapterCode,
    code: 'DESÚ',
    name: o.name,
    shortName: i?.shortName ?? o.name,
    amount: null,
    payroll: o.amount,
    employees: null,
    parentId: `kap-${o.chapterCode}`,
    children: [],
    sources: [{ label: `${o.source.table}, s. ${o.source.page}`, url: o.source.url }],
    agendas: i?.agendas ?? '',
    legalConstraints: i?.legalConstraints ?? '',
    legallyMandatory: true,
    protectedFunction: false,
    group: 'ustredni-urad',
  }
})

const syntheticEntity: Entity = {
  id: 'syn-model',
  kind: 'synthetic',
  chapterCode: null,
  code: 'SYN',
  name: 'Syntetický testovací model',
  shortName: 'Syntetický model',
  amount: null,
  payroll: null,
  employees: null,
  parentId: null,
  children: [],
  sources: [],
  agendas: 'Výhradně syntetická data pro ověření výpočtu.',
  legalConstraints: '',
  legallyMandatory: false,
  protectedFunction: false,
  group: 'synteticke',
}

export const entities: Entity[] = [...chapters, ...programmeEntities, ...orgUnitEntities, syntheticEntity]
export const entityById: Record<string, Entity> = Object.fromEntries(entities.map((e) => [e.id, e]))
export const chapterEntities = chapters

export function toBudgetNodes(list: Entity[]): Record<string, BudgetNode> {
  return Object.fromEntries(
    list.map((e) => [
      e.id,
      {
        id: e.id,
        chapterCode: e.chapterCode,
        isAggregate: e.kind === 'chapter',
        parentId: e.parentId,
        totalAmount: e.amount,
        payroll: e.payroll,
        pools: ['personnel', 'nonPersonnel'],
        synthetic: e.kind === 'synthetic',
        protectedFunction: e.protectedFunction,
        legallyMandatory: e.legallyMandatory,
        name: e.name,
      } satisfies BudgetNode,
    ]),
  )
}
export const budgetNodes = toBudgetNodes(entities)

export const defaultPropertyValues: Record<string, PropertyValues> = Object.fromEntries(
  propertiesData.properties.map((p) => [
    p.id,
    {
      marketValue: p.marketValue,
      saleCosts: p.saleCosts,
      relocationCosts: p.relocationCosts,
      newRentAnnual: p.newRentAnnual,
      avoidedOperatingAnnual: p.avoidedOperatingAnnual,
    },
  ]),
)

export const contextValue = (id: string) => budget.context.find((c) => c.id === id)!

/** Součty vzorku. Platy organizačních složek jsou součástí platů kapitol, proto se nepřičítají. */
export const sampleTotals = {
  chapters: chapters.length,
  expenditure: chapters.reduce((a, c) => a + (c.amount ?? 0), 0),
  payroll: chapters.reduce((a, c) => a + (c.payroll ?? 0), 0),
  employees: chapters.reduce((a, c) => a + (c.employees ?? 0), 0),
  stateExpenditure: budget.stateTotalExpenditure,
}
