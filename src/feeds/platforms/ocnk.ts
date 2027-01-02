import { ocnk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findScriptUrl } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: news, posts, products.
// Handler needed for: diary.

const feeds = withHintLabels(ocnk.feeds)

// Every shop template loads the cart script from its `/res/{template}/js/` folder, on a custom
// domain too: `ocnk.js` in the PC templates, `pack/ocnk-min.js` in the responsive ones.
export const isOcnkHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, ocnk.pages, 'asset')) {
    return false
  }

  const scriptUrl = findScriptUrl(content, readLink, (url) => {
    return ocnk.pages.readUrl(url, { isAnyHost: true })?.key === 'asset'
  })

  return scriptUrl !== undefined
}

// A custom domain is recognised by the cart script, and a platform host only on the subdomain of a
// shop or a homepage.
const isTenantPage = (url: string): boolean => {
  const page = ocnk.pages.readUrl(url)

  return page?.key === 'shop' || page?.key === 'homepage'
}

export const ocnkHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!ocnk.isOwnHost(url)) {
      return hasMarker(content, headers, { html: isOcnkHtml }, getReadLink(url, context))
    }

    return isTenantPage(url)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if ((ocnk.isOwnHost(url) && !isTenantPage(url)) || !pageFeeds) {
      return []
    }

    if (ocnk.pages.readUrl(url)?.key === 'homepage') {
      return [
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('news', { format: 'rss' }),
        pageFeeds.getFeedEntry('diary', { format: 'rss' }),
      ]
    }

    return [pageFeeds.getFeedEntry('products', { format: 'rdf' })]
  },

  getFeedHint: feeds.getFeedHint,
}
