import { AlertOctagon, AlertTriangle, HelpCircle, Info, ListChecks } from 'lucide-react'
import { entityById, propertiesData } from '../data/index.ts'
import { effectiveReforms } from '../engine/scenarios.ts'
import { ACTION_LABEL, PARAM_DEFS, VARIANTS, VARIANT_LABEL } from '../engine/types.ts'
import { useStore } from '../state/store.tsx'
import { Card, KindBadge, Money, SectionTitle, cx } from './ui.tsx'

const LEVEL = {
  danger: { icon: AlertOctagon, cls: 'text-danger' },
  warning: { icon: AlertTriangle, cls: 'text-warn' },
  info: { icon: Info, cls: 'text-info' },
}

export function ScenarioSummary() {
  const { scenario, results, current } = useStore()
  const reforms = effectiveReforms(scenario)
  const unknowns = current.reforms.flatMap((r) => {
    const reform = reforms.find((x) => x.id === r.reformId)!
    return r.unknownFields.map((k) => ({ reform: reform.label, field: PARAM_DEFS.find((d) => d.key === k)!.label }))
  })
  const propUnknowns = current.properties
    .filter((p) => p.counted)
    .flatMap((p) => p.unknownFields.map((f) => ({ reform: propertiesData.properties.find((x) => x.id === p.propertyId)?.name ?? p.propertyId, field: f })))

  return (
    <section aria-label="Přehled scénáře" className="space-y-4">
      <SectionTitle icon={<ListChecks size={18} className="text-primary" />} sub="Vybrané reformy, konflikty, neznámé hodnoty a porovnání nízkého, středního a vysokého scénáře.">
        Přehled scénáře
      </SectionTitle>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="overflow-x-auto p-4">
          <h3 className="mb-2 font-semibold">Vybrané reformy ({reforms.length + current.properties.length})</h3>
          {reforms.length === 0 && current.properties.length === 0 ? (
            <p className="text-sm text-muted">Zatím žádné reformy. Výchozí stav ponechává všechny výdaje — nulová změna.</p>
          ) : (
            <table className="w-full min-w-[560px] text-sm" data-testid="reform-table">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-1 font-medium">Položka</th>
                  <th className="py-1 font-medium">Akce</th>
                  <th className="py-1 text-right font-medium">Roční úspora</th>
                  <th className="py-1 text-right font-medium">Jednorázově</th>
                  <th className="py-1 text-right font-medium">1. rok</th>
                </tr>
              </thead>
              <tbody>
                {current.reforms.map((r) => {
                  const reform = reforms.find((x) => x.id === r.reformId)!
                  const e = entityById[reform.targetId]
                  return (
                    <tr key={r.reformId} className="border-t border-line/60">
                      <td className="py-1.5 pr-2">
                        <div className="font-medium">{reform.label}</div>
                        <div className="text-xs text-muted">
                          {e?.kind === 'synthetic' ? <KindBadge k="synthetic" /> : e ? `${e.kind === 'chapter' ? 'kap.' : ''} ${e.code}` : reform.targetId}
                          {!r.complete && <span className="ml-2 text-warn">vyčíslená část</span>}
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 text-xs">{ACTION_LABEL[reform.action]}</td>
                      <td className="py-1.5 text-right">
                        <Money v={r.netAnnual} sign />
                      </td>
                      <td className="py-1.5 text-right">
                        <Money v={-r.oneOffCosts} />
                      </td>
                      <td className="py-1.5 text-right">
                        <Money v={r.firstYear} sign />
                      </td>
                    </tr>
                  )
                })}
                {current.dedup.map((d) => (
                  <tr key={`${d.chapterCode}-${d.pool}`} className="border-t border-line/60 bg-warn/5">
                    <td className="py-1.5 pr-2 text-xs text-warn" colSpan={2}>
                      Vyloučení překryvu (kap. {d.chapterCode}, {d.pool === 'personnel' ? 'personální' : 'nepersonální'} výdaje)
                    </td>
                    <td className="py-1.5 text-right">
                      <Money v={-d.excluded} />
                    </td>
                    <td />
                    <td />
                  </tr>
                ))}
                {current.properties.map((p) => (
                  <tr key={p.disposalId} className={cx('border-t border-line/60', !p.counted && 'opacity-50')}>
                    <td className="py-1.5 pr-2">
                      <div className="font-medium">Prodej: {propertiesData.properties.find((x) => x.id === p.propertyId)?.name}</div>
                      <div className="text-xs text-muted">
                        <KindBadge k="synthetic" /> {p.counted ? 'jednorázový příjem' : 'duplicitní — nezapočteno'}
                      </div>
                    </td>
                    <td className="py-1.5 pr-2 text-xs">Prodej majetku</td>
                    <td className="py-1.5 text-right">
                      <Money v={p.counted ? p.recurringNet : 0} sign />
                    </td>
                    <td className="py-1.5 text-right">
                      <Money v={p.counted ? p.oneOffNet : 0} sign />
                    </td>
                    <td className="py-1.5 text-right">
                      <Money v={p.firstYear} sign />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Porovnání scénářů</h3>
            <table className="w-full text-sm" data-testid="variant-table">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1 text-left font-medium" />
                  {VARIANTS.map((v) => (
                    <th key={v} className={cx('py-1 text-right font-medium', v === scenario.variant && 'text-primary')}>
                      {VARIANT_LABEL[v]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Čistá roční úspora', (t) => t.netAnnual],
                    ['Přínos v 1. roce', (t) => t.firstYear],
                    ['Jednorázové náklady', (t) => -t.oneOffCosts],
                    ['Výnos z nemovitostí', (t) => t.oneOffIncome],
                  ] as [string, (t: (typeof current)['totals']) => number][]
                ).map(([label, f]) => (
                  <tr key={label} className="border-t border-line/60">
                    <td className="py-1.5 text-xs text-muted">{label}</td>
                    {VARIANTS.map((v) => (
                      <td key={v} className={cx('py-1.5 text-right', v === scenario.variant && 'font-semibold')}>
                        <Money v={f(results[v].totals)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-slate-500">Scénáře jsou alternativní modelové předpoklady, nikoliv statisticky vypočtené intervaly pravděpodobnosti.</p>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              Upozornění a konflikty <span className="text-xs font-normal text-muted">({current.warnings.length})</span>
            </h3>
            {current.warnings.length === 0 ? (
              <p className="text-sm text-muted">Bez upozornění.</p>
            ) : (
              <ul className="space-y-1.5 text-sm" data-testid="warnings">
                {current.warnings.map((w, i) => {
                  const L = LEVEL[w.level]
                  return (
                    <li key={i} className="flex gap-2">
                      <L.icon size={15} className={cx('mt-0.5 shrink-0', L.cls)} aria-hidden />
                      <span className="text-slate-300">{w.message}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <HelpCircle size={16} className="text-muted" /> Neznámé hodnoty ({unknowns.length + propUnknowns.length}) <KindBadge k="unknown" />
            </h3>
            {unknowns.length + propUnknowns.length === 0 ? (
              <p className="text-sm text-muted">Žádné neznámé hodnoty ve vybraných reformách.</p>
            ) : (
              <ul className="max-h-52 space-y-0.5 overflow-auto text-xs text-slate-300">
                {[...unknowns, ...propUnknowns].map((u, i) => (
                  <li key={i}>
                    <span className="text-muted">{u.reform}:</span> {u.field}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </section>
  )
}
