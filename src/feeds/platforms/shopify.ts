import { includesAnyOf } from 'trousse'
import { shopify } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type ShopifyUrl = { kind: 'blog'; handle: string; tag?: string }

const feeds = withHintLabels(shopify.feeds)

export const isShopifyHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('powered-by'), 'shopify')
}

export const parseShopifyUrl = (url: string): ShopifyUrl | undefined => {
  const page = shopify.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'blog-tag') {
    return { kind: 'blog', handle: page.values.handle, tag: page.values.tag }
  }

  if (page?.key === 'blog') {
    return { kind: 'blog', handle: page.values.handle }
  }
}

export const shopifyHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { headers: isShopifyHeaders }, url)) {
      return false
    }

    return parseShopifyUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseShopifyUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = shopify.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (parsed.tag) {
      return [
        page.getFeedEntry('blog', { values: { handle: parsed.handle }, rawValues }),
        page.getFeedEntry('blog-tag', {
          values: { handle: parsed.handle, tag: parsed.tag },
          rawValues,
        }),
      ]
    }

    return [page.getFeedEntry('blog', { values: { handle: parsed.handle }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
