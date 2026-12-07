// Zákaz dvojího započtení.
//
// Kapitola je agregace. Programy a organizační složky jsou její atomické, vzájemně se
// nepřekrývající podřízené jednotky. Programové a druhové členění jsou různé pohledy na
// stejné výdaje a spolehlivou mapu jejich překryvu nemáme. Proto platí:
//
//  D1  Nárok na úsporu se eviduje ve dvou fondech kapitoly: personální a nepersonální.
//      Personální nárok = platy + ostatní personální výdaje + odvody − zachovaní/převedení zaměstnanci.
//  D2  Nároky atomických jednotek se sčítají (různé programy nebo složky se nepřekrývají);
//      více reforem téže atomické jednotky se nesčítá — započte se nejvyšší z nich.
//  D3  Nárok na úrovni kapitoly (agregace) se s nároky jejích podřízených jednotek ani s jinými
//      nároky na úrovni kapitoly nesčítá: v každém fondu se započte max(součet atomických, největší agregovaný).
//      Jde o konzervativní dolní mez sjednocení — rozdíl se vyloučí a zobrazí jako konflikt.
//  D4  Syntetické položky mimo strom rozpočtu se deduplikaci nepodrobují.

import type { BudgetNode, DedupAdjustment, ParamKey, Pool, Reform, ReformResult } from './types.ts'

const POOL_LABEL: Record<Pool, string> = { personnel: 'personálních', nonPersonnel: 'nepersonálních' }

export function poolClaims(v: Record<ParamKey, number | null>): Record<Pool, number> {
  const personnel = (v.payroll ?? 0) + (v.otherPersonnel ?? 0) + (v.employerContributions ?? 0) - (v.retainedStaff ?? 0)
  return {
    personnel: Math.max(0, personnel),
    nonPersonnel: (v.operations ?? 0) + (v.subsidies ?? 0) + (v.otherRecurring ?? 0),
  }
}

export function deduplicate(
  reforms: Reform[],
  results: ReformResult[],
  nodes: Record<string, BudgetNode>,
): DedupAdjustment[] {
  type Entry = { reformId: string; targetId: string; aggregate: boolean; claim: number }
  const groups = new Map<string, { chapterCode: number; pool: Pool; entries: Entry[] }>()

  reforms.forEach((r, i) => {
    const node = nodes[r.targetId]
    const res = results[i]
    if (!node || !res || node.synthetic || node.chapterCode === null) return
    for (const pool of ['personnel', 'nonPersonnel'] as const) {
      const claim = res.claims[pool]
      if (claim <= 0) continue
      const key = `${node.chapterCode}:${pool}`
      const g = groups.get(key) ?? { chapterCode: node.chapterCode, pool, entries: [] }
      g.entries.push({ reformId: r.id, targetId: r.targetId, aggregate: node.isAggregate, claim })
      groups.set(key, g)
    }
  })

  const out: DedupAdjustment[] = []
  for (const g of groups.values()) {
    const claimed = g.entries.reduce((a, e) => a + e.claim, 0)
    const perAtomic = new Map<string, number>()
    for (const e of g.entries.filter((e) => !e.aggregate)) {
      perAtomic.set(e.targetId, Math.max(perAtomic.get(e.targetId) ?? 0, e.claim))
    }
    const atomicSum = [...perAtomic.values()].reduce((a, b) => a + b, 0)
    const maxAggregate = Math.max(0, ...g.entries.filter((e) => e.aggregate).map((e) => e.claim))
    const counted = Math.max(atomicSum, maxAggregate)
    const excluded = claimed - counted
    if (excluded > 0) {
      out.push({
        chapterCode: g.chapterCode,
        pool: g.pool,
        reformIds: g.entries.map((e) => e.reformId),
        claimed,
        counted,
        excluded,
        explanation:
          `Kapitola ${g.chapterCode}: ${g.entries.length} návrhů uplatňuje nárok na stejné ${POOL_LABEL[g.pool]} výdaje. ` +
          `Protože nelze doložit, že se nepřekrývají, započte se jen ${formatPlain(counted)} Kč z ${formatPlain(claimed)} Kč.`,
      })
    }
  }
  return out.sort((a, b) => a.chapterCode - b.chapterCode || a.pool.localeCompare(b.pool))
}

function formatPlain(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
