import { promodj } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(promodj.feeds)

export const promodjHandler: PlatformHandler = {
  match: (url) => {
    return promodj.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = promodj.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('podcast', { values, rawValues }),
      feeds.getFeedEntry('content', { values, rawValues }),
      feeds.getFeedEntry('blog', { values, rawValues }),
      feeds.getFeedEntry('favorites', { values, rawValues }),
      feeds.getFeedEntry('events', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
