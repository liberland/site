import { Building2 } from 'lucide-react'
import { MilInput } from '../components/ReformEditor.tsx'
import { Badge, Callout, Card, KindBadge, Money, SectionTitle, SourceLink, cx } from '../components/ui.tsx'
import { propertiesData } from '../data/index.ts'
import type { PropertyValues } from '../engine/types.ts'
import { useStore } from '../state/store.tsx'

const FIELDS: { key: keyof PropertyValues; label: string; recurring?: boolean }[] = [
  { key: 'marketValue', label: 'Tržní hodnota' },
  { key: 'saleCosts', label: 'Náklady na prodej' },
  { key: 'relocationCosts', label: 'Vyklizení a stěhování' },
  { key: 'newRentAnnual', label: 'Nový nájem náhradních prostor (ročně)', recurring: true },
  { key: 'avoidedOperatingAnnual', label: 'Zaniklé náklady provozu budovy (ročně)', recurring: true },
]

const SURPLUS: Record<string, string> = {
  'predpoklad-nepotrebna': 'Předpoklad: nepotřebná',
  neovereno: 'Nepotřebnost neověřena',
  potrebna: 'Potřebná',
}

export default function Properties() {
  const { scenario, current, setProperty, toggleDisposal, update } = useStore()
  return (
    <div className="space-y-5">
      <SectionTitle
        icon={<Building2 size={18} className="text-primary" />}
        sub="Modelování nepotřebného administrativního majetku. Prodej je jednorázový příjem, nikdy trvalá roční úspora. Převod nebo zrušení úřadu automaticky neznamená, že budova je nepotřebná."
      >
        Nemovitosti státu
      </SectionTitle>
      <Callout tone="warn" title="Pouze syntetické příklady">
        {propertiesData.note} Právní rámec: zákon č. 219/2000 Sb., o majetku ČR (§ 14 nepotřebný majetek, § 19b, § 22 úplatný převod).{' '}
        <SourceLink href="https://www.uzsvm.gov.cz/dislokace">ÚZSVM — dislokace</SourceLink>{' '}
        <SourceLink href="https://www.zakonyprolidi.cz/cs/2000-219">zákon č. 219/2000 Sb.</SourceLink>
      </Callout>
      <div className="grid gap-4 lg:grid-cols-3">
        {propertiesData.properties.map((p) => {
          const v = scenario.propertyValues[p.id]!
          const disposal = scenario.disposals.find((d) => d.propertyId === p.id)
          const res = current.properties.find((r) => r.propertyId === p.id && r.counted)
          const dupes = scenario.disposals.filter((d) => d.propertyId === p.id).length
          return (
            <Card key={p.id} className={cx('flex flex-col p-4', disposal && 'ring-1 ring-teal/40')} data-testid={`property-${p.id}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="font-mono">{p.id}</Badge>
                <KindBadge k="synthetic" />
                <Badge>{SURPLUS[p.surplus]}</Badge>
              </div>
              <h3 className="mt-2 font-semibold">{p.name}</h3>
              <dl className="mt-2 space-y-1 text-xs text-muted">
                <div><dt className="inline">Právní titul: </dt><dd className="inline text-slate-300">{p.legalTitle}</dd></div>
                <div><dt className="inline">Současné využití: </dt><dd className="inline text-slate-300">{p.currentUse}</dd></div>
                <div><dt className="inline">Předpokládané datum prodeje: </dt><dd className="inline text-slate-300">{p.expectedSaleDate ? new Date(p.expectedSaleDate).toLocaleDateString('cs-CZ') : 'neznámé'}</dd></div>
                <div><dt className="inline">Stav ověření: </dt><dd className="inline text-slate-300">syntetický příklad</dd></div>
              </dl>
              <div className="mt-3 space-y-2">
                {FIELDS.map((f) => (
                  <label key={f.key} className="grid grid-cols-[1fr_7rem] items-center gap-2 text-xs text-muted">
                    <span>
                      {f.label} {f.recurring && <span className="text-info">· opakovaně</span>}
                    </span>
                    <MilInput label={`${f.label} — ${p.id}`} value={v[f.key]} onCommit={(x) => setProperty(p.id, { [f.key]: x })} />
                  </label>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{p.note}</p>
              <div className="mt-auto space-y-2 border-t border-line pt-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!disposal} onChange={(e) => toggleDisposal(p.id, e.target.checked)} className="h-4 w-4 accent-emerald-500" aria-label={`Zařadit do prodeje ${p.id}`} />
                  Zařadit do prodeje
                </label>
                {disposal && (
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={disposal.realizedFirstYear}
                      onChange={(e) =>
                        update((s) => ({ ...s, disposals: s.disposals.map((d) => (d.propertyId === p.id ? { ...d, realizedFirstYear: e.target.checked } : d)) }))
                      }
                      className="accent-emerald-500"
                    />
                    Prodej realizován v 1. roce
                  </label>
                )}
                {dupes > 1 && <p className="text-xs text-danger">Budova je ve více návrzích — započtena jen jednou.</p>}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">Jednorázový čistý výnos</span>
                  <Money v={res ? res.oneOffNet : 0} sign className="font-semibold" />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Opakovaný efekt (provoz − nájem)</span>
                  <Money v={res ? res.recurringNet : 0} sign />
                </div>
                {res && res.unknownFields.length > 0 && <p className="text-xs text-warn">Neznámé: {res.unknownFields.length} hodnot — vyčíslená část.</p>}
              </div>
            </Card>
          )
        })}
      </div>
      <Card className="p-4 text-sm text-slate-300">
        <h3 className="mb-1 font-semibold text-ink">Pravidla modulu</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Jednorázový čistý výnos = tržní hodnota − náklady prodeje − vyklizení a stěhování. Vstupuje do přínosu prvního roku, ne do roční úspory.</li>
          <li>Opakovaný efekt (zaniklý provoz − nový nájem) se počítá samostatně a jen pokud skutečně nastane.</li>
          <li>Stejná budova se nezapočítá dvakrát, ani když ji obsahuje více reformních návrhů.</li>
          <li>Neznámá tržní hodnota zůstává neznámá — nenahrazuje se nulou ani odhadem.</li>
        </ul>
      </Card>
    </div>
  )
}
