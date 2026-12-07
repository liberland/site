import { ChevronDown, ChevronRight, Copy, Eraser, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { entityById } from '../data/index.ts'
import { calculateReform } from '../engine/calculate.ts'
import { budgetNodes } from '../data/index.ts'
import {
  GROUP_LABEL,
  PARAM_DEFS,
  VARIANTS,
  VARIANT_LABEL,
  type ParamGroup,
  type ParamKey,
  type Reform,
  type Variant,
} from '../engine/types.ts'
import { formatKcExact, kcToMilInput, milInputToKc } from '../lib/format.ts'
import { useStore } from '../state/store.tsx'
import { Button, Help, KindBadge, Money, cx } from './ui.tsx'

/** Vstup v mil. Kč. Prázdný = neznámá hodnota (null). */
export function MilInput({
  value,
  onCommit,
  label,
  className,
}: {
  value: number | null
  onCommit: (v: number | null) => void
  label: string
  className?: string
}) {
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? kcToMilInput(value)
  const parsed = milInputToKc(shown)
  const invalid = parsed === undefined
  const commit = () => {
    if (text === null) return
    const p = milInputToKc(text)
    if (p !== undefined) onCommit(p)
    setText(null)
  }
  return (
    <input
      aria-label={label}
      aria-invalid={invalid}
      title={invalid ? 'Zadejte číslo v milionech Kč, např. 1,5. Prázdné pole = neznámá hodnota.' : value === null ? 'Neznámá hodnota' : formatKcExact(value)}
      inputMode="decimal"
      placeholder="neznámé"
      value={shown}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setText(null)
      }}
      className={cx(
        'num w-full rounded-md border bg-bg/70 px-2 py-1 text-right text-sm outline-none transition-colors placeholder:italic placeholder:text-slate-500 focus:border-info',
        invalid ? 'border-danger' : value === null ? 'border-dashed border-slate-600' : 'border-line',
        className,
      )}
    />
  )
}

const GROUPS: ParamGroup[] = ['removed', 'added', 'revenue', 'oneOff']

export function ReformEditor({ reform }: { reform: Reform }) {
  const { scenario, updateReform, removeReform } = useStore()
  const [open, setOpen] = useState<Record<ParamGroup, boolean>>({ removed: true, added: true, revenue: false, oneOff: true })
  const active = scenario.variant
  const entity = entityById[reform.targetId]
  const node = budgetNodes[reform.targetId]

  const setValue = (v: Variant, k: ParamKey, val: number | null) =>
    updateReform(reform.id, (r) => ({
      ...r,
      params: { ...r.params, [v]: { ...r.params[v], values: { ...r.params[v].values, [k]: val } } },
    }))
  const setShare = (v: Variant, k: 'firstYearRecurringShare' | 'firstYearOneOffShare', val: number) =>
    updateReform(reform.id, (r) => ({ ...r, params: { ...r.params, [v]: { ...r.params[v], [k]: val } } }))
  const copyActiveToAll = () =>
    updateReform(reform.id, (r) => ({
      ...r,
      params: Object.fromEntries(VARIANTS.map((v) => [v, structuredClone(r.params[active])])) as Reform['params'],
    }))
  const unknownToZero = () =>
    updateReform(reform.id, (r) => ({
      ...r,
      params: Object.fromEntries(
        VARIANTS.map((v) => [
          v,
          {
            ...r.params[v],
            values: Object.fromEntries(Object.entries(r.params[v].values).map(([k, x]) => [k, x === null ? 0 : x])),
          },
        ]),
      ) as Reform['params'],
    }))
  const prefillPayroll = (pct: number) => {
    if (entity?.payroll == null) return
    setValue(active, 'payroll', Math.round(entity.payroll * pct))
  }
  const prefillProgramme = (pct: number) => {
    if (entity?.amount == null) return
    setValue(active, 'subsidies', Math.round(entity.amount * pct))
  }

  const results = Object.fromEntries(VARIANTS.map((v) => [v, calculateReform(reform, v, node)])) as Record<Variant, ReturnType<typeof calculateReform>>

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge k="assumption" />
        <span className="text-xs text-muted">
          Hodnoty v <strong>mil. Kč</strong> za rok. Prázdné pole = <em>neznámé</em> (nenahrazuje se nulou). Upravujete všechny tři scénáře; aktivní je zvýrazněn.
        </span>
      </div>
      <div className="pres-hide flex flex-wrap gap-2">
        {entity?.kind === 'programme' && (
          <>
            <span className="self-center text-xs text-muted">Předvyplnit dotace ({VARIANT_LABEL[active].toLowerCase()}):</span>
            {[0.25, 0.5, 1].map((p) => (
              <Button key={p} onClick={() => prefillProgramme(p)} className="text-xs">
                {p * 100} % čerpání 2025
              </Button>
            ))}
          </>
        )}
        {entity?.payroll != null && entity.kind !== 'programme' && (
          <>
            <span className="self-center text-xs text-muted">Předvyplnit zaniklé platy ({VARIANT_LABEL[active].toLowerCase()}):</span>
            {[0.1, 0.25, 0.5, 1].map((p) => (
              <Button key={p} onClick={() => prefillPayroll(p)} className="text-xs">
                {p * 100} % platů 2025
              </Button>
            ))}
          </>
        )}
        <Button onClick={copyActiveToAll} className="text-xs" title="Zkopíruje hodnoty aktivního scénáře do všech tří">
          <Copy size={13} /> Aktivní → všechny scénáře
        </Button>
        <Button onClick={unknownToZero} className="text-xs" title="Výslovně označí neznámé položky jako nerelevantní (0 Kč)">
          <Eraser size={13} /> Neznámé → 0 (nerelevantní)
        </Button>
        <Button variant="danger" onClick={() => removeReform(reform.id)} className="text-xs">
          <Trash2 size={13} /> Odebrat návrh
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[520px] border-collapse">
          <thead>
            <tr className="bg-elevated/60 text-xs text-muted">
              <th className="px-2 py-1.5 text-left font-medium">Položka</th>
              {VARIANTS.map((v) => (
                <th key={v} className={cx('w-28 px-2 py-1.5 text-right font-medium', v === active && 'text-primary')}>
                  {VARIANT_LABEL[v]}
                </th>
              ))}
            </tr>
          </thead>
          {GROUPS.map((g) => (
            <tbody key={g}>
              <tr className="border-t border-line">
                <td colSpan={4} className="px-1 py-1">
                  <button
                    type="button"
                    className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted hover:text-ink"
                    aria-expanded={open[g]}
                    onClick={() => setOpen((o) => ({ ...o, [g]: !o[g] }))}
                  >
                    {open[g] ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {GROUP_LABEL[g]}
                  </button>
                </td>
              </tr>
              {open[g] &&
                PARAM_DEFS.filter((d) => d.group === g).map((d) => (
                  <tr key={d.key} className="border-t border-line/50">
                    <td className="px-2 py-1 text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        {d.label} {d.help && <Help text={d.help} />}
                      </span>
                    </td>
                    {VARIANTS.map((v) => (
                      <td key={v} className={cx('px-1 py-0.5', v === active && 'bg-primary/5')}>
                        <MilInput
                          label={`${d.label}, ${VARIANT_LABEL[v]} scénář`}
                          value={reform.params[v].values[d.key]}
                          onCommit={(x) => setValue(v, d.key, x)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          ))}
          <tbody>
            <tr className="border-t border-line">
              <td className="px-2 py-1 text-slate-300">
                <span className="inline-flex items-center gap-1">
                  Realizace roční úspory v 1. roce (%) <Help text="Jaká část ustálené čisté roční úspory se projeví už v prvním roce." />
                </span>
              </td>
              {VARIANTS.map((v) => (
                <td key={v} className={cx('px-1 py-0.5', v === active && 'bg-primary/5')}>
                  <PctInput label={`Realizace v 1. roce, ${VARIANT_LABEL[v]}`} value={reform.params[v].firstYearRecurringShare} onChange={(x) => setShare(v, 'firstYearRecurringShare', x)} />
                </td>
              ))}
            </tr>
            <tr className="border-t border-line/50">
              <td className="px-2 py-1 text-slate-300">Jednorázové náklady vzniklé v 1. roce (%)</td>
              {VARIANTS.map((v) => (
                <td key={v} className={cx('px-1 py-0.5', v === active && 'bg-primary/5')}>
                  <PctInput label={`Jednorázové náklady v 1. roce, ${VARIANT_LABEL[v]}`} value={reform.params[v].firstYearOneOffShare} onChange={(x) => setShare(v, 'firstYearOneOffShare', x)} />
                </td>
              ))}
            </tr>
          </tbody>
          <tfoot>
            {(
              [
                ['Čistá roční úspora', 'netAnnual'],
                ['Jednorázové náklady', 'oneOffCosts'],
                ['Výsledek 1. roku', 'firstYear'],
              ] as const
            ).map(([label, key]) => (
              <tr key={key} className="border-t border-line bg-elevated/40 font-semibold">
                <td className="px-2 py-1.5">
                  <span className="inline-flex items-center gap-2">
                    {label} <KindBadge k="calc" />
                  </span>
                </td>
                {VARIANTS.map((v) => (
                  <td key={v} className={cx('px-2 py-1.5 text-right', v === active && 'bg-primary/10')}>
                    <Money v={key === 'oneOffCosts' ? -results[v][key] : results[v][key]} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-line/50 text-xs">
              <td className="px-2 py-1 text-muted">Úplnost</td>
              {VARIANTS.map((v) => (
                <td key={v} className="px-2 py-1 text-right">
                  {results[v].complete ? (
                    <span className="text-primary">úplný</span>
                  ) : (
                    <span className="text-warn" title={results[v].unknownFields.join(', ')}>
                      neznámé: {results[v].unknownFields.length}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <label className="block">
        <span className="mb-1 flex items-center gap-1 text-xs font-medium text-muted">
          Zachování, převod agendy nebo potřebná legislativní změna
          {entity?.legallyMandatory && <span className="text-warn">(povinné u zákonné agendy)</span>}
        </span>
        <textarea
          value={reform.legalPlan}
          onChange={(e) => updateReform(reform.id, (r) => ({ ...r, legalPlan: e.target.value }))}
          rows={2}
          placeholder="Např. novela zákona …, převod působnosti na …, zachování služby …"
          className="w-full rounded-lg border border-line bg-bg/70 p-2 text-sm outline-none focus:border-info"
        />
      </label>
      {reform.note && <p className="text-xs text-muted">Poznámka k předpokladům: {reform.note}</p>}
    </div>
  )
}

function PctInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <input
      type="number"
      min={0}
      max={100}
      step={5}
      aria-label={label}
      value={Math.round(value * 100)}
      onChange={(e) => {
        const n = Number(e.target.value)
        if (Number.isFinite(n)) onChange(Math.min(100, Math.max(0, n)) / 100)
      }}
      className="num w-full rounded-md border border-line bg-bg/70 px-2 py-1 text-right text-sm outline-none focus:border-info"
    />
  )
}
