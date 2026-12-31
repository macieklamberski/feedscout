import { pixelfed } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasAnyMeta, hasMarker } from '../../common/utils.js'

// Discoverability: Unmeasured, handler emits no feed.

const metaMarkers: Array<[string, string]> = [
  ['generator', 'pixelfed'],
  ['application-name', 'Pixelfed'],
]

const feeds = withHintLabels(pixelfed.feeds)

export const isPixelfedHtml = (content: string): boolean => {
  return hasAnyMeta(content, metaMarkers)
}

// Pixelfed 0.16 prints neither meta, and its session cookie is the only marker left.
export const isPixelfedHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('pxfs')
}

export const pixelfedHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isPixelfedHtml, headers: isPixelfedHeaders })) {
      return false
    }

    return pixelfed.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = pixelfed.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('posts', {
        values: { username: page.values.username },
        rawValues: page.rawValues,
      }),
    ]
  },
}
