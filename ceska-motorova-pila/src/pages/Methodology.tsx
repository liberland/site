import { Database } from 'lucide-react'
import { Card, KindBadge, SectionTitle, SourceLink } from '../components/ui.tsx'
import { budget, manifest, payroll, programmes, scenariosData, sources } from '../data/index.ts'
import { formatKcExact } from '../lib/format.ts'

export default function Methodology() {
  const synth = scenariosData.syntheticTestModel
  const rows = [
    ...budget.chapters.map((c) => ({ id: c.id, name: `${c.chapterCode} ${c.name}`, type: 'Výdaje kapitoly celkem', amount: formatKcExact(c.amount), src: c.source })),
    ...payroll.chapters.map((c) => ({ id: c.id, name: `${c.chapterCode} — platy a OPPP`, type: 'Platy a OPPP v OSS', amount: formatKcExact(c.amount), src: c.source })),
    ...payroll.orgUnits.map((c) => ({ id: c.id, name: c.name, type: 'Platy a OPPP organizační složky (součást kapitoly)', amount: formatKcExact(c.amount), src: c.source })),
    ...payroll.employees.map((c) => ({ id: c.id, name: `${c.chapterCode} — zaměstnanci`, type: 'Počet zaměstnanců OSS', amount: `${c.amount.toLocaleString('cs-CZ')} osob`, src: c.source })),
    ...programmes.map((p) => ({ id: p.id, name: `${p.programmeCode} ${p.officialName}`, type: 'Program (již v kapitole)', amount: formatKcExact(p.amount), src: p.source })),
    ...budget.context.map((c) => ({ id: c.id, name: c.name, type: 'Kontext — bilance', amount: formatKcExact(c.amount), src: c.source })),
  ]
  return (
    <div className="space-y-5">
      <SectionTitle icon={<Database size={18} className="text-primary" />} sub="Politicky odvážný, účetně konzervativní. Každá koruna dohledatelná ke zdroji.">
        Data a metodika
      </SectionTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4 text-sm text-slate-300">
          <h3 className="font-semibold text-ink">Typy údajů</h3>
          <ul className="space-y-1.5">
            <li><KindBadge k="fact" /> Oficiální historická data (SZÚ 2025, sloupec „Skutečnost 2025“), ověřená importem.</li>
            <li><KindBadge k="calc" /> Odvozené vypočtené údaje (úspory, součty, skóre).</li>
            <li><KindBadge k="political" /> Politické hodnoticí předpoklady (profil Štíhlý stát, váhy).</li>
            <li><KindBadge k="assumption" /> Ekonomické scénářové předpoklady (nízký/střední/vysoký).</li>
            <li><KindBadge k="synthetic" /> Syntetická demonstrační data (archiv, nemovitosti, testovací model).</li>
            <li><KindBadge k="unknown" /> Neznámé hodnoty — ukládají se jako null, nikdy jako 0.</li>
          </ul>
          <h3 className="pt-2 font-semibold text-ink">Pravidla výpočtu</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Čistá roční úspora = odstraněné opakované výdaje − nové opakované výdaje − výpadky souvisejících příjmů.</li>
            <li>Přínos v 1. roce = realizovaná část roční úspory − vzniklé jednorázové náklady + realizovaný čistý výnos z prodeje majetku.</li>
            <li>Ustálený roční přínos = čistá opakovaná roční úspora. Prodej majetku ji nemění.</li>
            <li>Všechny částky v celých Kč; násobení podílem se zaokrouhluje na celou korunu (polovina od nuly).</li>
            <li>Zachovaní či převedení zaměstnanci snižují personální nárok na úsporu — převod agendy sám úsporu nevytváří.</li>
            <li>Pokud jsou některé hodnoty neznámé, zobrazuje se „vyčíslená část výsledku“ s upozorněním.</li>
            <li>Výchozí stav ponechává všechny výdaje: nulová změna. Politické priority samy úspory nevytvářejí.</li>
          </ul>
          <h3 className="pt-2 font-semibold text-ink">Zákaz dvojího započtení</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Kapitola je agregace; programy a organizační složky jsou její atomické nepřekrývající se jednotky.</li>
            <li>Nároky se evidují ve fondech „personální“ a „nepersonální“ výdaje kapitoly.</li>
            <li>Různé programy téže kapitoly se sčítají; reformy téže položky se nesčítají (započte se nejvyšší).</li>
            <li>Nárok na úrovni kapitoly se se svými podřízenými nesčítá: započte se max(součet atomických, největší agregovaný). Rozdíl se zobrazí jako konflikt.</li>
            <li>Odstraněné platy nesmí převýšit doložené platy položky; dotace programu jeho skutečné čerpání.</li>
            <li>Zrušení instituce automaticky neruší její programy; ukončení programu neruší instituci.</li>
            <li>Stejná nemovitost se prodá nejvýše jednou.</li>
          </ul>
        </Card>
        <Card className="space-y-3 p-4 text-sm text-slate-300">
          <h3 className="font-semibold text-ink">Omezení dat</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Vzorek 27 kapitol není úplný rozpočet ČR.</li>
            <li>Výdaje kapitoly ≠ administrativní výdaje úřadu: zahrnují transfery, investice a dotace.</li>
            <li>Platy a OPPP nezahrnují odvody zaměstnavatele ani příspěvkové organizace.</li>
            <li>Historické údaje nejsou odhadem výdajů roku 2027. Aplikace nepoužívá predikce HDP ani mezd.</li>
            <li>Programy jsou již zahrnuty ve výdajích kapitol; historické čerpání neznamená pokračování programu.</li>
            <li>Hodnocení priorit je politický profil, nikoliv audit hospodárnosti. Duplicita a nedostatečné výsledky zůstávají bez doložení neznámé.</li>
          </ul>
          <h3 className="pt-2 font-semibold text-ink">Syntetický testovací model (mil. Kč)</h3>
          <table className="w-full text-xs">
            <thead className="text-muted">
              <tr>
                <th className="text-left font-medium">Hodnota</th>
                <th className="text-right font-medium">Nízký</th>
                <th className="text-right font-medium">Střední</th>
                <th className="text-right font-medium">Vysoký</th>
              </tr>
            </thead>
            <tbody className="num">
              {(
                [
                  ['Odstraněné personální výdaje', 'payroll'],
                  ['Odstraněný provoz', 'operations'],
                  ['Nové personální náklady', 'newStaff'],
                  ['Nové provozní náklady vč. AI', 'aiOperations'],
                  ['Jednorázové náklady', 'systemDevelopment'],
                ] as const
              ).map(([l, k]) => (
                <tr key={k} className="border-t border-line/50">
                  <td className="py-1">{l}</td>
                  {(['low', 'mid', 'high'] as const).map((v) => (
                    <td key={v} className="py-1 text-right">
                      {((synth.reform.params[v].values[k] ?? 0) / 1e6).toLocaleString('cs-CZ')}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-line font-semibold text-ink">
                <td className="py-1">Čistá roční úspora</td>
                {(['low', 'mid', 'high'] as const).map((v) => (
                  <td key={v} className="py-1 text-right">
                    {(synth.expected.netAnnual[v] / 1e6).toLocaleString('cs-CZ')}
                  </td>
                ))}
              </tr>
              <tr className="font-semibold text-ink">
                <td className="py-1">1. rok (plná realizace)</td>
                {(['low', 'mid', 'high'] as const).map((v) => (
                  <td key={v} className="py-1 text-right">
                    {(synth.expected.firstYear[v] / 1e6).toLocaleString('cs-CZ')}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <h3 className="pt-2 font-semibold text-ink">Import dat</h3>
          <p>
            Importér v{manifest.importerVersion} ({manifest.importedAt}), zdroj SHA-256 <code className="break-all text-xs text-muted">{manifest.source.sha256}</code>. Záznamy:{' '}
            {Object.entries(manifest.recordCounts)
              .map(([k, v]) => `${k} ${v}`)
              .join(', ')}
            .
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs">
            {manifest.knownLimitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="mb-2 font-semibold">Zdroje</h3>
        <ul className="grid gap-2 text-sm md:grid-cols-2">
          {sources.map((s) => (
            <li key={s.id}>
              <SourceLink href={s.url}>{s.title}</SourceLink>
              <div className="text-xs text-muted">{s.used}</div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="overflow-x-auto p-4">
        <h3 className="mb-2 flex items-center gap-2 font-semibold">
          Oficiální údaje ({rows.length}) <KindBadge k="fact" />
        </h3>
        <table className="w-full min-w-[720px] text-xs">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 font-medium">ID</th>
              <th className="py-1 font-medium">Položka</th>
              <th className="py-1 font-medium">Typ</th>
              <th className="py-1 text-right font-medium">Skutečnost 2025</th>
              <th className="py-1 pl-3 font-medium">Zdroj</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line/50">
                <td className="py-1 font-mono text-muted">{r.id}</td>
                <td className="py-1">{r.name}</td>
                <td className="py-1 text-muted">{r.type}</td>
                <td className="num py-1 text-right">{r.amount}</td>
                <td className="py-1 pl-3">
                  <SourceLink href={r.src.url}>
                    {r.src.table.split(':')[0]}, s. {r.src.page}
                  </SourceLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
