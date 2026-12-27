import { duckWebcomics } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(duckWebcomics.feeds)

export const duckWebcomicsHandler: PlatformHandler = {
  match: (url) => {
    return duckWebcomics.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = duckWebcomics.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('comic', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
