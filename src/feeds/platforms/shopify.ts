import { includesAnyOf } from 'trousse'
import { shopify } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(shopify.feeds)

export const isShopifyHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('powered-by'), 'shopify')
}

export const shopifyHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isShopifyHeaders })) {
      return false
    }

    return shopify.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = shopify.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A localized page builds the feed of the unlocalized blog.
    const { rawValues } = page

    if (page.key === 'blog-tag') {
      const { handle, tag } = page.values

      return [
        pageFeeds.getFeedEntry('blog', { values: { handle }, rawValues }),
        pageFeeds.getFeedEntry('blog-tag', { values: { handle, tag }, rawValues }),
      ]
    }

    return [pageFeeds.getFeedEntry('blog', { values: { handle: page.values.handle }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
