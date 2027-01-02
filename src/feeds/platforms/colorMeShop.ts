import { colorMeShop } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(colorMeShop.feeds)

// Every shop page sets the session cookie, on shop-pro.jp and on a shop's own domain alike, and
// the service hosts of shop-pro.jp set none.
export const isColorMeShopHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('colorme_PHPSESSID')
}

export const colorMeShopHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    // A nested subdomain like blog.{shop}.shop-pro.jp is a JUGEM blog, not a shop.
    if (colorMeShop.pages.readUrl(url)) {
      return true
    }

    return hasMarker(content, headers, { headers: isColorMeShopHeaders })
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    return [
      page.getFeedEntry('products', { format: 'rdf' }),
      page.getFeedEntry('products', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
