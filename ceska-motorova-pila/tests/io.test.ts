import { describe, expect, it } from 'vitest'
import { exportScenarioCsv, exportScenarioJson, importScenarioJson, csvText } from '../src/engine/io.ts'
import { computeAllVariants, demoScenario } from '../src/engine/scenarios.ts'

describe('Import a export', () => {
  it('14. Poškozený nebo nevalidní import je bezpečně odmítnut', () => {
    expect(importScenarioJson('{nejde o json').ok).toBe(false)
    expect(importScenarioJson(JSON.stringify({ schema: 'jiny', scenario: {} })).ok).toBe(false)
    const good = JSON.parse(exportScenarioJson(demoScenario()))
    const badValue = structuredClone(good)
    badValue.scenario.reforms[0].params.mid.values.payroll = 1.5 // ne celé Kč
    expect(importScenarioJson(JSON.stringify(badValue)).ok).toBe(false)
    const badTarget = structuredClone(good)
    badTarget.scenario.reforms[0].targetId = 'kap-999'
    const res = importScenarioJson(JSON.stringify(badTarget))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.join(' ')).toContain('kap-999')
    const badShare = structuredClone(good)
    badShare.scenario.reforms[0].params.mid.firstYearRecurringShare = 7
    expect(importScenarioJson(JSON.stringify(badShare)).ok).toBe(false)
  })

  it('15. Export a následný import → shodný scénář i výsledek', () => {
    const s = demoScenario()
    s.automation.included = true
    s.desu.included = true
    const res = importScenarioJson(exportScenarioJson(s))
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.scenario).toEqual(s)
    expect(computeAllVariants(res.scenario)).toEqual(computeAllVariants(s))
  })

  it('CSV: UTF-8 BOM, středník, české sloupce, ochrana proti formula injection', () => {
    const csv = exportScenarioCsv(demoScenario())
    expect(csv.startsWith('﻿')).toBe(true)
    const header = csv.slice(1).split('\r\n')[0]!
    expect(header).toContain('"Čistá roční úspora (Kč)";')
    expect(header).toContain('"Neznámé hodnoty"')
    expect(csv).toContain('"Nízký"')
    expect(csvText('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvText('-1+1')).toBe(`"'-1+1"`)
    expect(csvText('@SUM')).toBe(`"'@SUM"`)
  })
})
