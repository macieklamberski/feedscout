import { composeUrlHooks } from 'trousse'
import type { CreateEnrichFnOptions, DiscoverEnrichFn, Enricher, EnricherContext } from './types.js'
import { withTextBody, withUrlHooks } from './utils/fetch.js'

// An enrich function that answers a ref with the first enricher that returns URIs for it.
export const createEnrichFn = (
  options: CreateEnrichFnOptions,
  defaultEnrichers: Array<Enricher>,
): DiscoverEnrichFn => {
  const { enrichers = defaultEnrichers, fetchFn } = options
  const hooks = composeUrlHooks(options)
  const context: EnricherContext = {
    fetchFn: withUrlHooks(withTextBody(fetchFn), hooks),
    resolveUrlFn: hooks.resolveUrl,
  }

  return async (ref) => {
    for (const enricher of enrichers) {
      const uris = await enricher(ref, context)

      if (uris) {
        return uris
      }
    }
  }
}
