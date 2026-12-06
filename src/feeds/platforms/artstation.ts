import { artstation } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: artwork, portfolio.

const feeds = withHintLabels(artstation.feeds)

export const artstationHandler: PlatformHandler = {
  match: (url) => {
    const page = artstation.pages.readUrl(url)

    // A single artwork at /artwork/{id} names its artist only in the page.
    return page !== undefined && page.key !== 'project'
  },

  resolve: (url) => {
    const page = artstation.pages.readUrl(url)

    if (!page || page.key === 'project') {
      return []
    }

    // The artwork feed needs no value from the page, so every page builds it after its own feeds.
    if (page.key === 'artwork') {
      return [
        feeds.getFeedEntry('artwork'),
        feeds.getFeedEntry('artwork', { values: { sorting: 'latest' } }),
      ]
    }

    return [
      feeds.getFeedEntry('portfolio', { values: page.values, rawValues: page.rawValues }),
      feeds.getFeedEntry('artwork'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
