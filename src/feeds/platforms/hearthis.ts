import { hearthis } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(hearthis.feeds)

export const hearthisHandler: PlatformHandler = {
  match: (url) => {
    const page = hearthis.pages.readUrl(url)

    return page !== undefined && 'username' in page.values
  },

  resolve: (url) => {
    const page = hearthis.pages.readUrl(url)

    if (!page || !('username' in page.values)) {
      return []
    }

    const { values, rawValues } = page

    return [
      feeds.getFeedEntry('tracks', { values, rawValues }),
      feeds.getFeedEntry('track-list', { values, rawValues }),
      feeds.getFeedEntry('new-tracks'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
