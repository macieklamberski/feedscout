import type {
  CreateEnrichFnOptions,
  DiscoverEnrichFn,
  DiscoverOptions,
  Enricher,
  EnricherContext,
} from '../common/types.js'

// TODO: Extend with metadata (rel, sizes, type) from HTML attributes.
export type FaviconResult = object

export type FaviconEnricherContext = EnricherContext

export type FaviconEnricher = Enricher

export type CreateEnrichFaviconFnOptions = CreateEnrichFnOptions

export type DiscoverFaviconsOptions<TValid> = DiscoverOptions<TValid> & {
  enrichFn?: DiscoverEnrichFn | false
}
