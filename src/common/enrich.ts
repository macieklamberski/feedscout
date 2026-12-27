import { composeUrlHooks } from 'trousse'
import type { CreateEnrichFnOptions, DiscoverEnrichFn, Enricher, EnricherContext } from './types.js'
import { withAnsweredUrls, withTextBody, withUrlHooks } from './utils.js'

// An enrich function that answers a ref with the first enricher that returns URIs for it. A
// discovery run passes the urls its servers answered with.
export const createEnrichFn = (
  options: CreateEnrichFnOptions,
  defaultEnrichers: Array<Enricher>,
  runAnsweredUrls?: Array<string>,
): DiscoverEnrichFn => {
  const { enrichers = defaultEnrichers, fetchFn } = options
  const hooks = composeUrlHooks(options)

  return async (ref) => {
    const answeredUrls = runAnsweredUrls ?? []
    const answeredFetchFn = withAnsweredUrls(withTextBody(fetchFn), answeredUrls)
    const context: EnricherContext = {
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
