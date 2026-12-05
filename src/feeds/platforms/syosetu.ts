import { syosetu } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: activity.
// Handler needed for: all-novels, author.

const feeds = withHintLabels(syosetu.feeds)

export const syosetuHandler: PlatformHandler = {
  match: (url) => {
    return syosetu.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = syosetu.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('author', { values, rawValues }),
      feeds.getFeedEntry('activity', { values, rawValues }),
      feeds.getFeedEntry('all-novels'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
