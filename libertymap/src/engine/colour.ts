// Sequential colour ramp for the choropleth. Value → colour is monotonic; missing values never get a ramp colour.
const LOW = [22, 58, 66] // #163a42
const HIGH = [126, 232, 240] // #7ee8f0

export function rampT(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return NaN
  return Math.min(1, Math.max(0, (value - min) / (max - min)))
}

export function rampColour(t: number): string {
  if (!Number.isFinite(t)) throw new Error('rampColour needs a finite t; render missing data with the no-data style')
  const c = LOW.map((l, i) => Math.round(l + (HIGH[i] - l) * t))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}
