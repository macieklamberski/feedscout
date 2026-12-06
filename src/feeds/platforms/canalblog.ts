import { canalblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(canalblog.feeds)

export const canalblogHandler: PlatformHandler = {
  match: (url) => {
    return canalblog.pages.readUrl(url)?.key === 'blog'
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (canalblog.pages.readUrl(url)?.key !== 'blog' || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
