import { AlertCircle, CheckCircle2, CircleDashed, FilePlus2, FileText, FolderOpen, RotateCcw, Search, ShieldAlert, UserCheck, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Callout, Card, KindBadge, SectionTitle, SourceLink, cx } from '../components/ui.tsx'
import { constructionCase } from '../data/index.ts'
import { makeSearchProvider, type ArchiveDocument } from '../archive/search.ts'
import { checkCompleteness, STATUS_LABEL, summarize, type CheckStatus } from '../archive/completeness.ts'

const STORAGE = 'ceska-motorova-pila/archive/v1'
const STATUS_ICON: Record<CheckStatus, { icon: typeof CheckCircle2; cls: string }> = {
  splneno: { icon: CheckCircle2, cls: 'text-primary' },
  chybi: { icon: XCircle, cls: 'text-danger' },
  nesoulad: { icon: AlertCircle, cls: 'text-danger' },
  'nevyzaduje-se': { icon: CircleDashed, cls: 'text-muted' },
  'k-overeni': { icon: UserCheck, cls: 'text-warn' },
}

function loadAdded(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export default function Archive() {
  const [added, setAdded] = useState<string[]>(loadAdded)
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [openDoc, setOpenDoc] = useState<{ id: string; para?: number } | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(added))
    } catch {
      /* nedostupné úložiště */
    }
  }, [added])

  const docs: ArchiveDocument[] = useMemo(
    () => [...constructionCase.documents, ...constructionCase.pendingDocuments.filter((d) => added.includes(d.id))],
    [added],
  )
  const provider = useMemo(() => makeSearchProvider(docs, constructionCase.synonyms, constructionCase.intentRules), [docs])
  const hits = useMemo(() => (submitted ? provider.search(submitted) : []), [provider, submitted])
  const meta = useMemo(() => (submitted ? provider.explain(submitted) : null), [provider, submitted])
  const checks = useMemo(() => checkCompleteness(constructionCase.checklist, docs), [docs])
  const sum = summarize(checks)
  const pending = constructionCase.pendingDocuments.filter((d) => !added.includes(d.id))
  const doc = openDoc ? docs.find((d) => d.id === openDoc.id) : null

  const run = (q: string) => {
    setQuery(q)
    setSubmitted(q)
  }

  return (
    <div className="space-y-5">
      <SectionTitle
        icon={<FolderOpen size={18} className="text-primary" />}
        sub="Funkční demonstrace: fulltextové vyhledávání v dokumentech spisu, kontrola úplnosti podle modelového případu a doplnění chybějícího podkladu. Demonstrační vyhledávání a automatická kontrola — nejde o generativní AI."
      >
        Digitální stavební archiv
      </SectionTitle>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Badge className="font-mono text-ink">{constructionCase.caseId}</Badge>
              <KindBadge k="synthetic" />
              <Badge>Demonstrační vyhledávání (MiniSearch + pravidla)</Badge>
            </div>
            <h3 className="mt-1.5 text-lg font-semibold">{constructionCase.title}</h3>
          </div>
          <div className={cx('rounded-xl border px-3 py-2 text-sm', sum.complete ? 'border-primary/40 bg-primary/10 text-primary' : 'border-danger/40 bg-danger/10 text-danger')} data-testid="archive-status">
            {sum.complete ? 'Podklady úplné — připraveno k posouzení úředníkem' : `Neúplné: ${sum.missingCount} chybějící podklad(y)`}
          </div>
        </div>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setSubmitted(query)
          }}
          role="search"
        >
          <label className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zeptejte se česky, např. „Kde je vyjádření k elektřině?“"
              aria-label="Vyhledávání ve spisu"
              data-testid="archive-search"
              className="w-full rounded-xl border border-line bg-bg/70 py-2.5 pl-9 pr-3 text-base outline-none focus:border-info"
            />
          </label>
          <Button variant="primary" type="submit">
            Hledat
          </Button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {constructionCase.exampleQueries.map((q) => (
            <button key={q} type="button" onClick={() => run(q)} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-info hover:text-ink">
              {q}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {submitted && (
            <Card className="p-4" data-testid="archive-results">
              <h3 className="mb-1 font-semibold">
                Výsledky pro „{submitted}“ <span className="text-sm font-normal text-muted">({hits.length})</span>
              </h3>
              {meta && (
                <p className="mb-3 text-xs text-muted">
                  Hledané kmeny slov (vč. synonym): {meta.expandedTerms.join(', ') || '—'}
                  {meta.appliedRules.map((r) => (
                    <span key={r.id} className="block text-info">
                      Pravidlo: {r.explanation}
                    </span>
                  ))}
                </p>
              )}
              {hits.length === 0 ? (
                <p className="text-sm text-muted">Nic nenalezeno. Zkuste jiná slova — pokud podklad ve spisu chybí, ukáže to kontrola úplnosti.</p>
              ) : (
                <ol className="space-y-2">
                  {hits.map((h) => (
                    <li key={`${h.docId}-${h.paragraphIndex}`}>
                      <button
                        type="button"
                        onClick={() => setOpenDoc({ id: h.docId, para: h.paragraphIndex })}
                        className="w-full rounded-xl border border-line bg-bg/40 p-3 text-left hover:border-info"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-muted">
                          <span className="flex items-center gap-1.5 font-medium text-ink">
                            <FileText size={14} className="text-info" /> {h.docTitle} <span className="font-mono text-muted">{h.docId}</span>
                          </span>
                          <span className="num">relevance {h.score.toLocaleString('cs-CZ')}</span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-300">
                          {h.highlights.map((s, i) => (s.match ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}
                        </p>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}

          {doc && (
            <Card className="p-4" data-testid="doc-viewer">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-muted">
                    Zdrojový dokument <span className="font-mono">{doc.id}</span> · {new Date(doc.date).toLocaleDateString('cs-CZ')} · {doc.issuer}
                  </div>
                  <h3 className="font-semibold">{doc.title}</h3>
                </div>
                <Button variant="subtle" onClick={() => setOpenDoc(null)} aria-label="Zavřít dokument">
                  ×
                </Button>
              </div>
              <div className="mt-3 space-y-2 rounded-xl border border-line bg-[#0b1222] p-4 font-serif text-[15px] leading-relaxed text-slate-200">
                {doc.paragraphs.map((p, i) => (
                  <p key={i} className={cx(openDoc?.para === i && 'rounded bg-warn/10 ring-1 ring-warn/40')}>
                    {p}
                  </p>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Dokumenty ve spisu ({docs.length})</h3>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {docs.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => setOpenDoc({ id: d.id })} className="flex w-full items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-left text-sm hover:border-info">
                    <FileText size={14} className="shrink-0 text-info" />
                    <span className="truncate">{d.title}</span>
                    {added.includes(d.id) && <Badge className="ml-auto border-primary/30 text-primary">doplněno</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              Kontrola úplnosti <KindBadge k="calc" />
            </h3>
            <ul className="space-y-2" data-testid="checklist">
              {checks.map((c) => {
                const S = STATUS_ICON[c.status]
                return (
                  <li key={c.ruleId} className="flex gap-2 text-sm" data-status={c.status} data-rule={c.ruleId}>
                    <S.icon size={17} className={cx('mt-0.5 shrink-0', S.cls)} aria-hidden />
                    <div>
                      <div className="font-medium">
                        {c.label} <span className={cx('text-xs font-normal', S.cls)}>— {STATUS_LABEL[c.status]}</span>
                      </div>
                      <div className="text-xs text-muted">{c.basis}</div>
                      <div className="text-xs text-slate-400">{c.detail}</div>
                    </div>
                  </li>
                )
              })}
            </ul>
            {pending.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-line pt-3">
                {pending.map((p) => (
                  <Button key={p.id} variant="primary" onClick={() => setAdded((a) => [...a, p.id])} data-testid="add-missing">
                    <FilePlus2 size={15} /> Doplnit připravený syntetický podklad: {p.title}
                  </Button>
                ))}
                <p className="text-xs text-muted">Simulace doručení podkladu do spisu. Nic se nepodává žádnému správnímu orgánu.</p>
              </div>
            )}
            {added.length > 0 && (
              <Button variant="subtle" className="mt-3 text-xs" onClick={() => setAdded([])}>
                <RotateCcw size={13} /> Obnovit spis do původního stavu
              </Button>
            )}
          </Card>
          <Card className="p-4">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <ShieldAlert size={16} className="text-warn" /> Co musí ověřit člověk
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
              {constructionCase.humanReview.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </Card>
          <Callout tone="info" title="Předpoklady modelového případu">
            <ul className="list-disc space-y-1 pl-4">
              {constructionCase.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-3">
              {constructionCase.legalSources.map((s) => (
                <SourceLink key={s.url} href={s.url}>
                  {s.label}
                </SourceLink>
              ))}
            </div>
          </Callout>
        </div>
      </div>
    </div>
  )
}
