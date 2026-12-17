import { ocnk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  defaultReadLink,
  findElement,
  getReadLink,
  hasMarker,
  hasRowText,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(ocnk.feeds)

// Every shop template loads the cart script from its `/res/{template}/js/` folder, on a custom
// domain too: `ocnk.js` in the PC templates, `pack/ocnk-min.js` in the responsive ones.
export const isOcnkHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, ocnk.pages, 'asset')) {
    return false
  }

  const script = findElement(content, (element) => {
    const src = readLinkAttribute(element, 'src', readLink) ?? ''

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
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!ocnk.isOwnHost(url)) {
      return hasMarker(content, headers, { html: isOcnkHtml }, getReadLink(url, context))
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
