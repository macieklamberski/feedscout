import { reformal } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(reformal.feeds)

export const reformalHandler: PlatformHandler = {
  match: (url) => {
    return reformal.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!reformal.pages.readUrl(url) || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('feedback')]
  },

  getFeedHint: feeds.getFeedHint,
}
