import { useEffect, useState } from 'react'
import { remaining } from '../engine/countdown'
import { useI18n } from '../i18n'

export function Countdown() {
  const { t } = useI18n()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const r = remaining(now)
  const cell = (n: number, l: string) => <span className="cd-cell"><b>{String(n).padStart(2, '0')}</b><i>{l}</i></span>
  return (
    <div className="countdown" data-testid="countdown">
      <p className="kicker">{t.davos} · {t.davosDate}</p>
      {/* Visible every second; screen readers get a calm label instead of a ticking region. */}
      <p className="cd" aria-label={`${r.days} ${t.days}`}>
        {cell(r.days, t.days)}{cell(r.hours, t.hours)}{cell(r.minutes, t.minutes)}{cell(r.seconds, t.seconds)}
      </p>
    </div>
  )
}
