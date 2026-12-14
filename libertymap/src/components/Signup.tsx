import { useState } from 'react'
import { useI18n } from '../i18n'

// Configured at build time. Nothing is sent anywhere unless a visitor submits the form themselves.
//  VITE_SIGNUP_ENDPOINT — URL that accepts a form POST (field "email"), e.g. a newsletter provider's embed endpoint.
//  VITE_SIGNUP_EMAIL    — fallback: opens the visitor's mail app with a pre-filled message to this address.
const ENDPOINT = import.meta.env.VITE_SIGNUP_ENDPOINT as string | undefined
const MAILTO = import.meta.env.VITE_SIGNUP_EMAIL as string | undefined

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())

export function Signup() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'mailto' | 'error'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const configured = Boolean(ENDPOINT || MAILTO)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!isEmail(email)) return setErr(t.invalidEmail)
    if (!consent) return setErr(t.needConsent)
    setErr(null)
    if (ENDPOINT) {
      setState('sending')
      try {
        const body = new FormData()
        body.set('email', email.trim())
        body.set('tag', 'libertymap')
        const r = await fetch(ENDPOINT, { method: 'POST', body, mode: 'cors' })
        setState(r.ok ? 'done' : 'error')
      } catch {
        setState('error')
      }
    } else if (MAILTO) {
      const subject = encodeURIComponent('LibertyMap updates — sign up')
      const bodyTxt = encodeURIComponent(`Please add ${email.trim()} to the LibertyMap update list.\nI agree that this address is used only for LibertyMap updates.`)
      window.location.href = `mailto:${MAILTO}?subject=${subject}&body=${bodyTxt}`
      setState('mailto')
    }
  }

  return (
    <form className="signup" onSubmit={submit} noValidate data-testid="signup">
      <h3>{t.signupTitle}</h3>
      <p>{t.signupText}</p>
      <div className="signup-row">
        <label htmlFor="su-email" className="sr-only">{t.email}</label>
        <input id="su-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!configured} />
        <button className="btn" type="submit" disabled={!configured || state === 'sending'}>{t.subscribe}</button>
      </div>
      <label className="consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={!configured} /> {t.consent}
      </label>
      <p className="signup-status" role="status">
        {!configured ? t.signupOff : err ?? (state === 'done' ? t.signupDone : state === 'mailto' ? t.signupMailto : state === 'error' ? t.signupError : '')}
      </p>
    </form>
  )
}
