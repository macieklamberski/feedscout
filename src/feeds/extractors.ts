import { parseFeed } from 'feedsmith'
import { composeDiscoverUrlHooks } from '../common/discover/defaults.js'
import { attempt, getFeedSiteUrl } from '../common/discover/utils.js'
import type { DiscoverExtractFn, ResolveUrlFn } from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils.js'
import type { FeedResult } from './types.js'

type CreateExtractFn = (resolveUrlFn: ResolveUrlFn) => DiscoverExtractFn<FeedResult>

// The extractor resolves a feed's site link through the caller's url hooks.
export const createExtractFn: CreateExtractFn = (resolveUrlFn) => {
  return ({ content, url, status }) => {
    // Never accept the body of a non-2xx response (404/500 error pages) as a feed.
    if (!content || !isSuccessfulStatus(status)) {
      return { url, isValid: false }
    }

    try {
      const parsed = parseFeed(content)
      const { format, feed } = parsed
      const rawSiteUrl = getFeedSiteUrl(parsed)
      const siteUrl = rawSiteUrl
        ? attempt(() => resolveUrlFn(rawSiteUrl, url), undefined, 'resolveUrlFn', undefined)
        : undefined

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
    } catch {
      // Silently fail and go further with the default return.
    }

    return { url, isValid: false }
  }
}

export const defaultExtractFn: DiscoverExtractFn<FeedResult> = createExtractFn(
  composeDiscoverUrlHooks({}).repairAndResolveUrl,
)
