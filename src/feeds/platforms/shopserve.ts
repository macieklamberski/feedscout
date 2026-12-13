import { getOrigin, parseUrl } from 'trousse'
import { shopserve } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  findElement,
  getReadLink,
  hasMarker,
  hasRowText,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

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
  url: string,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): boolean => {
  if (!hasRowText(content, shopserve.pages, 'asset')) {
    return false
  }

  const element = findElement(content, (element) => {
    return (
      isGeneratedPath(readLinkAttribute(element, 'href', readLink), url) ||
      isGeneratedPath(readLinkAttribute(element, 'src', readLink), url)
    )
  })

  return element !== undefined
}

export const shopserveHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    const readLink = getReadLink(url, context)
    const markers = { html: (page: string) => isShopserveHtml(page, url, readLink) }

    return hasMarker(content, headers, markers)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('news')]
  },
}
