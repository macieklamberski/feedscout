import type { ComposedUrlHooks, MaybePromise } from 'trousse'
import type {
  DiscoverEnrichFn,
  DiscoverRef,
  DiscoverUriEntry,
  DiscoverUriHint,
  FetchFn,
  MatchUrlFn,
  ResolveUrlFn,
} from '../../types.js'
import type { ReadLinkFn } from '../../utils.js'

// What the Platform method passes a handler beside the page URL.
export type PlatformMatchContext = {
  content?: string
  headers?: Headers
  resolveUrlFn?: ResolveUrlFn
  // The page's links, read against the page url through the caller's url hooks.
  readLink?: ReadLinkFn
}

export type PlatformResolveContext = PlatformMatchContext & {
  fetchFn?: FetchFn
}

export type PlatformHandler = {
  match: (url: string, context?: PlatformMatchContext) => boolean
  // TODO: Fold DiscoverRef into DiscoverUriEntry as an optional `ref`, as feedsweep's placeholder
  // carries its result and its ref in one item, so an entry can hold a page URL with the enriched
  // URLs as its fallbacks. It makes `uri` optional in an exported type.
  resolve: (
    url: string,
    context?: PlatformResolveContext,
  ) => MaybePromise<Array<DiscoverUriEntry | DiscoverRef | undefined>>
  // The hint of the feed the URL is, when it is one of the feeds the handler builds.
  getFeedHint?: (url: string) => DiscoverUriHint | undefined
}

export type PlatformMethodOptions = {
  baseUrl: string
  requestedUrl?: string
  handlers: Array<PlatformHandler>
  enrichFn?: DiscoverEnrichFn
  matchUrlFn?: MatchUrlFn
  resolveUrlFn?: ResolveUrlFn
  // Resolves the page url, which the caller already repaired, without repairing it again.
  resolvePageUrlFn?: ComposedUrlHooks['resolveUrl']
}
