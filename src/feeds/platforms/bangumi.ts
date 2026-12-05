import { bangumi } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog, collections.
// Handler needed for: timeline.

const feeds = withHintLabels(bangumi.feeds)

export const bangumiHandler: PlatformHandler = {
  match: (url) => {
    return bangumi.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bangumi.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'user') {
      return [
        pageFeeds.getFeedEntry('collections', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('timeline', { values: page.values, rawValues: page.rawValues }),
      ]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
