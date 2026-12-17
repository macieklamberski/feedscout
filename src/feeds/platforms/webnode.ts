import { webnode } from 'urlatlas'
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

// Discoverability: Partially discoverable without handler.
// Generic finds: articles.
// Handler needed for: section.

const feeds = withHintLabels(webnode.feeds)

// The classic editor loads its client script from this host on every page. Webnode 2 pages load
// none of it and serve no feeds.
export const isWebnodeHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, webnode.pages, 'client')) {
    return false
  }

  const script = findElement(content, (element) => {
    const src = readLinkAttribute(element, 'src', readLink)

    return element.name === 'script' && webnode.pages.readUrl(src ?? '')?.key === 'client'
  })

  return script !== undefined
}

export const webnodeHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    return hasMarker(content, headers, { html: isWebnodeHtml }, getReadLink(url, context))
  },

  resolve: (url) => {
    const page = webnode.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // A section feed is named after its articles block, which takes the page's slug, at any
    // depth. A repeated name gets a number suffix the URL does not show, and that page gets the
    // unnumbered feed.
    if (page?.key === 'section') {
      return [
        pageFeeds.getFeedEntry('section', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('articles'),
      ]
    }

    return [pageFeeds.getFeedEntry('articles')]
  },

  getFeedHint: feeds.getFeedHint,
}
