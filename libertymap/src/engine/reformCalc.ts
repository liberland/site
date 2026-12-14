// Pure calculator for the building-permit pre-check card. No React, fully unit-tested.
export type CalcValues = {
  cases: number
  affectedShare: number // percent 0–100
  hoursSaved: number
  costPerHour: number
  adoptionYear1: number // percent 0–100
  implementationCost: number
  operatingCost: number
}

export type CalcResult = {
  affectedCases: number // interruptions avoided per year at full adoption
  hoursPerYear: number
  annualGross: number // full-adoption gross time value per year
  year1Gross: number
  year1Net: number // year1Gross − one-off − operating
  steadyStateNet: number // annualGross − operating (from year 2, full adoption)
  paybackYears: number | null // null when steady-state net ≤ 0
  valid: boolean
  errors: (keyof CalcValues)[]
}

const clampPct = (v: number) => Math.min(100, Math.max(0, v))

export function validate(v: CalcValues): (keyof CalcValues)[] {
  return (Object.keys(v) as (keyof CalcValues)[]).filter((k) => {
    const x = v[k]
    if (!Number.isFinite(x) || x < 0) return true
    if ((k === 'affectedShare' || k === 'adoptionYear1') && x > 100) return true
    return false
  })
}

export function calculate(v: CalcValues): CalcResult {
  const errors = validate(v)
  if (errors.length) {
    return { affectedCases: 0, hoursPerYear: 0, annualGross: 0, year1Gross: 0, year1Net: 0, steadyStateNet: 0, paybackYears: null, valid: false, errors }
  }
  const affectedCases = v.cases * (clampPct(v.affectedShare) / 100)
  const hoursPerYear = affectedCases * v.hoursSaved
  const annualGross = hoursPerYear * v.costPerHour
  const year1Gross = annualGross * (clampPct(v.adoptionYear1) / 100)
  const year1Net = year1Gross - v.implementationCost - v.operatingCost
  const steadyStateNet = annualGross - v.operatingCost
  // Payback counted from launch: year-1 shortfall recovered by steady-state net in later years.
  let paybackYears: number | null = null
  if (year1Net >= 0) paybackYears = year1Gross > 0 ? (v.implementationCost + v.operatingCost) / year1Gross : 0
  else if (steadyStateNet > 0) paybackYears = 1 + -year1Net / steadyStateNet
  return { affectedCases, hoursPerYear, annualGross, year1Gross, year1Net, steadyStateNet, paybackYears, valid: true, errors: [] }
}
