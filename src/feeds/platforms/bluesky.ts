import { bluesky } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(bluesky.feeds)

export const blueskyHandler: PlatformHandler = {
  match: (url) => {
    return bluesky.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bluesky.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
