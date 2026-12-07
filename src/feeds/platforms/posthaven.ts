import { posthaven } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: tag.

const feeds = withHintLabels(posthaven.feeds)

export const posthavenHandler: PlatformHandler = {
  match: (url) => {
    return posthaven.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = posthaven.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('posts'),
      ]
    }

    return [pageFeeds.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
