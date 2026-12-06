import { resolveUrl } from 'trousse'
import { ocnk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(ocnk.feeds)

// Every shop template loads the cart script from its `/res/{template}/js/` folder, on a custom
// domain too: `ocnk.js` in the PC templates, `pack/ocnk-min.js` in the responsive ones.
export const isOcnkHtml = (content: string, url?: string): boolean => {
  const script = findElement(content, (element) => {
    const src = resolveUrl(element.attribs.src ?? '', url) ?? ''

    return (
      element.name === 'script' && ocnk.pages.readUrl(src, { isAnyHost: true })?.key === 'asset'
    )
  })

  return script !== undefined
}

// A custom domain is recognised by the cart script, and the platform host only on a shop
// subdomain.
const isShopPage = (url: string): boolean => {
  return ocnk.pages.readUrl(url)?.key === 'shop'
}

export const ocnkHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!ocnk.isOwnHost(url)) {
      return hasMarker(content, headers, { html: isOcnkHtml }, url)
    }

    return isShopPage(url)
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if ((ocnk.isOwnHost(url) && !isShopPage(url)) || !page) {
      return []
    }

    return [page.getFeedEntry('products', { format: 'rdf' })]
  },

  getFeedHint: feeds.getFeedHint,
}
