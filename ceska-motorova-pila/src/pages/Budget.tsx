import { ArrowRightLeft, ChevronDown, ChevronUp, FlaskConical, Info, Play, Scale, Search, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Callout, Card, Help, KindBadge, Money, Segmented, SectionTitle, SourceLink, cx } from '../components/ui.tsx'
import { ReformEditor } from '../components/ReformEditor.tsx'
import { ScenarioSummary } from '../components/ScenarioSummary.tsx'
import { DesuCard } from '../components/DesuCard.tsx'
import { chapterEntities, contextValue, entityById, political, sampleTotals, type Entity } from '../data/index.ts'
import { CRITERIA, scoreRange } from '../engine/ranking.ts'
import { demoScenario, syntheticScenario } from '../engine/scenarios.ts'
import { ACTION_LABEL, type Reform, type ReformAction } from '../engine/types.ts'
import { formatInt, formatKc, formatKcExact, formatPct } from '../lib/format.ts'
import type { CriterionKey, PriorityCategory } from '../schemas/data.ts'
import { useStore } from '../state/store.tsx'

const CATEGORY: Record<PriorityCategory, { label: string; cls: string }> = {
  vysoka: { label: 'Vysoká priorita přezkumu', cls: 'border-primary/40 bg-primary/10 text-primary' },
  stredni: { label: 'Střední priorita', cls: 'border-info/40 bg-info/10 text-info' },
  opatrna: { label: 'Opatrná priorita', cls: 'border-warn/40 bg-warn/10 text-warn' },
  chranena: { label: 'Chráněná funkce', cls: 'border-danger/40 bg-danger/10 text-danger' },
  nehodnoceno: { label: 'Nehodnoceno', cls: 'border-line bg-elevated text-muted' },
}

type SortKey = 'expenditure' | 'priority' | 'savings' | 'code'

export function useAssessment(entityId: string) {
  const { scenario } = useStore()
  const profile = political.profiles.find((p) => p.id === scenario.profileId)!
  const a = profile.assessments[entityId]
  const overrides = scenario.scoreOverrides[entityId] ?? {}
  const scores = Object.fromEntries(CRITERIA.map((k) => [k, k in overrides ? overrides[k]! : (a?.scores[k] ?? null)])) as Record<
    CriterionKey,
    number | null
  >
  const range = scoreRange(scenario.weights as Record<CriterionKey, number>, scores)
  return { a, scores, range, overridden: (k: CriterionKey) => k in overrides }
}

export function ScoreBar({ entityId }: { entityId: string }) {
  const { range } = useAssessment(entityId)
  if (!range.defined) return <span className="text-xs text-muted">Skóre není definované (součet vah je 0).</span>
  const lo = range.low ?? 0
  const hi = range.high ?? 0
  return (
    <div className="space-y-1" title="Skóre priority přezkumu 0–100; interval odráží neznámá kritéria.">
      <div className="flex items-center justify-between text-xs text-muted">
        <span className="inline-flex items-center gap-1">
          Skóre priority <KindBadge k="political" />
        </span>
        <span className="num text-ink">
          {range.point !== null ? range.point.toLocaleString('cs-CZ') : `${lo.toLocaleString('cs-CZ')}–${hi.toLocaleString('cs-CZ')}`}
          <span className="text-muted"> / 100 · pokrytí {formatPct(range.coverage, 0)}</span>
        </span>
      </div>
      <div className="relative h-1.5 rounded-full bg-bg">
        <div className="absolute inset-y-0 rounded-full bg-primary/30" style={{ left: `${lo}%`, width: `${Math.max(1, hi - lo)}%` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${lo}%` }} />
      </div>
    </div>
  )
}

function CriteriaEditor({ entityId }: { entityId: string }) {
  const { setScore } = useStore()
  const { a, scores, overridden } = useAssessment(entityId)
  return (
    <div className="space-y-1.5">
      {political.criteria.map((c) => (
        <div key={c.key} className="grid grid-cols-[1fr_auto] items-start gap-2 text-xs">
          <div>
            <div className="flex items-center gap-1 text-slate-300">
              {c.label} <Help text={c.help} />
              {overridden(c.key) && <span className="text-info">(upraveno)</span>}
            </div>
            <div className="text-muted">{a?.explanations[c.key]}</div>
          </div>
          <select
            aria-label={`Hodnocení: ${c.label}`}
            value={scores[c.key] === null ? '' : String(scores[c.key])}
            onChange={(e) => setScore(entityId, c.key, e.target.value === '' ? null : Number(e.target.value))}
            className="rounded-md border border-line bg-bg px-1.5 py-1 text-xs"
          >
            <option value="">neznámé</option>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  )
}

const INSTITUTION_ACTIONS: (ReformAction | 'keep')[] = ['keep', 'automate', 'merge', 'abolish']
const PROGRAMME_ACTIONS: (ReformAction | 'keep')[] = ['keep', 'reduce-programme', 'end-programme']

function ReformResultLine({ reform }: { reform: Reform }) {
  const { current } = useStore()
  const res = current.reforms.find((r) => r.reformId === reform.id)
  if (!res) return null
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-bg/50 px-2.5 py-1.5 text-xs">
      <span className="text-muted">Roční úspora</span>
      <Money v={res.netAnnual} sign className="font-semibold" />
      <span className="text-muted">Jednorázově</span>
      <Money v={-res.oneOffCosts} />
      {!res.complete && <span className="text-warn">vyčíslená část · neznámé: {res.unknownFields.length}</span>}
      {res.complete && res.netAnnual === 0 && res.oneOffCosts === 0 && <span className="text-muted">zatím bez vyčíslení</span>}
    </div>
  )
}

function ProgrammeRow({ e }: { e: Entity }) {
  const { scenario, setAction } = useStore()
  const reform = scenario.reforms.find((r) => r.targetId === e.id) as Reform | undefined
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-line bg-bg/40 p-2.5" data-testid={`programme-${e.code}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium">
            <span className="mr-1.5 font-mono text-xs text-muted">{e.code}</span>
            {e.name}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="num text-ink" title={formatKcExact(e.amount)}>
              {formatKc(e.amount)}
            </span>
            <KindBadge k="fact" />
            <span>čerpání 2025 · již zahrnuto ve výdajích kapitoly</span>
            <SourceLink href={e.sources[0]!.url}>zdroj</SourceLink>
          </div>
        </div>
        <Segmented
          size="sm"
          label={`Reformní akce pro program ${e.code}`}
          value={(reform?.action ?? 'keep') as ReformAction | 'keep'}
          onChange={(v) => {
            setAction(e.id, v)
            if (v !== 'keep') setOpen(true)
          }}
          options={PROGRAMME_ACTIONS.map((a) => ({ value: a, label: ACTION_LABEL[a] }))}
        />
      </div>
      {reform && (
        <div className="mt-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <ReformResultLine reform={reform} />
            <Button variant="subtle" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-xs">
              <SlidersHorizontal size={13} /> {open ? 'Skrýt předpoklady' : 'Upravit předpoklady'}
            </Button>
          </div>
          {open && <ReformEditor reform={reform} />}
        </div>
      )}
    </div>
  )
}

function InstitutionCard({ e, expanded, onToggle }: { e: Entity; expanded: boolean; onToggle: () => void }) {
  const { scenario, setAction } = useStore()
  const { a } = useAssessment(e.id)
  const reform = scenario.reforms.find((r) => r.targetId === e.id) as Reform | undefined
  const cat = CATEGORY[a?.category ?? 'nehodnoceno']
  const payrollShare = e.payroll !== null && e.amount ? e.payroll / e.amount : null
  const children = e.children.map((id) => entityById[id]!).filter((c) => c.kind === 'programme')
  const childReforms = scenario.reforms.filter((r) => e.children.includes(r.targetId)).length

  return (
    <Card className={cx('flex flex-col p-4 transition-shadow', expanded && 'md:col-span-2 xl:col-span-3 ring-1 ring-info/30')} data-testid={`card-${e.code}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className="font-mono">kap. {e.code}</Badge>
            <span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', cat.cls)} title={a?.categoryReason}>
              {cat.label}
            </span>
            {e.protectedFunction && <Badge className="border-danger/30 text-danger">chráněno</Badge>}
          </div>
          <h3 className="mt-1.5 text-base font-semibold leading-snug">{e.name}</h3>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={expanded ? `Sbalit detail: ${e.name}` : `Rozbalit detail: ${e.name}`}
          className="rounded-lg border border-line p-1.5 text-muted hover:text-ink"
        >
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted">
            Výdaje kapitoly 2025 <Help text="Skutečné výdaje celé rozpočtové kapitoly (tab. 7 SZÚ), nikoliv vlastní administrativní výdaje úřadu." />
          </dt>
          <dd className="num mt-0.5 text-xl font-bold text-ink" title={formatKcExact(e.amount)}>
            {formatKc(e.amount)}
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted">
            Platy a OPPP <Help text="Platy a ostatní platby za provedenou práci v organizačních složkách státu (tab. 11). Bez odvodů zaměstnavatele a bez příspěvkových organizací." />
          </dt>
          <dd className="num mt-0.5 text-xl font-bold text-info" title={formatKcExact(e.payroll)}>
            {formatKc(e.payroll)}
          </dd>
        </div>
      </dl>
      {payrollShare !== null && (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-bg" aria-hidden>
            <div className="h-full bg-info" style={{ width: `${Math.max(0.5, payrollShare * 100)}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>
              platy = {formatPct(payrollShare)} výdajů · {formatInt(e.employees)} zaměstnanců OSS
            </span>
            <span className="inline-flex items-center gap-1">
              <KindBadge k="fact" />
            </span>
          </div>
        </div>
      )}

      <div className="mt-3">
        <ScoreBar entityId={e.id} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Segmented
          label={`Reformní akce: ${e.name}`}
          value={(reform?.action ?? 'keep') as ReformAction | 'keep'}
          onChange={(v) => {
            setAction(e.id, v)
            if (v !== 'keep' && !expanded) onToggle()
          }}
          options={INSTITUTION_ACTIONS.map((x) => ({
            value: x,
            label: ACTION_LABEL[x],
            tone: x === 'abolish' ? 'text-danger' : x === 'keep' ? undefined : 'text-primary',
          }))}
        />
        {childReforms > 0 && <Badge>{childReforms} program(y) upraveny</Badge>}
      </div>
      {reform && (
        <div className="mt-2">
          <ReformResultLine reform={reform} />
        </div>
      )}

      {expanded && (
        <div className="mt-4 grid gap-4 border-t border-line pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Hlavní agendy <KindBadge k="assumption" />
              </h4>
              <p className="text-slate-300">{e.agendas}</p>
              <p className="mt-1 text-[11px] text-slate-500">Redakční shrnutí, ověřte proti statutu.</p>
            </div>
            <div>
              <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Priorita a její zdůvodnění</h4>
              <p className="text-slate-300">{a?.categoryReason}</p>
            </div>
            <div>
              <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Právní a provozní omezení</h4>
              <p className="text-slate-300">{e.legalConstraints}</p>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                Hodnocení kritérií (0–5) <KindBadge k="political" />
              </h4>
              <CriteriaEditor entityId={e.id} />
            </div>
            <div>
              <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Zdroje</h4>
              <ul className="space-y-1 text-xs">
                {e.sources.map((s) => (
                  <li key={s.url}>
                    <SourceLink href={s.url}>{s.label}</SourceLink>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-500">
                Rozdíl mezi výdaji kapitoly a platy nejsou „provozní výdaje úřadu“ — zahrnuje transfery, investice, dotace a další kategorie.
              </p>
            </div>
          </div>
          <div className="space-y-4">
            {reform ? (
              <div>
                <h4 className="mb-2 text-sm font-semibold">Reformní návrh: {ACTION_LABEL[reform.action]}</h4>
                <ReformEditor reform={reform} />
              </div>
            ) : (
              <Callout tone="info" title="Položka je ponechána">
                Zvolte akci (Automatizovat, Sloučit, Zrušit). Volba sama nevytváří úsporu — úspora vznikne až zadáním konkrétních předpokladů. Zrušení instituce
                neznamená automaticky ukončení jejích programů.
              </Callout>
            )}
            {children.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  Dotační programy kapitoly <Badge>modelují se samostatně</Badge>
                </h4>
                <div className="space-y-2">
                  {children.map((c) => (
                    <ProgrammeRow key={c.id} e={c} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

function WeightsPanel() {
  const { scenario, update } = useStore()
  const total = CRITERIA.reduce((a, k) => a + (scenario.weights[k] ?? 0), 0)
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <Scale size={16} className="text-primary" /> Váhy kritérií priority <KindBadge k="political" />
        </h3>
        <span className="text-xs text-muted">Součet {total} — váhy se normalizují podle aktuálního součtu.</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {political.criteria.map((c) => (
          <label key={c.key} className="text-xs">
            <span className="flex items-center gap-1 text-slate-300">
              {c.label} <Help text={c.help} />
            </span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={50}
                value={scenario.weights[c.key] ?? 0}
                onChange={(e) => update((s) => ({ ...s, weights: { ...s.weights, [c.key]: Number(e.target.value) } }))}
                className="w-full accent-emerald-500"
                aria-label={`Váha: ${c.label}`}
              />
              <span className="num w-10 text-right text-ink">{total ? formatPct((scenario.weights[c.key] ?? 0) / total, 0) : '—'}</span>
            </div>
          </label>
        ))}
      </div>
      {total === 0 && <p className="mt-2 text-xs text-warn">Součet vah je nulový — skóre není definované.</p>}
    </Card>
  )
}

export default function Budget() {
  const { scenario, update, setScenario, current } = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<'all' | PriorityCategory>('all')
  const [sort, setSort] = useState<SortKey>('expenditure')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showWeights, setShowWeights] = useState(false)
  const profile = political.profiles.find((p) => p.id === scenario.profileId)!
  const saldo = contextValue('ctx-saldo-2025')

  const savingsOf = useMemo(() => {
    const m = new Map<string, number>()
    current.reforms.forEach((r, i) => {
      const reform = scenario.reforms[i]
      if (!reform) return
      const e = entityById[reform.targetId]
      const key = e?.kind === 'chapter' ? e.id : (e?.parentId ?? '')
      m.set(key, (m.get(key) ?? 0) + r.netAnnual)
    })
    return m
  }, [current, scenario.reforms])

  const list = useMemo(() => {
    const needle = q
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
    const fold = (s: string) =>
      s
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
    const mid = (id: string) => {
      const a = profile.assessments[id]
      const sc = Object.fromEntries(CRITERIA.map((k) => [k, (scenario.scoreOverrides[id] ?? {})[k] ?? a?.scores[k] ?? null])) as Record<CriterionKey, number | null>
      const r = scoreRange(scenario.weights as Record<CriterionKey, number>, sc)
      return r.defined ? ((r.low ?? 0) + (r.high ?? 0)) / 2 : -1
    }
    return chapterEntities
      .filter((e) => (cat === 'all' ? true : profile.assessments[e.id]?.category === cat))
      .filter((e) => !needle || fold(`${e.name} ${e.shortName} ${e.code} ${e.agendas}`).includes(needle))
      .sort((a, b) => {
        if (sort === 'expenditure') return (b.amount ?? 0) - (a.amount ?? 0)
        if (sort === 'priority') return mid(b.id) - mid(a.id)
        if (sort === 'savings') return (savingsOf.get(b.id) ?? 0) - (savingsOf.get(a.id) ?? 0)
        return Number(a.code) - Number(b.code)
      })
  }, [q, cat, sort, profile, scenario.scoreOverrides, scenario.weights, savingsOf])

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted">
            Ověřený vzorek <KindBadge k="fact" />
          </div>
          <div className="num mt-1 text-2xl font-bold">{sampleTotals.chapters} kapitol</div>
          <div className="text-sm text-muted">
            {formatKc(sampleTotals.expenditure)} = {formatPct(sampleTotals.expenditure / sampleTotals.stateExpenditure)} výdajů státního rozpočtu 2025 (
            {formatKc(sampleTotals.stateExpenditure)}). Nejde o úplný rozpočet ČR.
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted">
            Platy a OPPP ve vzorku <KindBadge k="fact" />
          </div>
          <div className="num mt-1 text-2xl font-bold text-info">{formatKc(sampleTotals.payroll)}</div>
          <div className="text-sm text-muted">{formatInt(sampleTotals.employees)} zaměstnanců organizačních složek státu (tab. 10, 11).</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted">
            Saldo státního rozpočtu 2025 — kontext <KindBadge k="fact" />
          </div>
          <div className="num mt-1 text-2xl font-bold text-danger">{formatKc(saldo.amount)}</div>
          <div className="text-sm text-muted">
            Historický údaj (tab. 1). Výsledky vzorku nejsou prognózou budoucího salda. <SourceLink href={saldo.source.url}>zdroj</SourceLink>
          </div>
        </Card>
      </div>

      <Card className="pres-hide flex flex-wrap items-center gap-3 p-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Play size={16} className="text-primary" /> Rychlý start:
        </span>
        <Button variant="primary" data-testid="load-demo" onClick={() => setScenario({ ...demoScenario(), variant: scenario.variant })}>
          Načíst demonstrační scénář (NSA + festivaly + budova)
        </Button>
        <Button onClick={() => setScenario({ ...syntheticScenario(), variant: scenario.variant })}>
          <FlaskConical size={15} /> Syntetický testovací model
        </Button>
        <span className="text-xs text-muted">
          Demonstrační scénář = skutečné položky 2025 + <strong className="text-warn">hypotetické</strong> reformní parametry.
        </span>
      </Card>

      <DesuCard />

      <section aria-label="Instituce a kapitoly">
        <SectionTitle
          icon={<ArrowRightLeft size={18} className="text-primary" />}
          sub="Karty zobrazují skutečné výdaje kapitol a platy za rok 2025. Volba akce nevytváří úsporu automaticky — vyčíslí se teprve zadanými předpoklady."
        >
          Úřady a výdaje
        </SectionTitle>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Hledat instituci, kód nebo agendu…"
              aria-label="Hledat instituci"
              className="w-full rounded-lg border border-line bg-surface py-2 pl-8 pr-3 text-sm outline-none focus:border-info"
            />
          </label>
          <select aria-label="Filtrovat podle priority" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} className="rounded-lg border border-line bg-surface px-2 py-2 text-sm">
            <option value="all">Všechny priority</option>
            {(Object.keys(CATEGORY) as PriorityCategory[]).map((k) => (
              <option key={k} value={k}>
                {CATEGORY[k].label}
              </option>
            ))}
          </select>
          <select aria-label="Řadit" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="rounded-lg border border-line bg-surface px-2 py-2 text-sm">
            <option value="expenditure">Řadit: výdaje</option>
            <option value="priority">Řadit: priorita</option>
            <option value="savings">Řadit: vyčíslená úspora</option>
            <option value="code">Řadit: kód kapitoly</option>
          </select>
          <Segmented
            label="Politický profil"
            value={scenario.profileId}
            onChange={(v) => update((s) => ({ ...s, profileId: v, scoreOverrides: {} }))}
            options={political.profiles.map((p) => ({ value: p.id as 'stihly-stat' | 'neutralni', label: p.name, title: p.description }))}
          />
          <Button variant="subtle" onClick={() => setShowWeights((x) => !x)} aria-expanded={showWeights}>
            <SlidersHorizontal size={15} /> Váhy
          </Button>
        </div>
        <p className="mb-3 flex items-start gap-1.5 text-xs text-muted">
          <Info size={14} className="mt-0.5 shrink-0" /> {profile.description}
        </p>
        {showWeights && (
          <div className="mb-4">
            <WeightsPanel />
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => (
            <InstitutionCard key={e.id} e={e} expanded={expanded === e.id} onToggle={() => setExpanded((x) => (x === e.id ? null : e.id))} />
          ))}
        </div>
        {list.length === 0 && <p className="text-sm text-muted">Žádná instituce neodpovídá filtru.</p>}
      </section>

      <ScenarioSummary />
    </div>
  )
}
