// Hodnocení priority přezkumu. Politický nástroj, nikoliv audit hospodárnosti.
import type { CriterionKey } from '../schemas/data.ts'

export const CRITERIA: CriterionKey[] = ['legalNecessityLow', 'citizenImpactLow', 'duplication', 'poorResults', 'cheaperAlternative']

export interface ScoreRange {
  /** false, pokud je součet vah nulový — skóre pak není definované. */
  defined: boolean
  low: number | null
  high: number | null
  /** Bodové skóre jen při úplném pokrytí kritérií. */
  point: number | null
  /** Podíl vah kritérií se známým hodnocením (0–1). */
  coverage: number
}

const MAX = 5

/**
 * Skóre 0–100. Váhy se normalizují jejich aktuálním součtem.
 * Neznámé kritérium: dolní mez počítá s 0, horní mez s 5; vstup sám zůstává neznámý.
 */
export function scoreRange(
  weights: Record<CriterionKey, number>,
  scores: Partial<Record<CriterionKey, number | null>>,
): ScoreRange {
  const total = CRITERIA.reduce((a, k) => a + Math.max(0, weights[k] ?? 0), 0)
  if (total === 0) return { defined: false, low: null, high: null, point: null, coverage: 0 }
  let low = 0
  let high = 0
  let known = 0
  for (const k of CRITERIA) {
    const w = Math.max(0, weights[k] ?? 0) / total
    const s = scores[k]
    if (s === null || s === undefined) {
      high += w * MAX
    } else {
      const c = Math.min(MAX, Math.max(0, s))
      low += w * c
      high += w * c
      known += w
    }
  }
  const r = (x: number) => Math.round((x / MAX) * 1000) / 10
  return { defined: true, low: r(low), high: r(high), point: known >= 1 - 1e-9 ? r(low) : null, coverage: known }
}
