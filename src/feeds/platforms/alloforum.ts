import { alloforum } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: category, latest-topics, subcategory.

const feeds = withHintLabels(alloforum.feeds)

export const alloforumHandler: PlatformHandler = {
  match: (url) => {
    return alloforum.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = alloforum.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'subcategory') {
      return [
        pageFeeds.getFeedEntry('subcategory', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('latest-topics'),
      ]
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('latest-topics'),
      ]
    }

    return [pageFeeds.getFeedEntry('latest-topics')]
  },

  getFeedHint: feeds.getFeedHint,
}
