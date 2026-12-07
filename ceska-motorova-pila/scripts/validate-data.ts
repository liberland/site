// Validace verzovaných dat: schémata, kontrolní součty, křížová kontrola se zadáním a vnitřní konzistence.
// Použití: node scripts/validate-data.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  budgetFile,
  constructionCaseFile,
  institutionsFile,
  payrollFile,
  politicalProfileFile,
  programmesFile,
  propertiesFile,
} from '../src/schemas/data.ts'
import { BRIEF_CHAPTERS, BRIEF_DESU_PAYROLL, BRIEF_PROGRAMMES } from './expected-from-brief.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const json = (p: string) => JSON.parse(read(p))
const errors: string[] = []
const check = (cond: boolean, msg: string) => {
  if (!cond) errors.push(msg)
}

const budget = budgetFile.parse(json('data/official/budget-2025.json'))
const payroll = payrollFile.parse(json('data/official/payroll-2025.json'))
const programmes = programmesFile.parse(json('data/official/programmes-2025.json')).programmes
const institutions = institutionsFile.parse(json('data/assumptions/institutions.json'))
const political = politicalProfileFile.parse(json('data/assumptions/political-profile.json'))
propertiesFile.parse(json('data/synthetic/properties.json'))
constructionCaseFile.parse(json('data/synthetic/construction-case.json'))
const manifest = json('data/import-manifest.json')

// 1) Kontrolní součty souborů podle manifestu
for (const f of manifest.outputFiles as { file: string; sha256: string }[]) {
  const h = createHash('sha256').update(read(f.file)).digest('hex')
  check(h === f.sha256, `${f.file}: SHA-256 neodpovídá manifestu (data změněna mimo importér?)`)
}
const sum = (xs: { amount: number }[]) => xs.reduce((a, b) => a + b.amount, 0)
check(sum(budget.chapters) === manifest.valueChecksums.chaptersTotalKc, 'Součet výdajů kapitol neodpovídá manifestu')
check(sum(payroll.chapters) === manifest.valueChecksums.payrollTotalKc, 'Součet platů neodpovídá manifestu')
check(sum(programmes) === manifest.valueChecksums.programmesTotalKc, 'Součet programů neodpovídá manifestu')

// 2) Křížová kontrola s hodnotami ze zadání
check(budget.chapters.length === 27, `Očekáváno 27 kapitol, nalezeno ${budget.chapters.length}`)
for (const [code, , total, pay] of BRIEF_CHAPTERS) {
  const c = budget.chapters.find((x) => x.chapterCode === code)
  const p = payroll.chapters.find((x) => x.chapterCode === code)
  check(c?.amount === total, `Kapitola ${code}: výdaje ${c?.amount} ≠ zadání ${total}`)
  check(p?.amount === pay, `Kapitola ${code}: platy ${p?.amount} ≠ zadání ${pay}`)
}
for (const [code, amount] of BRIEF_PROGRAMMES) {
  check(programmes.find((p) => p.programmeCode === code)?.amount === amount, `Program ${code}: neodpovídá zadání`)
}
check(payroll.orgUnits.find((o) => o.id === 'org-desu')?.amount === BRIEF_DESU_PAYROLL, 'DESÚ: platy neodpovídají zadání')

// 3) Vnitřní konzistence (podřízené položky nesmí převýšit nadřazené)
for (const p of programmes) {
  const c = budget.chapters.find((x) => x.id === p.parentId)
  check(!!c && p.amount <= c.amount, `Program ${p.programmeCode} převyšuje výdaje kapitoly`)
}
for (const o of payroll.orgUnits) {
  const p = payroll.chapters.find((x) => x.chapterCode === o.chapterCode)
  check(!!p && o.amount <= p.amount, `${o.name}: platy převyšují platy kapitoly`)
}
for (const c of budget.chapters) {
  const p = payroll.chapters.find((x) => x.chapterCode === c.chapterCode)
  check(!!p && p.amount <= c.amount, `Kapitola ${c.chapterCode}: platy převyšují celkové výdaje`)
  check(Math.abs(c.currentExpenditure + c.capitalExpenditure - c.amount) <= 10, `Kapitola ${c.chapterCode}: běžné + kapitálové ≠ celkem`)
  check(!!institutions.institutions[c.id], `Kapitola ${c.chapterCode}: chybí redakční popis`)
}
check(sum(budget.chapters) < budget.stateTotalExpenditure, 'Vzorek nesmí převýšit celkové výdaje státu')

// 4) Politický profil: bez doložení nesmí tvrdit duplicitu ani špatné výsledky
for (const prof of political.profiles) {
  for (const [id, a] of Object.entries(prof.assessments)) {
    if (a.scores.duplication !== null || a.scores.poorResults !== null) {
      check(!a.explanations.duplication.startsWith('Nedoloženo'), `${prof.id}/${id}: hodnocení duplicity bez doložení`)
    }
  }
}

if (errors.length) {
  console.error(`Validace dat SELHALA (${errors.length}):\n - ${errors.join('\n - ')}`)
  process.exit(1)
}
console.log(
  `Validace dat OK: ${budget.chapters.length} kapitol, ${programmes.length} programů, ${payroll.orgUnits.length} organizační složka; ` +
    `kontrolní součty a křížová kontrola se zadáním souhlasí.`,
)
