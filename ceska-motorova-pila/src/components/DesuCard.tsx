import { ArrowRight, Building, Gavel, Package, Users } from 'lucide-react'
import { entityById } from '../data/index.ts'
import { calculateReform } from '../engine/calculate.ts'
import { desuToReform } from '../engine/desu.ts'
import { budgetNodes } from '../data/index.ts'
import { formatKcExact, formatPct } from '../lib/format.ts'
import { useStore } from '../state/store.tsx'
import { Badge, Card, KindBadge, Money, SourceLink } from './ui.tsx'
import { MilInput } from './ReformEditor.tsx'

export function DesuCard() {
  const { scenario, setDesu } = useStore()
  const desu = entityById['org-desu']!
  const d = scenario.desu
  const reform = desuToReform(desu.payroll!, d)
  const r = calculateReform(reform, scenario.variant, budgetNodes['org-desu'])
  const pureTransfer = d.capacityReduction === 0 && d.extraBudgetReduction === 0

  return (
    <Card className="overflow-hidden p-0" data-testid="desu-card">
      <div className="border-b border-line bg-gradient-to-r from-info/10 via-transparent to-primary/10 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Gavel size={18} className="text-info" /> Právní případ: DESÚ → Úřad rozvoje území ČR
          </h2>
          <div className="flex items-center gap-2 text-xs">
            <SourceLink href="https://e-sbirka.gov.cz/sb/2026/215">zákon č. 215/2026 Sb.</SourceLink>
            <SourceLink href="https://www.zakonyprolidi.cz/cs/2026-215#cl2">čl. II</SourceLink>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted">Organizační změna není automaticky ekonomická úspora.</p>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
            <div className="rounded-xl border border-line bg-bg/50 p-3">
              <div className="text-[11px] uppercase tracking-wide text-muted">Historická instituce</div>
              <div className="mt-1 font-semibold">Dopravní a energetický stavební úřad</div>
              <div className="text-xs text-muted">kap. 327 Ministerstvo dopravy · zaniká 31. 12. 2026</div>
              <div className="num mt-2 text-lg font-bold text-info">{formatKcExact(desu.payroll)}</div>
              <div className="flex items-center gap-1 text-xs text-muted">
                platy a OPPP 2025 <KindBadge k="fact" /> <SourceLink href={desu.sources[0]!.url}>s. 44</SourceLink>
              </div>
            </div>
            <div className="grid place-items-center text-primary" aria-hidden>
              <ArrowRight size={28} />
            </div>
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
              <div className="text-[11px] uppercase tracking-wide text-muted">Nástupnická instituce</div>
              <div className="mt-1 font-semibold">Úřad rozvoje území České republiky</div>
              <div className="text-xs text-muted">vzniká 1. 1. 2027 (spolu s ÚÚR)</div>
              <ul className="mt-2 space-y-1 text-xs text-slate-300">
                <li className="flex items-center gap-1.5">
                  <Building size={13} className="text-primary" /> Převáděná agenda (působnost)
                </li>
                <li className="flex items-center gap-1.5">
                  <Users size={13} className="text-primary" /> Převádění zaměstnanci (§ 338–345a ZP)
                </li>
                <li className="flex items-center gap-1.5">
                  <Package size={13} className="text-primary" /> Majetek, aktiva, závazky a pasiva
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Platy DESÚ jsou součástí platů kapitoly 327 ({formatKcExact(entityById['kap-327']!.payroll)}) a nepřičítají se k nim podruhé.
          </p>
        </div>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="flex items-center justify-between text-xs text-muted">
              <span>
                Explicitní snížení kapacity převáděných zaměstnanců <KindBadge k="assumption" />
              </span>
              <span className="num text-ink">{formatPct(d.capacityReduction, 0)}</span>
            </span>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={Math.round(d.capacityReduction * 100)}
              onChange={(e) => setDesu({ capacityReduction: Number(e.target.value) / 100 })}
              className="mt-1 w-full accent-emerald-500"
              aria-label="Explicitní snížení kapacity v procentech"
              data-testid="desu-slider"
            />
          </label>
          <label className="block text-xs text-muted">
            Náklady samotného přechodu (mil. Kč, prázdné = neznámé)
            <MilInput label="Náklady přechodu DESÚ" value={d.transitionCosts} onCommit={(v) => setDesu({ transitionCosts: v })} className="mt-1" />
          </label>
          <div className="rounded-xl border border-line bg-bg/50 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Automatická úspora z historických platů</span>
              <Money v={r.netAnnual} className="text-xl font-bold" />
            </div>
            <div className="mt-1 text-xs text-muted" data-testid="desu-result">
              {pureTransfer
                ? 'Pouhý převod agendy, zaměstnanců a majetku = 0 Kč. Personální výdaje pokračují v nástupnické instituci.'
                : 'Úspora vzniká jen z explicitně zadaného snížení kapacity — jde o předpoklad, nikoliv důsledek zákona.'}
            </div>
            <div className="mt-1 text-xs text-warn">{d.transitionCosts === null ? 'Náklady přechodu: neznámé (nenahrazeno nulou).' : null}</div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={d.included} onChange={(e) => setDesu({ included: e.target.checked })} className="h-4 w-4 accent-emerald-500" />
            Zahrnout případ DESÚ do souhrnného scénáře
            {d.included && <Badge className="border-primary/30 text-primary">zahrnuto</Badge>}
          </label>
        </div>
      </div>
    </Card>
  )
}
