import { twoday } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, topic.
// Handler needed for: commented, summary.

const feeds = withHintLabels(twoday.feeds)

export const twodayHandler: PlatformHandler = {
  match: (url) => {
    return twoday.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = twoday.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('posts'),
        pageFeeds.getFeedEntry('summary'),
        pageFeeds.getFeedEntry('comments'),
        pageFeeds.getFeedEntry('commented'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts'),
      pageFeeds.getFeedEntry('summary'),
      pageFeeds.getFeedEntry('comments'),
      pageFeeds.getFeedEntry('commented'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
