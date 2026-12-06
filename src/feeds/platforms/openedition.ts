import { openedition } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: documents, issues.
// Handler needed for: reviews.

const feeds = withHintLabels(openedition.feeds)

export const openeditionHandler: PlatformHandler = {
  match: (url) => {
    return openedition.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = openedition.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('documents', { values, rawValues }),
      feeds.getFeedEntry('issues', { values, rawValues }),
      feeds.getFeedEntry('reviews', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
