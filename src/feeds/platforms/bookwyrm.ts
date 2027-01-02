import { bookwyrm } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: activity, shelf.
// Handler needed for: comments, quotes, reviews.

// The trailing boundary keeps sibling repositories such as `bookwyrm-docs` out.
const sourceLinkRegex = /github\.com\/bookwyrm-social\/bookwyrm(?![\w-])/i

const feeds = withHintLabels(bookwyrm.feeds)

export const isBookwyrmHtml = (content: string): boolean => {
  return sourceLinkRegex.test(content) || hasMetaContent(content, 'generator', 'BookWyrm')
}

export const bookwyrmHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isBookwyrmHtml })) {
      return false
    }

    return bookwyrm.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = bookwyrm.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // A shelf page gets its shelf feed first.
    if (page.key === 'shelf') {
      return [
        pageFeeds.getFeedEntry('shelf', { values, rawValues }),
        pageFeeds.getFeedEntry('activity', { values, rawValues }),
        pageFeeds.getFeedEntry('reviews', { values, rawValues }),
        pageFeeds.getFeedEntry('quotes', { values, rawValues }),
        pageFeeds.getFeedEntry('comments', { values, rawValues }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('activity', { values, rawValues }),
      pageFeeds.getFeedEntry('reviews', { values, rawValues }),
      pageFeeds.getFeedEntry('quotes', { values, rawValues }),
      pageFeeds.getFeedEntry('comments', { values, rawValues }),
    ]
  },
}
