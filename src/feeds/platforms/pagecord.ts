import { pagecord } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(pagecord.feeds)

export const pagecordHandler: PlatformHandler = {
  match: (url) => {
    return pagecord.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = pagecord.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A page filtered by `?tag=` links the feed under the same filter.
    if (page.key === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('blog'),
      ]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
