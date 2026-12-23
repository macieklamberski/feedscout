import { composeUrlHooks } from 'trousse'
import type { DiscoverEnrichFn } from '../common/types.js'
import { withAnsweredUrls, withTextBody, withUrlHooks } from '../common/utils.js'
import { defaultFaviconEnrichers } from './defaults.js'
import type { CreateEnrichFaviconFnOptions, FaviconEnricherContext } from './types.js'

// The enrich function of a discovery run, which shares the urls its servers answered with.
export const createRunEnrichFaviconFn = (
  options: CreateEnrichFaviconFnOptions,
  runAnsweredUrls?: Array<string>,
): DiscoverEnrichFn => {
  const { enrichers = defaultFaviconEnrichers, fetchFn } = options
  const hooks = composeUrlHooks(options)

  return async (ref) => {
    const answeredUrls = runAnsweredUrls ?? []
    const answeredFetchFn = withAnsweredUrls(withTextBody(fetchFn), answeredUrls)
    const context: FaviconEnricherContext = {
      fetchFn: withUrlHooks(answeredFetchFn, hooks, answeredUrls),
      resolveUrlFn: hooks.resolveUrl,
    }

    for (const enricher of enrichers) {
      const uris = await enricher(ref, context)

      if (uris) {
        return uris
      }
    }
  }
}

// An enrich function that answers a ref with the first enricher that returns URIs for it.
export const createEnrichFaviconFn = (options: CreateEnrichFaviconFnOptions): DiscoverEnrichFn => {
  return createRunEnrichFaviconFn(options)
}
