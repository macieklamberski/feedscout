import { type ComposedUrlHooks, getHostname, isPresent, normalizeUrl, stripWww } from 'trousse'
import { composeDiscoverHooks } from '../../discover/defaults.js'
import { reportError, samePageOptions } from '../../discover/utils.js'
import type {
  DiscoverInputObject,
  DiscoverOnErrorFn,
  DiscoverRef,
  DiscoverUriEntry,
  DiscoverUriHint,
  FetchFn,
} from '../../types.js'
import {
  createPageReadLink,
  keepsServerSpelling,
  withAnsweredUrls,
  withUrlHooks,
} from '../../utils.js'
import type {
  PlatformHandler,
  PlatformMethodOptions,
  StandalonePlatformMethodOptions,
} from './types.js'

// The page URL as given, and as matchUrlFn gives it, which only recognizes the page.
type PlatformPage = Omit<DiscoverInputObject, 'status'> & { matchedUrl: string }

const isOnOneHost = (firstUrl: string, secondUrl: string): boolean => {
  const firstHost = getHostname(firstUrl)
  const secondHost = getHostname(secondUrl)

  return !!firstHost && !!secondHost && stripWww(firstHost) === stripWww(secondHost)
}

// A link wrapper answers with a page of its own. A handler that matched the url behind it would
// build that platform's feeds on the wrapper's host, so the page is matched as given.
const getPageMatchUrl = (url: string, matchedUrl: string): string => {
  return isOnOneHost(url, matchedUrl) ? matchedUrl : url
}

const matchesUrlAlone = (handler: PlatformHandler, url: string): boolean => {
  try {
    return handler.match(url)
  } catch {}

  return false
}

// A handler that takes the URL alone owns its host, so it goes ahead of the ones that need a
// marker. A page that links or quotes another platform's marker stays with its own handler.
const orderHandlers = (handlers: Array<PlatformHandler>, url: string): Array<PlatformHandler> => {
  const urlHandlers = handlers.filter((handler) => matchesUrlAlone(handler, url))
  const markerHandlers = handlers.filter((handler) => !urlHandlers.includes(handler))

  return [...urlHandlers, ...markerHandlers]
}

// The hint of the handler feed the URL is, read as the URL arrived.
export const getFeedHint = (
  handlers: Array<PlatformHandler>,
  url: string,
): DiscoverUriHint | undefined => {
  for (const handler of handlers) {
    try {
      const hint = handler.getFeedHint?.(url)

      if (hint) {
        return hint
      }
    } catch {}
  }
}

// The Platform method on a page url the hooks already read, such as one the server answered with.
export const readPlatformUris = async (
  content: string | undefined,
  headers: Headers | undefined,
  options: PlatformMethodOptions,
  hooks: ComposedUrlHooks,
  fetchFn?: FetchFn,
  onError?: DiscoverOnErrorFn,
  answeredUrls: Array<string> = [],
): Promise<Array<DiscoverUriEntry>> => {
  const { baseUrl, handlers, enrichFn } = options
  const { resolveUrl, unrepaired } = hooks
  const handlerFetchFn = fetchFn && withUrlHooks(fetchFn, hooks, answeredUrls)
  // The site page of a feed is requested under a url joined to the feed's own address.
  const requestedUrl = keepsServerSpelling(options.requestedUrl, answeredUrls, hooks)
    ? hooks.unrepaired.resolveUrl(options.requestedUrl)
    : hooks.resolveTypedUrl(options.requestedUrl)
  const entries: Array<DiscoverUriEntry> = []
  const refs: Array<DiscoverRef> = []
  const matchedFetchedUrl = hooks.unrepaired.matchUrl(baseUrl)

  // A URL that is one of a handler's feeds is that feed, and no page parser reads it.
  const ownFeedHint = getFeedHint(handlers, matchedFetchedUrl)

  if (ownFeedHint) {
    return [{ uri: baseUrl, hint: ownFeedHint }]
  }

  const fetchedPage: PlatformPage = {
    url: baseUrl,
    matchedUrl: getPageMatchUrl(baseUrl, matchedFetchedUrl),
    content,
    headers,
  }
  const candidatePages = [fetchedPage]
  let refsUrl: string = baseUrl

  // A page that redirects, to a sign-in page for example, is fetched under another URL. The
  // content and headers belong to that URL, so the requested one is tried without them.
  if (requestedUrl) {
    const matchedRequestedUrl = hooks.unrepaired.matchUrl(requestedUrl)
    const normalizedFetched = normalizeUrl(baseUrl, samePageOptions)
    const isFetchedPage =
      normalizeUrl(requestedUrl, samePageOptions) === normalizedFetched ||
      normalizeUrl(matchedRequestedUrl, samePageOptions) === normalizedFetched

    // A requested link wrapper led to a page on another host, and its own site holds none of the
    // page's feeds.
    const isLeftWrapper =
      !isOnOneHost(requestedUrl, matchedRequestedUrl) && !isOnOneHost(requestedUrl, baseUrl)

    // A site that moved to another host still answers its old feed URLs with entries that
    // stopped the day it moved.
    if (!isFetchedPage && !isLeftWrapper && isOnOneHost(matchedRequestedUrl, matchedFetchedUrl)) {
      candidatePages.push({
        url: requestedUrl,
        matchedUrl: getPageMatchUrl(requestedUrl, matchedRequestedUrl),
      })
    }
  }

  for (const page of candidatePages) {
    // Without content and headers every match is on the URL alone, and the order already holds.
    const hasMarkers = page.content !== undefined || page.headers !== undefined
    const pageHandlers = hasMarkers ? orderHandlers(handlers, page.matchedUrl) : handlers

    const readLink = createPageReadLink(page.url, page.content, resolveUrl, unrepaired.resolveUrl)
    const pageContext = {
      content: page.content,
      headers: page.headers,
      resolveUrlFn: resolveUrl,
      readLink,
    }

    for (const handler of pageHandlers) {
      try {
        if (!handler.match(page.matchedUrl, pageContext)) {
          continue
        }

        // A handler that takes the fetched URL alone and refuses it with its content has read the
        // page and declined it, the sign-up page of an unregistered blog for example.
        if (page !== fetchedPage && handler.match(fetchedPage.matchedUrl)) {
          const hasDeclined = !handler.match(fetchedPage.matchedUrl, {
            content,
            headers,
            resolveUrlFn: resolveUrl,
            readLink: createPageReadLink(baseUrl, content, resolveUrl, unrepaired.resolveUrl),
          })

          if (hasDeclined) {
            continue
          }
        }

        const items = await handler.resolve(page.url, {
          ...pageContext,
          fetchFn: handlerFetchFn,
        })
        const resolved = items.filter(isPresent)

        // A handler that matched but found nothing leaves the page to the handlers after it.
        if (resolved.length === 0) {
          continue
        }

        for (const item of resolved) {
          if ('uri' in item) {
            entries.push(item)
            continue
          }

          refs.push(item)
        }

        break
      } catch (error) {
        reportError(onError, error, { phase: 'platformHandler', url: page.url })
      }
    }

    if (entries.length > 0 || refs.length > 0) {
      refsUrl = page.url
      break
    }
  }

  if (!enrichFn) {
    return entries
  }

  // Each ref is enriched on its own, so one that fails leaves the icons of the others.
  for (const ref of refs) {
    try {
      const uris = await enrichFn(ref)

      for (const uri of uris ?? []) {
        entries.push({ uri })
      }
    } catch (error) {
      reportError(onError, error, { phase: 'enrichFn', url: refsUrl })
    }
  }

  return entries
}

type DiscoverUrisFromPlatformFn = {
  (
    content: string | undefined,
    options: StandalonePlatformMethodOptions,
  ): Promise<Array<DiscoverUriEntry>>

  /** @deprecated Use `discoverUrisFromPlatform(content, options)`. Removed in 4.0.0. */
  (
    content: string | undefined,
    headers: Headers | undefined,
    options: PlatformMethodOptions,
    fetchFn?: FetchFn,
    onError?: DiscoverOnErrorFn,
  ): Promise<Array<DiscoverUriEntry>>
}

export const discoverUrisFromPlatform: DiscoverUrisFromPlatformFn = async (
  content: string | undefined,
  ...rest:
    | [StandalonePlatformMethodOptions]
    | [Headers | undefined, PlatformMethodOptions, FetchFn?, DiscoverOnErrorFn?]
) => {
  const options: StandalonePlatformMethodOptions =
    rest.length === 1
      ? rest[0]
      : { ...rest[1], headers: rest[0], fetchFn: rest[2], onError: rest[3] }
  const { headers, fetchFn, onError } = options
  const hooks = composeDiscoverHooks(options)
  const baseUrl = hooks.resolveTypedUrl(options.baseUrl)

  if (!baseUrl) {
    return []
  }

  const answeredUrls: Array<string> = []

  return await readPlatformUris(
    content,
    headers,
    { ...options, baseUrl },
    hooks,
    fetchFn && withAnsweredUrls(fetchFn, answeredUrls),
    onError,
    answeredUrls,
  )
}
