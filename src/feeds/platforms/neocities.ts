import { neocities } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const feeds = withHintLabels(neocities.feeds)

export const neocitiesHandler: PlatformHandler = {
  match: (url) => {
    return neocities.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = neocities.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('updates', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
