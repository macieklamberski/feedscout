import {
  createAcceptHeader,
  feedMimeTypes,
  genericFeedMimeTypes,
  htmlMimeTypes,
  normalizeUrl,
} from 'trousse'
import { composeDiscoverHooks, defaultFetchFn } from '../../common/discover/defaults.js'
import { getDedupeKey, normalizeInput, stripHash } from '../../common/discover/utils.js'
import type { DiscoverInput, ResolveUrlFn } from '../../common/types.js'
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
  const hooks = composeDiscoverHooks(options)
  const normalizedInput = await normalizeInput(
    input,
    withTextBody(fetchFn),
    hooks,
    onError,
    acceptHeader,
  )

  if (!normalizedInput) {
    return []
  }

  // A hub knows its topic without the `#` part of the input, and under the url to keep, since a
  // temporary redirect can end on a signed url that changes each time.
  const pageUrl = stripHash(normalizedInput.url)
  const { keptUrl } = normalizedInput
  const topicUrl = keptUrl ? stripHash(keptUrl) : pageUrl
  // A page url the hooks refuse still names the topic, but no link resolves against it.
  const resolveUrlFn: ResolveUrlFn = (url, baseUrl) => {
    return hooks.resolveUrl(url, !keptUrl && baseUrl === pageUrl ? undefined : baseUrl)
  }

  const urlOptions = { baseUrl: pageUrl, topicUrl, resolveUrlFn }
  const results: Array<HubResult> = []

  if (methods.includes('headers') && normalizedInput.headers) {
    const headerHubs = discoverHubsFromHeaders(normalizedInput.headers, urlOptions)
    results.push(...headerHubs)
  }

  if (methods.includes('feed') && normalizedInput.content) {
    const feedHubs = discoverHubsFromFeed(normalizedInput.content, urlOptions)
    results.push(...feedHubs)
  }

  if (methods.includes('html') && normalizedInput.content) {
    const htmlHubs = discoverHubsFromHtml(normalizedInput.content, urlOptions)
    results.push(...htmlHubs)
  }

  // A self link writes the typed `https://example.com` as `https://example.com/`, and its spelling
  // names the topic of a hub found without a self link too.
  const selfResult = results.find(({ topic }) => {
    return topic !== topicUrl && normalizeUrl(topic, {}) === normalizeUrl(topicUrl, {})
  })

  for (const result of results) {
    if (selfResult && result.topic === topicUrl) {
      result.topic = selfResult.topic
    }
  }

  const readDedupeKey = (url: string): string => {
    return getDedupeKey(hooks.unrepaired.matchUrl(url))
  }

  // An Atom feed carries its hub in a link element that the Feed and HTML methods both read.
  const seen = new Set<string>()

  return results.filter((result) => {
    const key = `${readDedupeKey(result.hub)}\0${readDedupeKey(result.topic)}`

    if (seen.has(key)) {
      return false
    }

    seen.add(key)

    return true
  })
}
