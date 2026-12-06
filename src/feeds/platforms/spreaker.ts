import { spreaker } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(spreaker.feeds)

export const spreakerHandler: PlatformHandler = {
  match: (url) => {
    return spreaker.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = spreaker.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
