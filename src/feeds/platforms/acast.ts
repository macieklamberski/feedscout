import { acast } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: podcast.

const feeds = withHintLabels(acast.feeds)

export const acastHandler: PlatformHandler = {
  match: (url) => {
    return acast.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = acast.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
