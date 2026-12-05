import { startsWithAnyOf } from 'trousse'
import { shopserve } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(shopserve.feeds)

const isGeneratedPath = (value: string | undefined): boolean => {
  return startsWithAnyOf(value, '/hpgen/HPB/')
}

// Every desktop page Shopserve generates links its news entries, categories and theme images
// under /hpgen/HPB/ by root-relative paths, on a shop's own domain too. The /smp/ pages do not.
export const isShopserveHtml = (content: string): boolean => {
  const element = findElement(content, (element) => {
    return isGeneratedPath(element.attribs.href) || isGeneratedPath(element.attribs.src)
  })

  return element !== undefined
}

export const shopserveHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isShopserveHtml }, url)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('news')]
  },
}
