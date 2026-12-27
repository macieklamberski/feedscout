import { viabloga } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: category, comments, wiki.

const feeds = withHintLabels(viabloga.feeds)

export const viablogaHandler: PlatformHandler = {
  match: (url) => {
    return viabloga.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = viabloga.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { format: 'rdf' }),
        pageFeeds.getFeedEntry('comments', { format: 'rss' }),
        pageFeeds.getFeedEntry('wiki', { format: 'rdf' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { format: 'rdf' }),
      pageFeeds.getFeedEntry('comments', { format: 'rss' }),
      pageFeeds.getFeedEntry('wiki', { format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
