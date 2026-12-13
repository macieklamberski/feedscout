import { webnode } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, hasMarker, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles.
// Handler needed for: section.

const feeds = withHintLabels(webnode.feeds)

// The classic editor loads its client script from this host on every page. Webnode 2 pages load
// none of it and serve no feeds.
export const isWebnodeHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: ResolveUrlFn,
): boolean => {
  const readLink = createReadLink(url, resolveUrlFn)
  const script = findElement(content, (element) => {
    const src = readLinkAttribute(element, 'src', readLink)

    return element.name === 'script' && webnode.pages.readUrl(src ?? '')?.key === 'client'
  })

  return script !== undefined
}

export const webnodeHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    return hasMarker(content, headers, { html: isWebnodeHtml }, url, resolveUrlFn)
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
