import { ximalaya } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: album.

const feeds = withHintLabels(ximalaya.feeds)

export const ximalayaHandler: PlatformHandler = {
  match: (url) => {
    return ximalaya.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = ximalaya.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('album', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
