import { z } from 'zod'

export const ISO3 = z.string().regex(/^[A-Z]{3}$/, 'ISO 3166-1 alpha-3 code')
export const LAYER_IDS = ['economic-freedom', 'rule-of-law', 'personal-freedoms', 'ai-blockchain', 'liberland-footprint'] as const
export const LayerId = z.enum(LAYER_IDS)
export type LayerId = z.infer<typeof LayerId>

export const Source = z.object({
  id: z.string().min(1),
  publisher: z.string().min(1),
  title: z.string().min(1),
  datasetUrl: z.url(),
  apiUrl: z.url(),
  methodologyUrl: z.url(),
  license: z.string().min(1),
  licenseUrl: z.url(),
  frequency: z.string().min(1),
  comparability: z.string().min(1),
  version: z.string().min(1),
})
export type Source = z.infer<typeof Source>

export const Indicator = z.object({
  id: z.string().min(1),
  layer: LayerId,
  source: z.string().min(1),
  code: z.string().min(1),
  ciCodes: z.tuple([z.string(), z.string()]).optional(),
  name: z.string().min(1),
  unit: z.string().min(1),
  scale: z.object({ min: z.number(), max: z.number() }).refine((s) => s.max > s.min, 'scale.max must exceed scale.min'),
  direction: z.enum(['higher-is-better', 'lower-is-better', 'lower-is-smaller-state']),
  description: z.string().min(1),
})
export type Indicator = z.infer<typeof Indicator>

export const Observation = z
  .object({
    iso3: ISO3,
    indicatorId: z.string().min(1),
    year: z.number().int().min(1990).max(2100),
    // null = missing. A missing value is never stored or shown as 0.
    value: z.number().finite().nullable(),
    ci90: z.object({ lower: z.number(), upper: z.number() }).nullable(),
    status: z.enum(['observed', 'estimate', 'missing']),
    sourceUrl: z.url(),
  })
  .superRefine((o, ctx) => {
    if ((o.value === null) !== (o.status === 'missing')) ctx.addIssue({ code: 'custom', message: 'status "missing" iff value is null' })
    if (o.ci90 && o.value !== null && !(o.ci90.lower <= o.value && o.value <= o.ci90.upper))
      ctx.addIssue({ code: 'custom', message: 'value must lie inside its confidence interval' })
    if (o.ci90 && o.value === null) ctx.addIssue({ code: 'custom', message: 'missing value cannot have an interval' })
  })
export type Observation = z.infer<typeof Observation>

export const Layer = z.object({
  id: LayerId,
  primaryIndicator: z.string().nullable(),
  status: z.enum(['pilot', 'partial', 'no-verified-data', 'records']),
  note: z.string().min(1),
})
export type Layer = z.infer<typeof Layer>

export const FootprintCategory = z.enum(['state-recognition', 'official-contact', 'event-participation', 'representative-office'])
export const FootprintRecord = z.object({
  iso3: ISO3,
  category: FootprintCategory,
  date: z.iso.date(),
  summary: z.string().min(1),
  sourceUrl: z.url(),
  reviewedBy: z.string().min(1),
})
export const Footprint = z.object({
  categories: z.array(z.object({ id: FootprintCategory, definition: z.string().min(1) })),
  records: z.array(FootprintRecord),
  reviewNote: z.string().min(1),
})
export type Footprint = z.infer<typeof Footprint>

export const Provenance = z.enum(['verified', 'illustrative'])
export const CalcInput = z
  .object({
    id: z.enum(['cases', 'affectedShare', 'hoursSaved', 'costPerHour', 'adoptionYear1', 'implementationCost', 'operatingCost']),
    label: z.string().min(1),
    unit: z.string().min(1),
    default: z.number().finite(),
    min: z.number().finite(),
    max: z.number().finite(),
    step: z.number().positive(),
    provenance: Provenance,
    sourceId: z.string().optional(),
    sourceUrl: z.url().optional(),
    note: z.string().min(1),
  })
  .superRefine((i, ctx) => {
    if (i.provenance === 'verified' && !(i.sourceId && i.sourceUrl)) ctx.addIssue({ code: 'custom', message: `verified input ${i.id} needs sourceId and sourceUrl` })
    if (!(i.min <= i.default && i.default <= i.max)) ctx.addIssue({ code: 'custom', message: `default of ${i.id} outside [min,max]` })
  })
export type CalcInput = z.infer<typeof CalcInput>

const Cited = z.object({ text: z.string().min(1), cite: z.string().min(1), url: z.url() })

export const Reform = z.object({
  id: z.string().min(1),
  iso3: ISO3,
  title: z.string().min(1),
  status: z.literal('draft-for-review'),
  lastReviewed: z.iso.date(),
  sourceIds: z.array(z.string()).min(1),
  currentProcess: z.array(Cited).min(1),
  problem: z.array(Cited).min(1),
  proposal: z.array(z.string().min(1)).min(1),
  assumptions: z.array(z.string().min(1)).min(1),
  humanChecks: z.array(z.string().min(1)).min(1),
  notClaimed: z.array(z.string().min(1)).min(1),
  inputs: z.array(CalcInput).length(7),
})
export type Reform = z.infer<typeof Reform>
