// Davos countdown target: 18 January 2027, 00:00 Central European Time (UTC+1).
export const DAVOS_TARGET = Date.UTC(2027, 0, 17, 23, 0, 0)

export type Remaining = { days: number; hours: number; minutes: number; seconds: number; done: boolean }

export function remaining(now: number, target = DAVOS_TARGET): Remaining {
  const ms = Math.max(0, target - now)
  const s = Math.floor(ms / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: ms === 0 }
}
