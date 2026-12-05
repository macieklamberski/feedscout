import { listed } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(listed.feeds)

export const listedHandler: PlatformHandler = {
  match: (url) => {
    return listed.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = listed.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
