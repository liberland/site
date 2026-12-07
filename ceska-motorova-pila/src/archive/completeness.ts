// Deterministická kontrola úplnosti podkladů pro modelový případ (nikoliv univerzální seznam).
import { fold, type ArchiveDocument } from './search.ts'

export type CheckStatus = 'splneno' | 'chybi' | 'nesoulad' | 'nevyzaduje-se' | 'k-overeni'

export interface ChecklistRule {
  id: string
  label: string
  basis: string
  docType: string | null
  kind: 'document' | 'not-required' | 'infrastructure' | 'human' | 'consistency' | 'owner-match'
  reason?: string
  fact?: string
}

export interface CheckResult {
  ruleId: string
  label: string
  basis: string
  status: CheckStatus
  detail: string
  evidenceDocIds: string[]
  missingItems: string[]
}

export const STATUS_LABEL: Record<CheckStatus, string> = {
  splneno: 'Splněno',
  chybi: 'Chybí',
  nesoulad: 'Nesoulad',
  'nevyzaduje-se': 'Nevyžaduje se (předpoklad modelu)',
  'k-overeni': 'K ověření úředníkem',
}

/** Vlastníci sítí uvedení ve výpisu z DTM (odstavce ve tvaru „… — vlastník X (fiktivní).“). */
export function infrastructureOwners(docs: ArchiveDocument[]): string[] {
  const dtm = docs.find((d) => d.type === 'vypis-dtm')
  if (!dtm) return []
  return dtm.paragraphs
    .map((p) => /vlastník\s+(.+?)(?:\s+\(fiktivní\))?\.?$/.exec(p)?.[1]?.trim())
    .filter((x): x is string => Boolean(x))
}

export function checkCompleteness(rules: ChecklistRule[], docs: ArchiveDocument[]): CheckResult[] {
  const byType = (t: string) => docs.filter((d) => d.type === t)
  return rules.map((r): CheckResult => {
    const base = { ruleId: r.id, label: r.label, basis: r.basis, evidenceDocIds: [] as string[], missingItems: [] as string[] }
    switch (r.kind) {
      case 'document': {
        const found = r.docType ? byType(r.docType) : []
        return found.length
          ? { ...base, status: 'splneno', detail: `Nalezeno: ${found.map((d) => d.title).join(', ')}.`, evidenceDocIds: found.map((d) => d.id) }
          : { ...base, status: 'chybi', detail: 'Podklad ve spisu chybí.', missingItems: [r.label] }
      }
      case 'not-required':
        return { ...base, status: 'nevyzaduje-se', detail: r.reason ?? '' }
      case 'human':
        return { ...base, status: 'k-overeni', detail: r.reason ?? '' }
      case 'infrastructure': {
        const owners = infrastructureOwners(docs)
        if (!owners.length) return { ...base, status: 'chybi', detail: 'Ve spisu chybí výpis z digitální technické mapy.', missingItems: ['Výpis z DTM'] }
        const statements = docs.filter((d) => d.type.startsWith('vyjadreni-'))
        const covered = owners.filter((o) => statements.some((s) => fold(s.facts.vlastnik_site ?? '') === fold(o)))
        const missing = owners.filter((o) => !covered.includes(o))
        return missing.length
          ? {
              ...base,
              status: 'chybi',
              detail: `DTM uvádí ${owners.length} vlastníky sítí; chybí vyjádření: ${missing.join(', ')}.`,
              missingItems: missing.map((m) => `Vyjádření vlastníka sítě: ${m}`),
              evidenceDocIds: statements.map((s) => s.id),
            }
          : { ...base, status: 'splneno', detail: `Vyjádření všech ${owners.length} vlastníků sítí z DTM jsou ve spisu.`, evidenceDocIds: statements.map((s) => s.id) }
      }
      case 'consistency': {
        const key = r.fact ?? 'parcela'
        const withFact = docs.filter((d) => d.facts[key])
        const values = [...new Set(withFact.map((d) => d.facts[key]))]
        return values.length <= 1
          ? { ...base, status: 'splneno', detail: `Ve ${withFact.length} podkladech shodně: ${values[0] ?? '—'}.`, evidenceDocIds: withFact.map((d) => d.id) }
          : { ...base, status: 'nesoulad', detail: `Podklady uvádějí různé hodnoty: ${values.join(' × ')}.`, evidenceDocIds: withFact.map((d) => d.id) }
      }
      case 'owner-match': {
        const applicant = byType('zadost')[0]?.facts.stavebnik
        const owners = docs.filter((d) => d.facts.vlastnik).map((d) => d.facts.vlastnik!)
        if (!applicant || !owners.length) return { ...base, status: 'k-overeni', detail: 'Nedostatek údajů pro porovnání.' }
        const ok = owners.every((o) => fold(o) === fold(applicant))
        return ok
          ? { ...base, status: 'splneno', detail: `Stavebník je uveden jako vlastník pozemku (${applicant}).` }
          : { ...base, status: 'nesoulad', detail: 'Stavebník není uveden jako vlastník — je potřeba souhlas vlastníka.' }
      }
    }
  })
}

export function summarize(results: CheckResult[]) {
  const missing = results.filter((r) => r.status === 'chybi' || r.status === 'nesoulad')
  return {
    complete: missing.length === 0,
    missingCount: missing.length,
    humanCount: results.filter((r) => r.status === 'k-overeni').length,
    okCount: results.filter((r) => r.status === 'splneno').length,
  }
}
