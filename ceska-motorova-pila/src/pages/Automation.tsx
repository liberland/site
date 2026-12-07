import { Bot, Clock, Gauge, Users, Wallet } from 'lucide-react'
import { MilInput } from '../components/ReformEditor.tsx'
import { Badge, Callout, Card, Help, KindBadge, Money, SectionTitle, cx } from '../components/ui.tsx'
import { chapterEntities } from '../data/index.ts'
import { AUTOMATION_MODE_LABEL, calculateAutomation, type AutomationMode } from '../engine/automation.ts'
import { formatInt, formatKc, formatPct } from '../lib/format.ts'
import { useStore } from '../state/store.tsx'

function NumField({ label, value, onChange, min = 0, max, step = 1, help, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; help?: string; suffix?: string }) {
  return (
    <label className="block text-xs text-muted">
      <span className="flex items-center gap-1">
        {label} {help && <Help text={help} />}
      </span>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (Number.isFinite(n)) onChange(Math.max(min, max !== undefined ? Math.min(max, n) : n))
          }}
          className="num w-full rounded-md border border-line bg-bg/70 px-2 py-1.5 text-right text-sm text-ink outline-none focus:border-info"
        />
        {suffix && <span className="w-14 shrink-0 text-xs">{suffix}</span>}
      </div>
    </label>
  )
}

function Out({ icon: Icon, label, value, sub, tone }: { icon: typeof Bot; label: string; value: string; sub: string; tone: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg/50 p-3">
      <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted">
        <Icon size={14} className={tone} /> {label}
      </div>
      <div className={cx('num mt-1 text-2xl font-bold', tone)}>{value}</div>
      <div className="text-xs text-muted">{sub}</div>
    </div>
  )
}

export default function Automation() {
  const { scenario, setAutomation } = useStore()
  const a = scenario.automation
  const o = calculateAutomation(a)
  return (
    <div className="space-y-5">
      <SectionTitle
        icon={<Bot size={18} className="text-primary" />}
        sub="Modelování automatizace veřejné správy. Ušetřená pracovní hodina není automaticky rozpočtovou úsporou: pokud stát využije uvolněnou kapacitu ke zrychlení služeb a nezmění výdaje, je úspora na platech nulová."
      >
        AI a automatizace
      </SectionTitle>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="space-y-4 p-4">
          <h3 className="flex items-center gap-2 font-semibold">
            Vstupy <KindBadge k="assumption" />
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField label="Počet úkonů za rok" value={a.casesPerYear} step={1000} onChange={(v) => setAutomation({ casesPerYear: Math.round(v) })} />
            <NumField label="Podíl úkonů vhodných k automatizaci" value={Math.round(a.automatableShare * 100)} max={100} suffix="%" onChange={(v) => setAutomation({ automatableShare: v / 100 })} />
            <NumField label="Průměrný současný čas na úkon" value={a.minutesBefore} suffix="min" onChange={(v) => setAutomation({ minutesBefore: v })} />
            <NumField label="Čas po automatizaci" value={a.minutesAfter} suffix="min" onChange={(v) => setAutomation({ minutesAfter: v })} help="Včetně času lidské kontroly výstupu." />
            <NumField label="Produktivní hodiny na 1 úvazek ročně" value={a.productiveHoursPerFte} min={1} max={8760} onChange={(v) => setAutomation({ productiveHoursPerFte: v })} />
            <NumField label="Realizace roční úspory v 1. roce" value={Math.round(a.firstYearRecurringShare * 100)} max={100} suffix="%" onChange={(v) => setAutomation({ firstYearRecurringShare: v / 100 })} />
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <label className="block text-xs text-muted">
              Náklady zavedení systému (mil. Kč)
              <MilInput label="Náklady zavedení" value={a.implementationCost} onCommit={(v) => setAutomation({ implementationCost: v })} className="mt-1" />
            </label>
            <label className="block text-xs text-muted">
              Roční provoz AI a systému (mil. Kč)
              <MilInput label="Roční provoz" value={a.annualOperations} onCommit={(v) => setAutomation({ annualOperations: v })} className="mt-1" />
            </label>
            <label className="block text-xs text-muted">
              Lidská kontrola ročně (mil. Kč)
              <MilInput label="Lidská kontrola" value={a.humanOversightAnnual} onCommit={(v) => setAutomation({ humanOversightAnnual: v })} className="mt-1" />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Jak stát naloží s uvolněnou kapacitou (vylučující se varianty)</legend>
            <div className="space-y-2">
              {(Object.keys(AUTOMATION_MODE_LABEL) as AutomationMode[]).map((m) => (
                <label key={m} className={cx('flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm', a.mode === m ? 'border-primary/50 bg-primary/5' : 'border-line')}>
                  <input type="radio" name="mode" checked={a.mode === m} onChange={() => setAutomation({ mode: m })} className="mt-0.5 accent-emerald-500" />
                  <span>
                    {AUTOMATION_MODE_LABEL[m]}
                    {m === 'budgetCut' && a.mode === m && (
                      <span className="mt-2 block text-xs text-muted">
                        Skutečně realizované snížení rozpočtových výdajů (mil. Kč/rok)
                        <MilInput label="Realizované snížení výdajů" value={a.realizedBudgetReduction} onCommit={(v) => setAutomation({ realizedBudgetReduction: v })} className="mt-1 max-w-40" />
                      </span>
                    )}
                    {m === 'avoidHiring' && a.mode === m && (
                      <span className="mt-2 block text-xs text-muted">
                        Vyhnuté náklady budoucího náboru proti referenčnímu scénáři (mil. Kč/rok)
                        <MilInput label="Vyhnutý budoucí nábor" value={a.avoidedFutureHiring} onCommit={(v) => setAutomation({ avoidedFutureHiring: v })} className="mt-1 max-w-40" />
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <label className="text-xs text-muted">
              Kapitola, jejíž výdaje se mění
              <select value={a.targetId} onChange={(e) => setAutomation({ targetId: e.target.value })} className="mt-1 block rounded-md border border-line bg-bg px-2 py-1.5 text-sm text-ink">
                {chapterEntities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={a.included} onChange={(e) => setAutomation({ included: e.target.checked })} className="h-4 w-4 accent-emerald-500" data-testid="automation-include" />
              Zahrnout do souhrnného scénáře
            </label>
            {a.included && <Badge className="border-primary/30 text-primary">zahrnuto</Badge>}
          </div>
        </Card>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Out icon={Clock} label="Ušetřené pracovní hodiny" value={formatInt(o.hoursSaved)} sub={`${formatInt(o.automatedCases)} automatizovaných úkonů ročně`} tone="text-info" />
            <Out icon={Users} label="Uvolněná pracovní kapacita" value={`${o.fteCapacity.toLocaleString('cs-CZ')} úvazku`} sub="Potenciální kapacita, nikoliv propuštění" tone="text-info" />
            <Out icon={Gauge} label="Možné zrychlení služby" value={o.speedup === null ? 'neznámé' : `${o.speedup.toLocaleString('cs-CZ')}×`} sub={`z ${a.minutesBefore} na ${a.minutesAfter} min na úkon`} tone="text-teal" />
            <Out icon={Wallet} label="Modelovaná rozpočtová úspora" value={formatKc(o.budgetSavings)} sub={a.mode === 'budgetCut' ? 'Skutečné snížení rozpočtovaných výdajů' : 'Bez změny výdajů = 0 Kč'} tone={o.budgetSavings > 0 ? 'text-primary' : 'text-slate-400'} />
          </div>
          <Card className="p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              Rozpočtový dopad <KindBadge k="calc" />
            </h3>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Rozpočtová úspora</dt><dd><Money v={o.budgetSavings} /></dd></div>
              <div className="flex justify-between"><dt className="text-muted">Roční provoz + lidská kontrola</dt><dd><Money v={-o.annualCosts} /></dd></div>
              <div className="flex justify-between border-t border-line pt-1.5 font-semibold"><dt>Čistá roční rozpočtová úspora</dt><dd data-testid="automation-net"><Money v={o.netBudgetAnnual} sign /></dd></div>
              <div className="flex justify-between"><dt className="text-muted">Jednorázové náklady zavedení</dt><dd><Money v={-o.oneOff} /></dd></div>
              <div className="flex justify-between font-semibold"><dt>Výsledek 1. roku</dt><dd><Money v={o.firstYear} sign /></dd></div>
              {a.mode === 'avoidHiring' && (
                <div className="flex justify-between text-info"><dt>Vyhnuté budoucí náklady (mimo rozpočtovou úsporu)</dt><dd><Money v={o.avoidedFutureCosts} /></dd></div>
              )}
            </dl>
            {o.unknown.length > 0 && <p className="mt-2 text-xs text-warn">Neznámé: {o.unknown.join(', ')} — zobrazena vyčíslená část.</p>}
          </Card>
          <Callout tone="warn" title="Proč hodiny nejsou koruny">
            Ušetřený čas ({formatInt(o.hoursSaved)} h ≈ {o.fteCapacity.toLocaleString('cs-CZ')} úvazku) se projeví v rozpočtu jen tehdy, když stát skutečně sníží rozpočtované výdaje.
            Varianta „omezit budoucí nábor“ se hodnotí proti samostatnému referenčnímu scénáři a dnešní výdaje nesnižuje. Jednotlivé náklady (vývoj, provoz AI, lidská kontrola) se
            zadávají právě jednou. Podíl automatizace {formatPct(a.automatableShare, 0)} je předpoklad.
          </Callout>
        </div>
      </div>
    </div>
  )
}
