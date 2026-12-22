import {
  createAcceptHeader,
  feedMimeTypes,
  genericFeedMimeTypes,
  htmlMimeTypes,
  isNonEmptyString,
} from 'trousse'
import { composeDiscoverHooks, defaultFetchFn } from '../../common/discover/defaults.js'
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
  const { methods = ['headers', 'feed', 'html'], fetchFn = defaultFetchFn } = options
  const hooks = composeDiscoverHooks(options)
  const resolveUrlFn = hooks.link.resolveUrl
  const normalizedInput = await normalizeInput(input, withTextBody(fetchFn), hooks, acceptHeader)

  if (!normalizedInput) {
    return []
  }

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

  // An Atom feed carries its hub in a link element that the Feed and HTML methods both read.
  const seen = new Set<string>()

  // Hubs compare by the URL the caller's matchUrlFn gives and keep the URL as found. A blank
  // answer names no url, so the hub compares with no other.
  return results.filter((result) => {
    const hub = hooks.answer.matchUrl(result.hub)
    const topic = hooks.answer.matchUrl(result.topic)

    if (!isNonEmptyString(hub) || !isNonEmptyString(topic)) {
      return true
    }

    const key = `${hub}\0${topic}`

    if (seen.has(key)) {
      return false
    }

    seen.add(key)

    return true
  })
}
