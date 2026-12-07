// Zod schémata pro verzované datové soubory. Bez závislostí na Reactu ani Vite,
// aby je mohl použít i validační skript v Node.
import { z } from 'zod'

export const kc = z.number().int({ message: 'Částka musí být v celých Kč.' })
export const maybeKc = kc.nullable()

export const sourceRef = z.object({
  url: z.url(),
  document: z.string().min(1),
  table: z.string().min(1),
  page: z.number().int().positive(),
  column: z.string().min(1),
})

const officialBase = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/i),
  referenceYear: z.literal(2025),
  name: z.string().min(1),
  amount: z.number().int(),
  unit: z.enum(['CZK', 'osoby']),
  kind: z.literal('official'),
  expenditureType: z.string().min(1),
  isAggregate: z.boolean(),
  source: sourceRef,
  verification: z.enum(['overeno-importem', 'overeno-rucne', 'neovereno']),
  precision: z.string().min(1),
  limitations: z.array(z.string()),
})

export const chapterRecord = officialBase.extend({
  chapterCode: z.number().int().min(300).max(399),
  currentExpenditure: z.number().int(),
  capitalExpenditure: z.number().int(),
  parentId: z.null(),
})
export const budgetFile = z.object({
  stateTotalExpenditure: z.number().int().positive(),
  context: z.array(officialBase),
  chapters: z.array(chapterRecord).min(1),
})

export const childRecord = officialBase.extend({
  chapterCode: z.number().int(),
  parentId: z.string().min(1),
})
export const payrollFile = z.object({
  chapters: z.array(childRecord),
  orgUnits: z.array(childRecord),
  employees: z.array(childRecord),
})
export const programmeRecord = childRecord.extend({
  programmeCode: z.string().regex(/^[A-Z]\d{4}$/),
  officialName: z.string(),
})
export const programmesFile = z.object({ programmes: z.array(programmeRecord) })

export const criterionKey = z.enum(['legalNecessityLow', 'citizenImpactLow', 'duplication', 'poorResults', 'cheaperAlternative'])
export type CriterionKey = z.infer<typeof criterionKey>
export const score = z.number().min(0).max(5).nullable()

export const priorityCategory = z.enum(['vysoka', 'stredni', 'opatrna', 'chranena', 'nehodnoceno'])
export type PriorityCategory = z.infer<typeof priorityCategory>

export const assessment = z.object({
  category: priorityCategory,
  categoryReason: z.string(),
  scores: z.record(criterionKey, score),
  explanations: z.record(criterionKey, z.string()),
})
export type Assessment = z.infer<typeof assessment>

export const politicalProfileFile = z.object({
  kind: z.literal('political-assumption'),
  criteria: z.array(z.object({ key: criterionKey, label: z.string(), help: z.string() })),
  profiles: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      weights: z.record(criterionKey, z.number().min(0)),
      assessments: z.record(z.string(), assessment),
    }),
  ),
})

export const institutionsFile = z.object({
  kind: z.literal('editorial'),
  note: z.string(),
  institutions: z.record(
    z.string(),
    z.object({
      shortName: z.string(),
      agendas: z.string(),
      legalConstraints: z.string(),
      legallyMandatory: z.boolean(),
      protectedFunction: z.boolean(),
      group: z.enum(['ministerstvo', 'ustredni-urad', 'regulator', 'agentura', 'ustavni-organ', 'program']),
    }),
  ),
})

export const propertyRecord = z.object({
  id: z.string(),
  kind: z.literal('synthetic'),
  name: z.string(),
  legalTitle: z.string(),
  currentUse: z.string(),
  surplus: z.enum(['predpoklad-nepotrebna', 'neovereno', 'potrebna']),
  marketValue: maybeKc,
  saleCosts: maybeKc,
  relocationCosts: maybeKc,
  newRentAnnual: maybeKc,
  avoidedOperatingAnnual: maybeKc,
  expectedSaleDate: z.string().nullable(),
  verification: z.literal('synteticky-priklad'),
  note: z.string(),
})
export type PropertyRecord = z.infer<typeof propertyRecord>
export const propertiesFile = z.object({ kind: z.literal('synthetic'), note: z.string(), properties: z.array(propertyRecord) })

const archiveDoc = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  date: z.string(),
  issuer: z.string(),
  facts: z.record(z.string(), z.string()),
  paragraphs: z.array(z.string()).min(1),
})
export const constructionCaseFile = z.object({
  kind: z.literal('synthetic'),
  caseId: z.string(),
  title: z.string(),
  assumptions: z.array(z.string()),
  legalSources: z.array(z.object({ label: z.string(), url: z.url() })),
  documents: z.array(archiveDoc),
  pendingDocuments: z.array(archiveDoc),
  checklist: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      basis: z.string(),
      docType: z.string().nullable(),
      kind: z.enum(['document', 'not-required', 'infrastructure', 'human', 'consistency', 'owner-match']),
      reason: z.string().optional(),
      fact: z.string().optional(),
    }),
  ),
  humanReview: z.array(z.string()),
  synonyms: z.array(z.array(z.string())),
  exampleQueries: z.array(z.string()),
  intentRules: z.array(
    z.object({ id: z.string(), pattern: z.string(), alsoRequires: z.string(), boostTypes: z.array(z.string()), explanation: z.string() }),
  ),
})
