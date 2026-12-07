// Stav uživatelského scénáře (React context + localStorage). Oficiální data se nemění.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { entityById } from '../data/index.ts'
import { emptyParams } from '../engine/calculate.ts'
import { computeAllVariants, defaultScenario } from '../engine/scenarios.ts'
import { scenarioSchema, type Scenario } from '../schemas/scenario.ts'
import type { CriterionKey } from '../schemas/data.ts'
import {
  ACTION_LABEL,
  VARIANTS,
  type PropertyValues,
  type Reform,
  type ReformAction,
  type ReformParams,
  type ScenarioResult,
  type Variant,
} from '../engine/types.ts'
import type { AutomationInput } from '../engine/automation.ts'
import type { DesuInput } from '../engine/desu.ts'

const STORAGE_KEY = 'ceska-motorova-pila/scenario/v1'

function load(): Scenario {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultScenario()
    const parsed = scenarioSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : defaultScenario()
  } catch {
    return defaultScenario()
  }
}

interface Store {
  scenario: Scenario
  results: Record<Variant, ScenarioResult>
  current: ScenarioResult
  setScenario: (s: Scenario) => void
  update: (f: (s: Scenario) => Scenario) => void
  setAction: (entityId: string, action: ReformAction | 'keep') => void
  updateReform: (id: string, f: (r: Reform) => Reform) => void
  removeReform: (id: string) => void
  setScore: (entityId: string, k: CriterionKey, v: number | null | undefined) => void
  setAutomation: (p: Partial<AutomationInput>) => void
  setDesu: (p: Partial<DesuInput>) => void
  setProperty: (id: string, p: Partial<PropertyValues>) => void
  toggleDisposal: (propertyId: string, on: boolean) => void
}

const Ctx = createContext<Store | null>(null)

export function newReform(entityId: string, action: ReformAction): Reform {
  const e = entityById[entityId]
  return {
    id: `r-${entityId}`,
    targetId: entityId,
    action,
    origin: 'user',
    label: `${e?.shortName ?? entityId}: ${ACTION_LABEL[action].toLowerCase()}`,
    legalPlan: '',
    note: '',
    params: Object.fromEntries(VARIANTS.map((v) => [v, emptyParams()])) as Record<Variant, ReformParams>,
  }
}

export function ScenarioProvider({ children }: { children: ReactNode }) {
  const [scenario, setScenario] = useState<Scenario>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenario))
    } catch {
      /* úložiště nemusí být dostupné (např. soukromý režim) */
    }
  }, [scenario])

  const results = useMemo(() => computeAllVariants(scenario), [scenario])
  const update = useCallback((f: (s: Scenario) => Scenario) => setScenario((s) => f(s)), [])

  const store = useMemo<Store>(
    () => ({
      scenario,
      results,
      current: results[scenario.variant],
      setScenario,
      update,
      setAction: (entityId, action) =>
        update((s) => {
          const others = s.reforms.filter((r) => r.targetId !== entityId)
          if (action === 'keep') return { ...s, reforms: others }
          const existing = s.reforms.find((r) => r.targetId === entityId)
          const r = existing ? { ...existing, action, label: existing.origin === 'user' ? newReform(entityId, action).label : existing.label } : newReform(entityId, action)
          return { ...s, reforms: [...others, r] }
        }),
      updateReform: (id, f) => update((s) => ({ ...s, reforms: s.reforms.map((r) => (r.id === id ? (f(r as Reform) as typeof r) : r)) })),
      removeReform: (id) => update((s) => ({ ...s, reforms: s.reforms.filter((r) => r.id !== id) })),
      setScore: (entityId, k, v) =>
        update((s) => {
          const cur = { ...(s.scoreOverrides[entityId] ?? {}) }
          if (v === undefined) delete cur[k]
          else cur[k] = v
          return { ...s, scoreOverrides: { ...s.scoreOverrides, [entityId]: cur } }
        }),
      setAutomation: (p) => update((s) => ({ ...s, automation: { ...s.automation, ...p } })),
      setDesu: (p) => update((s) => ({ ...s, desu: { ...s.desu, ...p } })),
      setProperty: (id, p) =>
        update((s) => ({ ...s, propertyValues: { ...s.propertyValues, [id]: { ...s.propertyValues[id]!, ...p } } })),
      toggleDisposal: (propertyId, on) =>
        update((s) => ({
          ...s,
          disposals: on
            ? s.disposals.some((d) => d.propertyId === propertyId)
              ? s.disposals
              : [...s.disposals, { id: `prodej-${propertyId}`, propertyId, proposal: 'Modul Nemovitosti státu', realizedFirstYear: true }]
            : s.disposals.filter((d) => d.propertyId !== propertyId),
        })),
    }),
    [scenario, results, update],
  )
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('Chybí ScenarioProvider')
  return s
}
