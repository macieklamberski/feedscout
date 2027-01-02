import { anyWordMatchesAnyOf, getOrigin, isHostOrSubdomainOf, parseResolvedUrl } from 'trousse'
import { bigCartel } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: products.

const domains = bigCartel.hosts.tenant

const frameOptionsRegex = /https:\/\/my\.bigcartel\.com/i
const themeStylesheetRegex = /^\/theme_stylesheets\/\d+\/\d+\/theme\.css$/i

const feeds = withHintLabels(bigCartel.feeds)

// The theme stylesheet sits on the store's own host.
export const isBigCartelHtml = (content: string, readLink: ReadLinkFn): boolean => {
  // The page's own origin, read through the same url hooks as the stylesheet.
  const pageOrigin = getOrigin(readLink('/'))
  const stylesheet = findElement(content, (element) => {
    if (
      element.name !== 'link' ||
      !anyWordMatchesAnyOf(element.attribs.rel ?? '', ['stylesheet'])
    ) {
      return false
    }

    const stylesheetUrl = parseResolvedUrl(readLinkAttribute(element, 'href', readLink))

    if (!stylesheetUrl || stylesheetUrl.origin !== pageOrigin) {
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
  match: (url, { content, headers, ...context } = {}) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return bigCartel.pages.readUrl(url)?.key === 'store'
    }

    return hasMarker(
      content,
      headers,
      { html: isBigCartelHtml, headers: isBigCartelHeaders },
      getReadLink(url, context),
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
