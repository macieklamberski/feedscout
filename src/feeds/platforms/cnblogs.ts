import { cnblogs } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(cnblogs.feeds)

export const cnblogsHandler: PlatformHandler = {
  match: (url) => {
    return cnblogs.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = cnblogs.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
