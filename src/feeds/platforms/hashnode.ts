import { hashnode } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(hashnode.feeds)

export const hashnodeHandler: PlatformHandler = {
  match: (url) => {
    return hashnode.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!hashnode.pages.readUrl(url) || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
