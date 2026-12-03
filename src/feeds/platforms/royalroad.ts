import { royalroad } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(royalroad.feeds)

export const royalroadHandler: PlatformHandler = {
  match: (url) => {
    return royalroad.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = royalroad.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('fiction', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
