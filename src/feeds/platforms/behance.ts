import { behance } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: projects.
// Handler needed for: portfolio.

const feeds = withHintLabels(behance.feeds)

export const behanceHandler: PlatformHandler = {
  match: (url) => {
    return behance.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = behance.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The featured projects feed needs no value from the page, so every page builds it after its
    // own feeds.
    if (page.key !== 'profile') {
      return [feeds.getFeedEntry('projects')]
    }

    // The appreciated page gets the portfolio feed: Behance ignores
    // `content=appreciated` and serves the user's own projects for it.
    return [
      feeds.getFeedEntry('portfolio', { values: page.values, rawValues: page.rawValues }),
      feeds.getFeedEntry('projects'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
