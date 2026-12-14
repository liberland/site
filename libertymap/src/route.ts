import { LAYER_IDS, type LayerId } from './schema'

// Hash routing (#/CZE/rule-of-law) so deep links survive a refresh on any static host and sub-path without rewrites.
export type Route = { iso3: string | null; layer: LayerId }
export const DEFAULT_LAYER: LayerId = 'economic-freedom'

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  let iso3: string | null = null
  let layer: LayerId = DEFAULT_LAYER
  for (const p of parts) {
    const up = p.toUpperCase()
    if (/^[A-Z]{3}$/.test(up) && !iso3) iso3 = up
    else if ((LAYER_IDS as readonly string[]).includes(p)) layer = p as LayerId
  }
  return { iso3, layer }
}

export function formatHash(r: Route): string {
  return `#/${r.iso3 ? r.iso3 + '/' : ''}${r.layer}`
}
