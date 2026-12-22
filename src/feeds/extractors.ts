import { parseFeed } from 'feedsmith'
import { composeHelperHooks } from '../common/discover/defaults.js'
import { getFeedSiteUrl } from '../common/discover/utils.js'
import type {
  ComposedDiscoverHooks,
  DiscoverExtractFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils.js'
import type { FeedResult } from './types.js'

const parseFeedQuietly = (content: string) => {
  try {
    return parseFeed(content)
  } catch {}
}

// The extractor resolves a feed's site link through the caller's url hooks.
export const createHookedExtractFn = (
  hooks: ComposedDiscoverHooks,
): DiscoverExtractFn<FeedResult> => {
  return ({ content, url, status }) => {
    // Never accept the body of a non-2xx response (404/500 error pages) as a feed.
    const parsed = content && isSuccessfulStatus(status) ? parseFeedQuietly(content) : undefined

    if (!parsed) {
      return { url, isValid: false }
    }

    const { format, feed } = parsed
    const rawSiteUrl = getFeedSiteUrl(parsed)
    const siteUrl = rawSiteUrl ? hooks.link.resolveUrl(rawSiteUrl, url) : undefined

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

export const createExtractFn = (
  resolveUrlFn?: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
): DiscoverExtractFn<FeedResult> => {
  return createHookedExtractFn(composeHelperHooks({ repairUrlFn, resolveUrlFn }))
}

export const defaultExtractFn: DiscoverExtractFn<FeedResult> = createExtractFn()
