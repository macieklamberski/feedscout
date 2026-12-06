import { jellypod } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(jellypod.feeds)

export const jellypodHandler: PlatformHandler = {
  match: (url) => {
    return jellypod.pages.readUrl(url)?.key === 'show'
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds || jellypod.pages.readUrl(url)?.key !== 'show') {
      return []
    }

    return [pageFeeds.getFeedEntry('podcast')]
  },

  getFeedHint: feeds.getFeedHint,
}
