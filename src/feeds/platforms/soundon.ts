import { soundon } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: podcast.

const feeds = withHintLabels(soundon.feeds)

export const soundonHandler: PlatformHandler = {
  match: (url) => {
    return soundon.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = soundon.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
