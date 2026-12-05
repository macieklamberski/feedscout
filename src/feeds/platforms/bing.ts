import { bing } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: search.
// Handler needed for: news.

const feeds = withHintLabels(bing.feeds)

export const bingHandler: PlatformHandler = {
  match: (url) => {
    // Bing answers any query, an empty one too, with a feed. Without a query it holds no results.
    return Boolean(bing.pages.readUrl(url)?.values.query)
  },

  resolve: (url) => {
    const page = bing.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page?.values.query || !pageFeeds) {
      return []
    }

    if (page.key === 'news') {
      return [pageFeeds.getFeedEntry('news', { values: page.values, rawValues: page.rawValues })]
    }

    return [pageFeeds.getFeedEntry('search', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
