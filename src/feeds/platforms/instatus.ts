import { instatus } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: history.
// Handler adds formats for: history (rss).

const pageMarkers = ['custom-html-above-header', 'custom-html-below-footer']

const feeds = withHintLabels(instatus.feeds)

export const isInstatusHtml = (content: string): boolean => {
  return pageMarkers.every((marker) => content.includes(marker))
}

export const isInstatusHeaders = (headers: Headers): boolean => {
  return headers.get('x-matched-path')?.startsWith('/[lang]/[url]/[type]/[userId]') ?? false
}

export const instatusHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    const page = instatus.pages.readUrl(url)

    if (page) {
      return page.key === 'status'
    }

    return hasMarker(content, headers, { html: isInstatusHtml, headers: isInstatusHeaders })
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('history', { format: 'rss' }),
      pageFeeds.getFeedEntry('history', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
