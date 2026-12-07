import { rssCom } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(rssCom.feeds)

export const rssComHandler: PlatformHandler = {
  match: (url) => {
    return rssCom.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = rssCom.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
