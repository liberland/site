// Demonstrační lokální vyhledávání (MiniSearch + deterministická pravidla). Nejde o generativní AI.
// Rozhraní ArchiveSearchProvider umožní později nahradit tuto implementaci RAG systémem
// s dohledatelnými citacemi (vrací stejné struktury: dokument, odstavec, zvýrazněné úseky).
import MiniSearch from 'minisearch'

export interface ArchiveDocument {
  id: string
  type: string
  title: string
  date: string
  issuer: string
  facts: Record<string, string>
  paragraphs: string[]
}

export interface Highlight {
  text: string
  match: boolean
}

export interface IntentRule {
  id: string
  pattern: string
  alsoRequires: string
  boostTypes: string[]
  explanation: string
}

export interface SearchResponseMeta {
  appliedRules: IntentRule[]
  expandedTerms: string[]
}

export interface SearchHit {
  docId: string
  docType: string
  docTitle: string
  paragraphIndex: number
  score: number
  highlights: Highlight[]
  matchedTerms: string[]
}

export interface ArchiveSearchProvider {
  search(query: string, limit?: number): SearchHit[]
  explain(query: string): SearchResponseMeta
}

const STOPWORDS = new Set(
  'a i k o s u v z na je jsou se si to ten ta te ze do od po pro pri při za kde kdo co jak jaky jaká jaký jake které ktery který ktera která ma má mi mne mně najdi najit najít ukaz ukaž zobraz chci potrebuji potřebuji prosim prosím nebo ani jen tak ve ke by byl byla bylo jsem jsme'
    .split(' ')
    .map((w) => fold(w)),
)

/** Malá písmena bez diakritiky. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Jednoduchá česká „stemmatizace“ zkrácením na prvních 5 znaků (dostatečné pro demonstrační fulltext). */
export function stem(word: string): string {
  const f = fold(word)
  return f.length > 5 ? f.slice(0, 5) : f
}

export function tokenize(text: string): string[] {
  return fold(text)
    .split(/[^\p{L}\p{N}/]+/u)
    .filter(Boolean)
}

export function makeSearchProvider(docs: ArchiveDocument[], synonyms: string[][], rules: IntentRule[] = []): ArchiveSearchProvider {
  const synonymStems = synonyms.map((group) => new Set(group.flatMap((g) => tokenize(g).map(stem))))
  type Para = { id: string; docId: string; docType: string; docTitle: string; paragraphIndex: number; text: string; title: string }
  const paras: Para[] = docs.flatMap((d) =>
    d.paragraphs.map((text, i) => ({ id: `${d.id}#${i}`, docId: d.id, docType: d.type, docTitle: d.title, paragraphIndex: i, text, title: d.title })),
  )
  const ms = new MiniSearch<Para>({
    fields: ['text', 'title'],
    storeFields: ['docId', 'docType', 'docTitle', 'paragraphIndex', 'text'],
    tokenize: (t) => tokenize(t),
    processTerm: (t) => (STOPWORDS.has(t) ? null : stem(t)),
    searchOptions: { boost: { title: 1.5 }, prefix: true, fuzzy: 0.15, combineWith: 'OR' },
  })
  ms.addAll(paras)

  const expand = (query: string): string[] => {
    const terms = tokenize(query)
      .filter((t) => !STOPWORDS.has(t))
      .map(stem)
    const out = new Set(terms)
    for (const t of terms) for (const g of synonymStems) if (g.has(t)) g.forEach((x) => out.add(x))
    return [...out]
  }

  const applied = (query: string) => {
    const q = fold(query)
    return rules.filter((r) => new RegExp(r.pattern).test(q) && (!r.alsoRequires || new RegExp(r.alsoRequires).test(q)))
  }

  return {
    explain(query) {
      return { appliedRules: applied(query), expandedTerms: expand(query) }
    },
    search(query, limit = 8) {
      const terms = expand(query)
      const boost = new Set(applied(query).flatMap((r) => r.boostTypes))
      if (terms.length === 0) return []
      const original = new Set(tokenize(query).map(stem))
      const results = ms.search(terms.join(' '))
      return results.map((r) => {
        const text = r.text as string
        const termSet = new Set(terms)
        const highlights: Highlight[] = []
        const matched = new Set<string>()
        for (const part of text.split(/([\p{L}\p{N}/]+)/u)) {
          if (!part) continue
          const st = /[\p{L}\p{N}]/u.test(part) ? stem(part) : ''
          const isMatch = st !== '' && !STOPWORDS.has(fold(part)) && [...termSet].some((t) => st.startsWith(t) || t.startsWith(st) && st.length >= 4)
          if (isMatch) matched.add(part)
          const last = highlights[highlights.length - 1]
          if (last && last.match === isMatch) last.text += part
          else highlights.push({ text: part, match: isMatch })
        }
        // Přímé shody dotazu mají přednost před shodami jen přes synonyma.
        const directBonus = [...matched].some((m) => original.has(stem(m))) ? 1.2 : 1
        const ruleBonus = boost.has(r.docType as string) ? 2 : 1
        return {
          docId: r.docId as string,
          docType: r.docType as string,
          docTitle: r.docTitle as string,
          paragraphIndex: r.paragraphIndex as number,
          score: Math.round(r.score * directBonus * ruleBonus * 100) / 100,
          highlights,
          matchedTerms: [...matched],
        }
      }).sort((a, b) => b.score - a.score).slice(0, limit)
    },
  }
}
