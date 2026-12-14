import { describe, expect, it } from 'vitest'
import { calculate, type CalcValues } from '../src/engine/reformCalc'
import { remaining, DAVOS_TARGET } from '../src/engine/countdown'
import { formatHash, parseHash } from '../src/route'
import { rampColour, rampT } from '../src/engine/colour'

const base: CalcValues = { cases: 61613, affectedShare: 30, hoursSaved: 6, costPerHour: 500, adoptionYear1: 50, implementationCost: 25_000_000, operatingCost: 4_000_000 }

describe('reform calculator', () => {
  it('computes gross, year-1 net and payback from the formula', () => {
    const r = calculate(base)
    expect(r.affectedCases).toBeCloseTo(18483.9, 6)
    expect(r.hoursPerYear).toBeCloseTo(110903.4, 6)
    expect(r.annualGross).toBeCloseTo(55_451_700, 3)
    expect(r.year1Gross).toBeCloseTo(27_725_850, 3)
    expect(r.year1Net).toBeCloseTo(27_725_850 - 29_000_000, 3)
    expect(r.steadyStateNet).toBeCloseTo(51_451_700, 3)
    expect(r.paybackYears!).toBeCloseTo(1 + 1_274_150 / 51_451_700, 9)
  })

  it('reacts to every input', () => {
    const r0 = calculate(base)
    expect(calculate({ ...base, cases: base.cases * 2 }).annualGross).toBeCloseTo(r0.annualGross * 2, 3)
    expect(calculate({ ...base, costPerHour: 1000 }).annualGross).toBeCloseTo(r0.annualGross * 2, 3)
    expect(calculate({ ...base, implementationCost: 0 }).year1Net).toBeCloseTo(r0.year1Net + 25_000_000, 3)
    expect(calculate({ ...base, adoptionYear1: 100 }).year1Gross).toBeCloseTo(r0.annualGross, 3)
  })

  it('reports no payback when running costs exceed the gross effect', () => {
    const r = calculate({ ...base, hoursSaved: 0.1 })
    expect(r.steadyStateNet).toBeLessThan(0)
    expect(r.paybackYears).toBeNull()
  })

  it('zero inputs give zero, not NaN', () => {
    const r = calculate({ cases: 0, affectedShare: 0, hoursSaved: 0, costPerHour: 0, adoptionYear1: 0, implementationCost: 0, operatingCost: 0 })
    expect(r.valid).toBe(true)
    expect(r.annualGross).toBe(0)
    expect(r.year1Net).toBe(0)
  })

  it('rejects negative, non-finite and >100 % inputs instead of computing', () => {
    expect(calculate({ ...base, cases: -1 }).errors).toEqual(['cases'])
    expect(calculate({ ...base, hoursSaved: NaN }).valid).toBe(false)
    expect(calculate({ ...base, affectedShare: 120 }).errors).toEqual(['affectedShare'])
  })
})

describe('Davos countdown', () => {
  it('targets 18 Jan 2027 00:00 CET', () => {
    expect(new Date(DAVOS_TARGET).toISOString()).toBe('2027-01-17T23:00:00.000Z')
  })
  it('splits the remaining time and stops at zero', () => {
    const r = remaining(DAVOS_TARGET - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)
    expect(r).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5, done: false })
    expect(remaining(DAVOS_TARGET + 1000).done).toBe(true)
  })
})

describe('routing and colour', () => {
  it('round-trips deep links and ignores junk', () => {
    expect(parseHash('#/CZE/rule-of-law')).toEqual({ iso3: 'CZE', layer: 'rule-of-law' })
    expect(parseHash('#/srb')).toEqual({ iso3: 'SRB', layer: 'economic-freedom' })
    expect(parseHash('#/xx/unknown-layer')).toEqual({ iso3: null, layer: 'economic-freedom' })
    expect(formatHash({ iso3: 'SRB', layer: 'ai-blockchain' })).toBe('#/SRB/ai-blockchain')
    expect(parseHash(formatHash({ iso3: 'FRA', layer: 'personal-freedoms' }))).toEqual({ iso3: 'FRA', layer: 'personal-freedoms' })
  })
  it('maps values monotonically and refuses to colour missing data', () => {
    expect(rampT(50, 0, 100)).toBe(0.5)
    expect(rampT(150, 0, 100)).toBe(1)
    expect(() => rampColour(NaN)).toThrow()
  })
})
