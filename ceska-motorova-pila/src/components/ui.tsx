import { ExternalLink as ExtIcon, Info } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { formatKc, tone } from '../lib/format.ts'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function Card({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface/90 shadow-[0_1px_0_0_rgb(255_255_255/0.03)_inset]', className)} {...rest}>
      {children}
    </div>
  )
}

export type Kind = 'fact' | 'calc' | 'assumption' | 'unknown' | 'synthetic' | 'political'
const KIND: Record<Kind, { label: string; cls: string; help: string }> = {
  fact: { label: 'Fakt', cls: 'bg-info/10 text-info border-info/30', help: 'Oficiální historický údaj ověřený proti zdroji.' },
  calc: { label: 'Výpočet', cls: 'bg-teal/10 text-teal border-teal/30', help: 'Odvozeno výpočtem z faktů a předpokladů.' },
  assumption: { label: 'Předpoklad', cls: 'bg-warn/10 text-warn border-warn/30', help: 'Ekonomický scénářový předpoklad — editovatelný, neověřený.' },
  political: { label: 'Politické hodnocení', cls: 'bg-fuchsia-400/10 text-fuchsia-300 border-fuchsia-400/30', help: 'Politická preference, nikoliv empirický závěr.' },
  unknown: { label: 'Neznámé', cls: 'bg-slate-400/10 text-slate-300 border-slate-400/30 border-dashed', help: 'Hodnota není známa; nenahrazuje se nulou.' },
  synthetic: { label: 'Syntetické', cls: 'bg-violet-400/10 text-violet-300 border-violet-400/30', help: 'Fiktivní demonstrační data.' },
}
export function KindBadge({ k, className }: { k: Kind; className?: string }) {
  const d = KIND[k]
  return (
    <span title={d.help} className={cx('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide', d.cls, className)}>
      {d.label}
    </span>
  )
}

export function Badge({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full border border-line bg-elevated px-2 py-0.5 text-xs text-muted', className)}>
      {children}
    </span>
  )
}

export function Button({
  children,
  variant = 'ghost',
  className,
  ...rest
}: { variant?: 'primary' | 'ghost' | 'danger' | 'subtle' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = {
    primary: 'bg-primary text-[#04130d] hover:bg-emerald-400 border-primary font-semibold',
    ghost: 'border-line bg-elevated/60 text-ink hover:bg-elevated hover:border-slate-500',
    subtle: 'border-transparent bg-transparent text-muted hover:text-ink hover:bg-elevated/60',
    danger: 'border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
  }[variant]
  return (
    <button
      type="button"
      className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed', v, className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = 'md',
}: {
  value: T
  options: { value: T; label: string; title?: string; tone?: string }[]
  onChange: (v: T) => void
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-xl border border-line bg-bg/60 p-0.5">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-[10px] transition-colors',
              size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              active ? cx('bg-elevated text-ink shadow ring-1 ring-line', o.tone) : 'text-muted hover:text-ink',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Help({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label="Vysvětlivka"
        aria-describedby={open ? id : undefined}
        className="text-muted hover:text-info"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <Info size={14} />
      </button>
      {open && (
        <span id={id} role="tooltip" className="absolute left-1/2 top-6 z-50 w-64 -translate-x-1/2 rounded-lg border border-line bg-elevated p-2.5 text-xs font-normal normal-case leading-relaxed tracking-normal text-ink shadow-xl">
          {text}
        </span>
      )}
    </span>
  )
}

export function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-info underline decoration-info/30 underline-offset-2 hover:decoration-info">
      {children}
      <ExtIcon size={12} aria-hidden />
      <span className="sr-only">(otevře se v novém okně)</span>
    </a>
  )
}

export function Money({ v, sign, className }: { v: number | null; sign?: boolean; className?: string }) {
  const t = v === null ? 'zero' : tone(v)
  return (
    <span className={cx('num', v === null && 'italic text-muted', t === 'neg' && 'text-danger', className)}>{formatKc(v, { sign })}</span>
  )
}

export function SectionTitle({ children, sub, icon }: { children: ReactNode; sub?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink">
        {icon}
        {children}
      </h2>
      {sub && <p className="mt-1 max-w-3xl text-sm text-muted">{sub}</p>}
    </div>
  )
}

export function Callout({ tone: t = 'info', children, title }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; children: ReactNode; title?: string }) {
  const cls = {
    info: 'border-info/30 bg-info/5',
    warn: 'border-warn/30 bg-warn/5',
    danger: 'border-danger/40 bg-danger/5',
    ok: 'border-primary/30 bg-primary/5',
  }[t]
  return (
    <div className={cx('rounded-xl border p-3 text-sm', cls)} role={t === 'danger' ? 'alert' : undefined}>
      {title && <div className="mb-1 font-semibold text-ink">{title}</div>}
      <div className="text-slate-300">{children}</div>
    </div>
  )
}
