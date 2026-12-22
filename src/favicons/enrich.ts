import { composeHelperHooks } from '../common/discover/defaults.js'
import type { ComposedDiscoverHooks, DiscoverEnrichFn } from '../common/types.js'
import { withResolvedUrl, withTextBody } from '../common/utils.js'
import { defaultFaviconEnrichers } from './defaults.js'
import type { CreateEnrichFaviconFnOptions, FaviconEnricherContext } from './types.js'

// An enrich function that answers a ref with the first enricher that returns URIs for it.
export const createHookedEnrichFn = (
  options: CreateEnrichFaviconFnOptions,
  hooks: ComposedDiscoverHooks,
): DiscoverEnrichFn => {
  const { enrichers = defaultFaviconEnrichers, fetchFn } = options
  const resolveUrlFn = hooks.link.resolveUrl
  const context: FaviconEnricherContext = {
    fetchFn: withResolvedUrl(withTextBody(fetchFn), resolveUrlFn),
    resolveUrlFn,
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

export const createEnrichFaviconFn = (options: CreateEnrichFaviconFnOptions): DiscoverEnrichFn => {
  return createHookedEnrichFn(options, composeHelperHooks(options))
}
