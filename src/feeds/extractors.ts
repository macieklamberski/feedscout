import { parseFeed } from 'feedsmith'
import { composeUrlHooks } from 'trousse'
import { attempt, getFeedSiteUrl, resolveFeedBaseUrl } from '../common/discover/utils.js'
import type {
  DiscoverExtractFn,
  DiscoverInputObject,
  RepairUrlFn,
  ResolveUrlFn,
} from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils.js'
import type { FeedResult } from './types.js'

// Feedsmith's detectors also match an HTML page with trackback RDF in a comment, so only the root
// element counts here.
const feedRootRegex = /^\s*(?:<[?!][^>]*>\s*)*<(?:\w+:)?(?:rss|feed|rdf)[\s>]/i
const feedItemRegex = /<(?:\w+:)?(?:item|entry)[\s>]/i

const parseFeedQuietly = (content: string) => {
  try {
    return parseFeed(content)
  } catch {}
}

// A server that has no feed for an address can still answer 200 with a feed that holds nothing. A
// broken feed does not parse either, but its items show that the address has one.
export const isEmptyFeed = ({ content, status }: DiscoverInputObject): boolean => {
  if (!content || !isSuccessfulStatus(status) || !feedRootRegex.test(content)) {
    return false
  }

  return !feedItemRegex.test(content) && !parseFeedQuietly(content)
}

// The extractor resolves a feed's site link through the caller's url hooks.
// TODO: Take both hooks as one options object in the next major version, since that breaks callers.
export const createExtractFn = (
  resolveUrlFn?: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
): DiscoverExtractFn<FeedResult> => {
  const hooks = composeUrlHooks({ repairUrlFn, resolveUrlFn })

  return ({ content, url, status }) => {
    const parsed = content && isSuccessfulStatus(status) ? parseFeedQuietly(content) : undefined

    if (!parsed) {
      return { url, isValid: false }
    }

    const { format, feed } = parsed
    // A resolver that throws on the site link leaves the feed without one, not invalid.
    const siteUrl = attempt(
      () => {
        const baseUrl = resolveFeedBaseUrl(parsed, url, hooks.resolveUrl)

        return hooks.resolveUrl(getFeedSiteUrl(parsed), baseUrl)
      },
      undefined,
      'resolveUrlFn',
      undefined,
    )

    switch (format) {
      case 'rss':
      case 'rdf':
      case 'json':
        return {
          url,
          isValid: true,
          format,
          title: feed.title,
          description: feed.description,
          siteUrl,
        }
      case 'atom':
        return {
          url,
          isValid: true,
          format,
          title: feed.title?.value,
          description: feed.subtitle?.value,
          siteUrl,
        }
    }
  }
}

export const defaultExtractFn: DiscoverExtractFn<FeedResult> = createExtractFn()
