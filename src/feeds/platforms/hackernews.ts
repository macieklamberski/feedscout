import { hackernews } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: front.
// Handler needed for: front-full, show.

const feeds = withHintLabels(hackernews.feeds)

export const hackernewsHandler: PlatformHandler = {
  match: (url) => {
    return hackernews.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = hackernews.pages.readUrl(url)

    if (!page) {
      return []
    }

    // Every feed needs no value from the page, so every page builds them, its own first.
    if (page.key === 'show') {
      return [
        feeds.getFeedEntry('show'),
        feeds.getFeedEntry('front'),
        feeds.getFeedEntry('front-full'),
      ]
    }

    return [
      feeds.getFeedEntry('front'),
      feeds.getFeedEntry('show'),
      feeds.getFeedEntry('front-full'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
