import { bitchute } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: channel.

const feeds = withHintLabels(bitchute.feeds)

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return bitchute.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bitchute.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('channel', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
