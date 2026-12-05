import { buzzsprout } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(buzzsprout.feeds)

export const buzzsproutHandler: PlatformHandler = {
  match: (url) => {
    return buzzsprout.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = buzzsprout.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
