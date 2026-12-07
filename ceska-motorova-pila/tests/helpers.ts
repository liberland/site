import { emptyParams } from '../src/engine/calculate.ts'
import { VARIANTS, type ParamKey, type Reform, type ReformParams, type Variant } from '../src/engine/types.ts'

/** Reforma se všemi hodnotami 0 kromě zadaných (stejné ve všech scénářích). */
export function reform(
  id: string,
  targetId: string,
  values: Partial<Record<ParamKey, number | null>>,
  opts: Partial<Pick<Reform, 'action' | 'legalPlan' | 'label'>> & { share?: number; oneOffShare?: number } = {},
): Reform {
  const make = (): ReformParams => {
    const p = emptyParams()
    const v = { ...p.values }
    for (const k of Object.keys(v) as ParamKey[]) v[k] = 0
    Object.assign(v, values)
    return { values: v, firstYearRecurringShare: opts.share ?? 1, firstYearOneOffShare: opts.oneOffShare ?? 1 }
  }
  return {
    id,
    targetId,
    action: opts.action ?? 'merge',
    origin: 'user',
    label: opts.label ?? id,
    legalPlan: opts.legalPlan ?? 'Testovací plán převodu agendy.',
    note: '',
    params: Object.fromEntries(VARIANTS.map((x) => [x, make()])) as Record<Variant, ReformParams>,
  }
}
