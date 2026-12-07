import { captivate } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: podcast.
// Handler needed for: latest.

const feeds = withHintLabels(captivate.feeds)

export const captivateHandler: PlatformHandler = {
  match: (url) => {
    return captivate.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = captivate.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [
      feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues }),
      feeds.getFeedEntry('latest', { values: page.values, rawValues: page.rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
