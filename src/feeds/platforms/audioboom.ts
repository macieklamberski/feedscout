import { audioboom } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(audioboom.feeds)

export const audioboomHandler: PlatformHandler = {
  match: (url) => {
    return audioboom.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = audioboom.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'playlist') {
      return [feeds.getFeedEntry('playlist', { values: page.values, rawValues: page.rawValues })]
    }

    return [feeds.getFeedEntry('podcast', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
