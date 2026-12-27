import { kktix } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: events.

const feeds = withHintLabels(kktix.feeds)

export const kktixHandler: PlatformHandler = {
  match: (url) => {
    return kktix.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds || !kktix.pages.readUrl(url)) {
      return []
    }

    return [pageFeeds.getFeedEntry('events')]
  },

  getFeedHint: feeds.getFeedHint,
}
