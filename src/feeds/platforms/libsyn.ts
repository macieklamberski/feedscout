import { libsyn } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(libsyn.feeds)

export const libsynHandler: PlatformHandler = {
  match: (url) => {
    return libsyn.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = libsyn.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'feed' || page.key === 'site') {
      return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('podcast')]
  },

  getFeedHint: feeds.getFeedHint,
}
