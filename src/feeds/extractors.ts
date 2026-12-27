import { parseFeed } from 'feedsmith'
import { composeUrlHooks } from 'trousse'
import { attempt, getFeedSiteUrl, resolveFeedBaseUrl } from '../common/discover/utils.js'
import type { DiscoverExtractFn, RepairUrlFn, ResolveUrlFn } from '../common/types.js'
import { isSuccessfulStatus } from '../common/utils.js'
import { readHFeed } from './microformats.js'
import type { FeedResult } from './types.js'

const parseFeedQuietly = (content: string) => {
  try {
    return parseFeed(content)
  } catch {}
}

// The extractor resolves a feed's site link through the caller's url hooks.
// TODO: Take both hooks as one options object in the next major version, since that breaks callers.
export const createExtractFn = (
  resolveUrlFn?: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
): DiscoverExtractFn<FeedResult> => {
  const hooks = composeUrlHooks({ repairUrlFn, resolveUrlFn })

  return ({ content, url, status, method }) => {
    if (method === 'microformats') {
      const feed = isSuccessfulStatus(status) ? readHFeed(content) : undefined

      if (!feed) {
        return { url, isValid: false }
      }

      return { url, isValid: true, format: 'h-feed', ...feed, siteUrl: url }
    }

    // Never accept the body of a non-2xx response (404/500 error pages) as a feed.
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
