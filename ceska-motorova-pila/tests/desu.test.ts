import { describe, expect, it } from 'vitest'
import { calculateScenario } from '../src/engine/calculate.ts'
import { desuToReform, defaultDesu } from '../src/engine/desu.ts'
import { budgetNodes, defaultPropertyValues, entityById, payroll } from '../src/data/index.ts'
import { reform } from './helpers.ts'

const DESU = 74_593_317
const run = (reforms: ReturnType<typeof reform>[]) =>
  calculateScenario({ variant: 'mid', reforms, disposals: [], properties: defaultPropertyValues, nodes: budgetNodes })

describe('Případ DESÚ (zákon č. 215/2026 Sb.)', () => {
  it('historické platy DESÚ odpovídají zdroji', () => {
    expect(entityById['org-desu']!.payroll).toBe(DESU)
  })

  it('2. Pouhý převod agendy, zaměstnanců a majetku → automatická úspora přesně 0 Kč', () => {
    const r = run([desuToReform(DESU, { ...defaultDesu(), included: true })])
    expect(r.totals.netAnnual).toBe(0)
    expect(r.totals.removedRecurring - r.totals.dedupExcluded - r.totals.addedRecurring).toBe(0)
  })

  it('neznámé náklady přechodu zůstávají neznámé', () => {
    const r = run([desuToReform(DESU, defaultDesu())])
    expect(r.reforms[0]!.unknownFields).toEqual(['reorganization'])
    expect(r.totals.complete).toBe(false)
  })

  it('úspora vzniká jen při explicitní změně kapacity', () => {
    const r = run([desuToReform(DESU, { ...defaultDesu(), capacityReduction: 0.1 })])
    expect(r.totals.netAnnual).toBe(7_459_332)
  })

  it('platy DESÚ se nepřičítají k platům kapitoly 327 jako dodatečný výdaj', () => {
    const k327 = payroll.chapters.find((c) => c.chapterCode === 327)!.amount
    expect(entityById['kap-327']!.payroll).toBe(k327)
    expect(k327).toBe(713_603_096)
    expect(budgetNodes['org-desu']!.isAggregate).toBe(false)
    expect(budgetNodes['org-desu']!.parentId).toBe('kap-327')
    // Souběžný nárok na platy kapitoly 327 a DESÚ se nesčítá nad rámec doložitelného
    const both = run([
      reform('k327', 'kap-327', { payroll: 100_000_000 }),
      desuToReform(DESU, { ...defaultDesu(), capacityReduction: 0.5, transitionCosts: 0 }),
    ])
    expect(both.dedup.length).toBe(1)
    // Nárok kapitoly (100 mil.) může zahrnovat i snížení v DESÚ (37,3 mil.) → započte se 100 mil., ne 137,3 mil.
    expect(both.totals.netAnnual).toBe(100_000_000)
  })
})
