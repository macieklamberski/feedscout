import { includesAnyOf } from 'trousse'
import { squarespace } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(squarespace.feeds)

export const isSquarespaceHeaders = (headers: Headers): boolean => {
  return includesAnyOf(headers.get('server'), 'squarespace')
}

export const squarespaceHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { headers: isSquarespaceHeaders })) {
      return false
    }

    return squarespace.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = squarespace.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // A category or tag page filters its collection, by path or by query.
    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('collection', { values, rawValues, format: 'rss' }),
      ]
    }

    if (page.key === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues }),
        pageFeeds.getFeedEntry('collection', { values, rawValues, format: 'rss' }),
      ]
    }

    return [pageFeeds.getFeedEntry('collection', { values, rawValues, format: 'rss' })]
  },

  getFeedHint: feeds.getFeedHint,
}
