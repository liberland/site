import { describe, expect, it } from 'vitest'
import { constructionCase } from '../src/data/index.ts'
import { makeSearchProvider, type ArchiveDocument } from '../src/archive/search.ts'
import { checkCompleteness, summarize, type ChecklistRule } from '../src/archive/completeness.ts'

const docs: ArchiveDocument[] = constructionCase.documents
const pending: ArchiveDocument[] = constructionCase.pendingDocuments
const rules: ChecklistRule[] = constructionCase.checklist

describe('Stavební archiv DEMO-2026-001', () => {
  it('16. Vyhledá dokument podle dotazu v přirozeném jazyce (s diakritikou i bez)', () => {
    const s = makeSearchProvider(docs, constructionCase.synonyms, constructionCase.intentRules)
    const a = s.search('Kdo je vlastníkem pozemku?')
    expect(a.length).toBeGreaterThan(0)
    expect(['D03', 'D04']).toContain(a[0]!.docId)
    expect(a[0]!.highlights.some((h) => h.match)).toBe(true)
    const b = s.search('deleni pozemku')
    expect(b[0]!.docId).toBe('D05')
    const c = s.search('výška hřebene')
    expect(c[0]!.docId).toBe('D02')
    // Synonymum: „majitel“ najde „vlastník“
    const d = s.search('majitel parcely')
    expect(d.some((h) => h.docId === 'D03' || h.docId === 'D04')).toBe(true)
    expect(s.search('a je to')).toEqual([])
  })

  it('17. Detekuje chybějící vyjádření vlastníka distribuční sítě elektřiny', () => {
    const r = checkCompleteness(rules, docs)
    const infra = r.find((x) => x.ruleId === 'C5')!
    expect(infra.status).toBe('chybi')
    expect(infra.missingItems.join(' ')).toContain('Demo Distribuce elektřiny')
    expect(summarize(r).complete).toBe(false)
    expect(r.find((x) => x.ruleId === 'C8')!.status).toBe('splneno')
  })

  it('18. Po doplnění podkladu se kontrola aktualizuje', () => {
    const r = checkCompleteness(rules, [...docs, ...pending])
    expect(r.find((x) => x.ruleId === 'C5')!.status).toBe('splneno')
    expect(summarize(r).complete).toBe(true)
    expect(summarize(r).humanCount).toBeGreaterThan(0)
    // Doplněný podklad je hned prohledávatelný
    const s = makeSearchProvider([...docs, ...pending], constructionCase.synonyms, constructionCase.intentRules)
    expect(s.search('rezervovaný příkon')[0]!.docId).toBe('D08')
  })

  it('odhalí nesoulad parcelního čísla', () => {
    const changed = docs.map((d) => (d.id === 'D02' ? { ...d, facts: { ...d.facts, parcela: '1287/99' } } : d))
    expect(checkCompleteness(rules, changed).find((x) => x.ruleId === 'C8')!.status).toBe('nesoulad')
  })
})
