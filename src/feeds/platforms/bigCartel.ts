import { getOrigin, isAnyOf, isHostOrSubdomainOf, parseUrl } from 'trousse'
import { bigCartel } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, hasMarker, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: products.

const domains = bigCartel.hosts.tenant

const frameOptionsRegex = /https:\/\/my\.bigcartel\.com/i
const themeStylesheetRegex = /^\/theme_stylesheets\/\d+\/\d+\/theme\.css$/i

const feeds = withHintLabels(bigCartel.feeds)

// The theme stylesheet sits on the store's own host.
export const isBigCartelHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: ResolveUrlFn,
): boolean => {
  const readLink = createReadLink(url, resolveUrlFn)
  const stylesheet = findElement(content, (element) => {
    if (element.name !== 'link' || !isAnyOf(element.attribs.rel, 'stylesheet')) {
      return false
    }

    const stylesheetUrl = parseUrl(readLinkAttribute(element, 'href', readLink))

    if (!stylesheetUrl || stylesheetUrl.origin !== getOrigin(url)) {
      return false
    }

    return themeStylesheetRegex.test(stylesheetUrl.pathname)
  })

  return stylesheet !== undefined
}

export const isBigCartelHeaders = (headers: Headers): boolean => {
  return frameOptionsRegex.test(headers.get('x-frame-options') ?? '')
}

export const bigCartelHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return bigCartel.pages.readUrl(url)?.key === 'store'
    }

    return hasMarker(
      content,
      headers,
      { html: isBigCartelHtml, headers: isBigCartelHeaders },
      url,
      resolveUrlFn,
    )
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    // The linked `/products.xml` is a Google Merchant feed whose items have no title or link, so it
    // parses with no items.
    return [page.getFeedEntry('products')]
  },

  getFeedHint: feeds.getFeedHint,
}
