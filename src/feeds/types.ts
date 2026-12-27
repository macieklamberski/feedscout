import type {
  CreateEnrichFnOptions,
  DiscoverEnrichFn,
  DiscoverOptions,
  Enricher,
  EnricherContext,
} from '../common/types.js'

export type FeedResult = {
  format: 'rss' | 'atom' | 'json' | 'rdf'
  title?: string
  description?: string
  siteUrl?: string
}

export type FeedEnricherContext = EnricherContext

export type FeedEnricher = Enricher

export type CreateEnrichFeedFnOptions = CreateEnrichFnOptions

export type DiscoverFeedsOptions<TValid> = DiscoverOptions<
  TValid,
  'platform' | 'html' | 'headers' | 'guess'
> & {
  enrichFn?: DiscoverEnrichFn
}
