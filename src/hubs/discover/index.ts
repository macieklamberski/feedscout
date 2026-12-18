import { createAcceptHeader, feedMimeTypes, genericFeedMimeTypes, htmlMimeTypes } from 'trousse'
import { composeDiscoverUrlHooks, defaultFetchFn } from '../../common/discover/defaults.js'
import { normalizeInput } from '../../common/discover/utils.js'
import type { DiscoverInput } from '../../common/types.js'
import { withTextBody } from '../../common/utils.js'
import { discoverHubsFromFeed } from '../feed/index.js'
import { discoverHubsFromHeaders } from '../headers/index.js'
import { discoverHubsFromHtml } from '../html/index.js'
import type { DiscoverHubsOptions, HubResult } from './types.js'

// The input is usually a feed URL but can be a page, so HTML is accepted below the feed types.
const acceptHeader = createAcceptHeader([
  ...feedMimeTypes,
  ...genericFeedMimeTypes,
  ...htmlMimeTypes.map((type) => ({ ...type, quality: 0.7 })),
])

export const discoverHubs = async (
  input: DiscoverInput,
  options: DiscoverHubsOptions = {},
): Promise<Array<HubResult>> => {
  const { methods = ['headers', 'feed', 'html'], fetchFn = defaultFetchFn, onError } = options
  const urlHooks = composeDiscoverUrlHooks(options)
  const resolveUrlFn = urlHooks.repairAndResolveUrl
  const normalizedInput = await normalizeInput(
    input,
    withTextBody(fetchFn),
    onError,
    acceptHeader,
    urlHooks.repairUrl,
  )
  const results: Array<HubResult> = []

  if (methods.includes('headers') && normalizedInput.headers) {
    const headerHubs = discoverHubsFromHeaders(
      normalizedInput.headers,
      normalizedInput.url,
      resolveUrlFn,
    )
    results.push(...headerHubs)
  }

  if (methods.includes('feed') && normalizedInput.content) {
    const feedHubs = discoverHubsFromFeed(
      normalizedInput.content,
      normalizedInput.url,
      resolveUrlFn,
    )
    results.push(...feedHubs)
  }

  if (methods.includes('html') && normalizedInput.content) {
    const htmlHubs = discoverHubsFromHtml(
      normalizedInput.content,
      normalizedInput.url,
      resolveUrlFn,
    )
    results.push(...htmlHubs)
  }

  // Hubs compare by the URL the caller's matchUrlFn gives and keep the URL as found. Each URL is
  // matched once, so a matchUrlFn that throws is reported once per URL.
  const matchedUrls = new Map<string, string>()
  const readMatchUrl = (url: string): string => {
    const cached = matchedUrls.get(url)

    if (cached !== undefined) {
      return cached
    }

    const matched = urlHooks.matchUrl(url)
    matchedUrls.set(url, matched)

    return matched
  }

  // An Atom feed carries its hub in a link element that the Feed and HTML methods both read.
  const seen = new Set<string>()

  return results.filter((result) => {
    const key = `${readMatchUrl(result.hub)}\0${readMatchUrl(result.topic)}`

    if (seen.has(key)) {
      return false
    }

    seen.add(key)

    return true
  })
}
