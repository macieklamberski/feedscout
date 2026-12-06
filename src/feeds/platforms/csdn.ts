import { csdn } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: blog.

const feeds = withHintLabels(csdn.feeds)

export const csdnHandler: PlatformHandler = {
  match: (url) => {
    return csdn.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = csdn.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
