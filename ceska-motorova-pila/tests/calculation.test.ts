import { describe, expect, it } from 'vitest'
import { calculateScenario, roundKc } from '../src/engine/calculate.ts'
import { budgetNodes, defaultPropertyValues, sampleTotals } from '../src/data/index.ts'
import { computeAllVariants, computeScenario, defaultScenario, syntheticExpected, syntheticScenario, demoScenario } from '../src/engine/scenarios.ts'
import { calculateAutomation, automationToReform, defaultAutomation } from '../src/engine/automation.ts'
import { scoreRange } from '../src/engine/ranking.ts'
import { VARIANTS } from '../src/engine/types.ts'
import { reform } from './helpers.ts'

const M = 1_000_000
const run = (reforms: ReturnType<typeof reform>[], extra: Partial<Parameters<typeof calculateScenario>[0]> = {}) =>
  calculateScenario({ variant: 'mid', reforms, disposals: [], properties: defaultPropertyValues, nodes: budgetNodes, ...extra })

describe('Výpočetní jádro', () => {
  it('1. Všechny položky ponechány → nulová změna rozpočtu', () => {
    const r = computeScenario(defaultScenario())
    expect(r.totals).toMatchObject({ netAnnual: 0, firstYear: 0, oneOffCosts: 0, oneOffIncome: 0, removedRecurring: 0, complete: true })
    for (const v of VARIANTS) expect(computeScenario(defaultScenario(), v).totals.netAnnual).toBe(0)
  })

  it('5. Prodej budovy nemění opakovanou roční úsporu', () => {
    const base = computeScenario(syntheticScenario())
    const s = syntheticScenario()
    s.disposals = [{ id: 'p1', propertyId: 'SYN-BUD-01', proposal: 'Test', realizedFirstYear: true }]
    const withSale = computeScenario(s)
    expect(withSale.totals.netAnnual).toBe(base.totals.netAnnual)
    expect(withSale.totals.oneOffIncome).toBe(20 * M)
    expect(withSale.totals.firstYear - base.totals.firstYear).toBe(20 * M)
  })

  it('6. Stejná budova ve dvou návrzích → žádný dvojí příjem', () => {
    const r = run([], {
      disposals: [
        { id: 'a', propertyId: 'SYN-BUD-01', proposal: 'Návrh A', realizedFirstYear: true },
        { id: 'b', propertyId: 'SYN-BUD-01', proposal: 'Návrh B', realizedFirstYear: true },
      ],
    })
    expect(r.totals.oneOffIncome).toBe(20 * M)
    expect(r.properties.filter((p) => p.counted)).toHaveLength(1)
    expect(r.warnings.some((w) => w.code === 'DUPLICATE_PROPERTY')).toBe(true)
  })

  it('7. Chybějící údaj zůstává neznámý (null), nenahrazuje se nulou', () => {
    const r = run([reform('x', 'kap-362', { payroll: 10 * M, severance: null })])
    expect(r.reforms[0]!.unknownFields).toContain('severance')
    expect(r.totals.complete).toBe(false)
    expect(r.totals.unknownCount).toBe(1)
    // Neznámá tržní hodnota nemovitosti zůstává neznámá
    expect(defaultPropertyValues['SYN-BUD-02']!.marketValue).toBeNull()
    const p = run([], { disposals: [{ id: 'd', propertyId: 'SYN-BUD-02', proposal: 't', realizedFirstYear: false }] })
    expect(p.properties[0]!.unknownFields).toContain('marketValue')
    expect(p.totals.complete).toBe(false)
  })

  it('8. Automatizace bez změny výdajů → nulová rozpočtová úspora platů', () => {
    const a = { ...defaultAutomation(), mode: 'speed' as const, realizedBudgetReduction: 50 * M }
    const out = calculateAutomation(a)
    expect(out.hoursSaved).toBeGreaterThan(0)
    expect(out.budgetSavings).toBe(0)
    const r = run([automationToReform(a)])
    expect(r.reforms[0]!.removedRecurring).toBe(0)
    // Ani vyhnutý budoucí nábor není rozpočtovou úsporou
    const h = calculateAutomation({ ...a, mode: 'avoidHiring', avoidedFutureHiring: 30 * M })
    expect(h.budgetSavings).toBe(0)
    expect(h.avoidedFutureCosts).toBe(30 * M)
  })

  it('9. Náklady automatizace převyšující úspory → záporný výsledek', () => {
    const a = { ...defaultAutomation(), mode: 'budgetCut' as const, realizedBudgetReduction: 5 * M, annualOperations: 6 * M, humanOversightAnnual: 4 * M }
    expect(calculateAutomation(a).netBudgetAnnual).toBe(-5 * M)
    const r = run([automationToReform(a)])
    expect(r.totals.netAnnual).toBe(-5 * M)
    expect(r.totals.firstYear).toBeLessThan(0)
  })

  it('10. Přesun agendy: náklady zachované agendy se zachovají a neodečítají dvakrát', () => {
    // Agenda 30 mil. přechází jinam: odchází 30 mil., pokračuje 30 mil. → čistě 0
    const r = run([reform('t', 'kap-355', { payroll: 30 * M, retainedStaff: 30 * M }, { action: 'transfer' })])
    expect(r.totals.netAnnual).toBe(0)
    expect(r.reforms[0]!.claims.personnel).toBe(0)
    // Částečné snížení: odchází 30, pokračuje 24 → úspora 6
    const p = run([reform('t', 'kap-355', { payroll: 30 * M, retainedStaff: 24 * M, successorAgenda: 1 * M }, { action: 'transfer' })])
    expect(p.totals.netAnnual).toBe(5 * M)
  })

  it('11. Výpadek souvisejících příjmů snižuje čistý fiskální přínos', () => {
    const base = run([reform('r', 'kap-344', { payroll: 10 * M })])
    const loss = run([reform('r', 'kap-344', { payroll: 10 * M, relatedRevenueLoss: 4 * M, externalFundingLoss: 1 * M })])
    expect(base.totals.netAnnual - loss.totals.netAnnual).toBe(5 * M)
    expect(loss.totals.netAnnual).toBe(5 * M)
  })

  it('12. Částečná realizace v prvním roce', () => {
    const r = run([reform('r', 'kap-344', { payroll: 10 * M, severance: 3 * M }, { share: 0.25, oneOffShare: 1 })])
    expect(r.totals.netAnnual).toBe(10 * M)
    expect(r.totals.firstYear).toBe(2_500_000 - 3 * M)
    expect(roundKc(2.5)).toBe(3)
    expect(roundKc(-2.5)).toBe(-3)
  })

  it('13. Nízký, střední a vysoký scénář odpovídají syntetickým testovacím hodnotám', () => {
    const all = computeAllVariants(syntheticScenario())
    for (const v of VARIANTS) {
      expect(all[v].totals.netAnnual).toBe(syntheticExpected.netAnnual[v])
      expect(all[v].totals.firstYear).toBe(syntheticExpected.firstYear[v])
    }
    expect(all.low.totals.firstYear).toBe(-5_500_000)
    expect(all.mid.totals.firstYear).toBe(0)
    expect(all.high.totals.firstYear).toBe(5_500_000)
  })

  it('záporná čistá úspora se zobrazí (neořezává se na nulu)', () => {
    const r = run([reform('n', 'kap-344', { payroll: 1 * M, aiOperations: 3 * M })])
    expect(r.totals.netAnnual).toBe(-2 * M)
  })

  it('platy nad doložený rozsah se ořežou a upozorní', () => {
    const r = run([reform('c', 'kap-359', { payroll: 999 * M })])
    expect(r.reforms[0]!.removedRecurring).toBe(15_562_806)
    expect(r.warnings.some((w) => w.code === 'CAPPED')).toBe(true)
  })

  it('chráněná funkce a chybějící právní plán vyvolají upozornění', () => {
    const r = run([reform('p', 'kap-375', { payroll: 1 * M }, { action: 'abolish', legalPlan: '' })])
    const codes = r.warnings.map((w) => w.code)
    expect(codes).toContain('PROTECTED')
    expect(codes).toContain('NO_LEGAL_PLAN')
  })

  it('demonstrační scénář je neúplný kvůli neznámým nákladům ukončení smluv', () => {
    const r = computeScenario(demoScenario())
    expect(r.totals.complete).toBe(false)
    expect(r.totals.oneOffIncome).toBe(20 * M)
    expect(r.totals.netAnnual).toBeGreaterThan(0)
  })

  it('součty vzorku: 27 kapitol, nepřičítají se platy organizačních složek', () => {
    expect(sampleTotals.chapters).toBe(27)
    expect(sampleTotals.payroll).toBe(38_347_253_376)
  })
})

describe('Hodnocení priorit', () => {
  const w = { legalNecessityLow: 25, citizenImpactLow: 25, duplication: 20, poorResults: 15, cheaperAlternative: 15 }
  it('normalizuje váhy a počítá interval pro neznámá kritéria', () => {
    const s = scoreRange(w, { legalNecessityLow: 4, citizenImpactLow: 3, duplication: null, poorResults: null, cheaperAlternative: 4 })
    expect(s.coverage).toBeCloseTo(0.65)
    expect(s.low).toBe(47)
    expect(s.high).toBe(82)
    expect(s.point).toBeNull()
  })
  it('nulový součet vah → skóre není definované', () => {
    const z = { legalNecessityLow: 0, citizenImpactLow: 0, duplication: 0, poorResults: 0, cheaperAlternative: 0 }
    expect(scoreRange(z, {}).defined).toBe(false)
  })
  it('úplné hodnocení dává bodové skóre; dvojnásobné váhy nemění výsledek', () => {
    const sc = { legalNecessityLow: 5, citizenImpactLow: 5, duplication: 0, poorResults: 0, cheaperAlternative: 5 }
    expect(scoreRange(w, sc).point).toBe(65)
    const w2 = Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v * 2])) as typeof w
    expect(scoreRange(w2, sc).point).toBe(65)
  })
})
