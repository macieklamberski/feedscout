import type { MaybePromise } from 'trousse'
import type {
  DiscoverEnrichFn,
  DiscoverMatchUrlFn,
  DiscoverRef,
  DiscoverResolveUrlFn,
  DiscoverUriEntry,
  DiscoverUriHint,
  FetchFn,
} from '../../types.js'

export type PlatformHandler = {
  match: (
    url: string,
    content?: string,
    headers?: Headers,
    resolveUrlFn?: DiscoverResolveUrlFn,
  ) => boolean
  // TODO: Fold DiscoverRef into DiscoverUriEntry as an optional `ref`, as feedsweep's placeholder
  // carries its result and its ref in one item, so an entry can hold a page URL with the enriched
  // URLs as its fallbacks. It makes `uri` optional in an exported type.
  resolve: (
    url: string,
    content?: string,
    headers?: Headers,
    fetchFn?: FetchFn,
    resolveUrlFn?: DiscoverResolveUrlFn,
  ) => MaybePromise<Array<DiscoverUriEntry | DiscoverRef | undefined>>
  // The hint of the feed the URL is, when it is one of the feeds the handler builds.
  getFeedHint?: (url: string) => DiscoverUriHint | undefined
}

export type PlatformMethodOptions = {
  baseUrl: string
  requestedUrl?: string
  handlers: Array<PlatformHandler>
  enrichFn?: DiscoverEnrichFn
  matchUrlFn?: DiscoverMatchUrlFn
  resolveUrlFn?: DiscoverResolveUrlFn
}
