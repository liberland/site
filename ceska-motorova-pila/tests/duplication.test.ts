import { describe, expect, it } from 'vitest'
import { calculateScenario } from '../src/engine/calculate.ts'
import { budgetNodes, defaultPropertyValues } from '../src/data/index.ts'
import type { BudgetNode } from '../src/engine/types.ts'
import { reform } from './helpers.ts'

const M = 1_000_000
const run = (reforms: ReturnType<typeof reform>[], nodes: Record<string, BudgetNode> = budgetNodes) =>
  calculateScenario({ variant: 'mid', reforms, disposals: [], properties: defaultPropertyValues, nodes })

// Modelový příklad ze zadání: ministerstvo 100 mil., z toho program A 40 mil.
const nodes: Record<string, BudgetNode> = {
  min: { id: 'min', chapterCode: 900, isAggregate: true, parentId: null, totalAmount: 100 * M, payroll: 20 * M, pools: ['personnel', 'nonPersonnel'], synthetic: false, protectedFunction: false, legallyMandatory: false, name: 'Ministerstvo' },
  progA: { id: 'progA', chapterCode: 900, isAggregate: false, parentId: 'min', totalAmount: 40 * M, payroll: null, pools: ['personnel', 'nonPersonnel'], synthetic: false, protectedFunction: false, legallyMandatory: false, name: 'Program A' },
  progB: { id: 'progB', chapterCode: 900, isAggregate: false, parentId: 'min', totalAmount: 30 * M, payroll: null, pools: ['personnel', 'nonPersonnel'], synthetic: false, protectedFunction: false, legallyMandatory: false, name: 'Program B' },
}

describe('Zákaz dvojího započtení', () => {
  it('3. Škrt úřadu a jeho programu: 100 + 40 nesmí dát 140', () => {
    const r = run(
      [
        reform('ministerstvo', 'min', { payroll: 20 * M, operations: 10 * M, subsidies: 70 * M }, { action: 'abolish' }),
        reform('programA', 'progA', { subsidies: 40 * M }, { action: 'end-programme' }),
      ],
      nodes,
    )
    expect(r.totals.removedRecurring - r.totals.dedupExcluded).toBe(100 * M)
    expect(r.totals.netAnnual).toBe(100 * M)
    expect(r.dedup).toHaveLength(1)
    expect(r.dedup[0]!.excluded).toBe(40 * M)
  })

  it('zrušení úřadu samo o sobě nezahrnuje jeho programy', () => {
    const r = run([reform('ministerstvo', 'min', { payroll: 20 * M }, { action: 'abolish' })], nodes)
    expect(r.totals.netAnnual).toBe(20 * M)
  })

  it('různé programy téže kapitoly se sčítají (nepřekrývají se)', () => {
    const r = run([reform('a', 'progA', { subsidies: 40 * M }), reform('b', 'progB', { subsidies: 30 * M })], nodes)
    expect(r.totals.netAnnual).toBe(70 * M)
    expect(r.dedup).toHaveLength(0)
  })

  it('4. Překryv programového a druhového členění: provozní výdaje kapitoly + program se nesčítají', () => {
    // Kapitola 334: nárok na „provozní a další výdaje“ (druhové členění) + ukončení programu Z3408 (programové členění)
    const r = run([
      reform('mk-druhove', 'kap-334', { operations: 500 * M }),
      reform('z3408', 'prog-Z3408', { subsidies: 784_653_000 }, { action: 'end-programme' }),
    ])
    expect(r.totals.removedRecurring - r.totals.dedupExcluded).toBe(784_653_000)
    expect(r.dedup[0]!.pool).toBe('nonPersonnel')
    // Personální výdaje kapitoly a dotace programu jsou různé fondy → sčítají se
    const p = run([reform('mk-plat', 'kap-334', { payroll: 10 * M }), reform('z3408', 'prog-Z3408', { subsidies: 100 * M })])
    expect(p.totals.netAnnual).toBe(110 * M)
  })

  it('dvě reformy téže položky se nesčítají', () => {
    const r = run([reform('a', 'prog-Z3409', { subsidies: 100 * M }), reform('b', 'prog-Z3409', { subsidies: 50 * M })])
    expect(r.totals.removedRecurring - r.totals.dedupExcluded).toBe(100 * M)
  })

  it('program nelze škrtnout nad jeho skutečné čerpání', () => {
    const r = run([reform('a', 'prog-Z1509', { subsidies: 50 * M })])
    expect(r.totals.removedRecurring).toBe(12_985_000)
  })

  it('syntetické položky mimo strom rozpočtu se nededuplikují', () => {
    const r = run([reform('s1', 'syn-model', { payroll: 5 * M }), reform('s2', 'syn-model', { payroll: 5 * M })])
    expect(r.dedup).toHaveLength(0)
  })
})
