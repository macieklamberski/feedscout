import { getOrigin, parseUrl } from 'trousse'
import { shopserve } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, hasMarker, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(shopserve.feeds)

const isGeneratedPath = (value: string | undefined, url: string | undefined): boolean => {
  const assetUrl = parseUrl(value)

  return (
    getOrigin(assetUrl) === getOrigin(url) &&
    shopserve.pages.readUrl(assetUrl?.href ?? '', { isAnyHost: true })?.key === 'asset'
  )
}

// Every desktop page Shopserve generates links its news entries, categories and theme images
// under /hpgen/HPB/ by root-relative paths, on a shop's own domain too. The /smp/ pages do not.
export const isShopserveHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: ResolveUrlFn,
): boolean => {
  const readLink = createReadLink(url, resolveUrlFn)
  const element = findElement(content, (element) => {
    return (
      isGeneratedPath(readLinkAttribute(element, 'href', readLink), url) ||
      isGeneratedPath(readLinkAttribute(element, 'src', readLink), url)
    )
  })

  return element !== undefined
}

export const shopserveHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    return hasMarker(content, headers, { html: isShopserveHtml }, url, resolveUrlFn)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('news')]
  },
}
