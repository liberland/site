// České formátování čísel. Vstupy a výpočty jsou v celých Kč; formátování je jen pro zobrazení.
const nf = (digits: number) => new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const intF = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 })

/** 7 950 000 000 → „7,95 mld. Kč“; 56 777 628 → „56,8 mil. Kč“; null → „neznámé“. */
export function formatKc(v: number | null | undefined, opts: { sign?: boolean } = {}): string {
  if (v === null || v === undefined) return 'neznámé'
  const sign = opts.sign && v > 0 ? '+' : v < 0 ? '−' : ''
  const a = Math.abs(v)
  let body: string
  if (a >= 1e9) body = `${nf(2).format(a / 1e9)} mld. Kč`
  else if (a >= 1e6) body = `${nf(a >= 1e8 ? 0 : 1).format(a / 1e6)} mil. Kč`
  else if (a >= 1e4) body = `${nf(0).format(a / 1e3)} tis. Kč`
  else body = `${intF.format(a)} Kč`
  return sign + body
}

/** Přesná částka v Kč: „74 593 317 Kč“. */
export function formatKcExact(v: number | null | undefined): string {
  if (v === null || v === undefined) return 'neznámé'
  return `${v < 0 ? '−' : ''}${intF.format(Math.abs(v))} Kč`
}

export function formatInt(v: number | null | undefined): string {
  return v === null || v === undefined ? 'neznámé' : intF.format(v)
}

export function formatPct(v: number, digits = 1): string {
  return `${nf(digits).format(v * 100)} %`
}

/** Celé Kč → text v mil. Kč pro editaci („19,87217“). */
export function kcToMilInput(v: number | null): string {
  if (v === null) return ''
  return String(Math.round(v) / 1e6).replace('.', ',')
}

/** Text v mil. Kč → celé Kč; prázdný vstup = neznámé (null); neplatný = undefined. */
export function milInputToKc(text: string): number | null | undefined {
  const t = text.trim().replace(/\s/g, '').replace(',', '.')
  if (t === '' || t === '?') return null
  if (!/^-?\d+(\.\d+)?$/.test(t)) return undefined
  const n = Math.round(Number(t) * 1e6)
  return Number.isSafeInteger(n) ? n : undefined
}

export function tone(v: number): 'pos' | 'neg' | 'zero' {
  return v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'
}
