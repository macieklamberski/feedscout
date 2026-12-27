import { comicfury } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: reader.
// Handler needed for: comic.

const feeds = withHintLabels(comicfury.feeds)

export const comicfuryHandler: PlatformHandler = {
  match: (url) => {
    return comicfury.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = comicfury.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'comic') {
      return [pageFeeds.getFeedEntry('comic')]
    }

    if (page.key === 'profile') {
      // Every comic answers on thecomicseries.com, whichever of the domains it picked.
      return [pageFeeds.getFeedEntry('comic', { values: page.values, rawValues: page.rawValues })]
    }

    return [pageFeeds.getFeedEntry('reader', { values: page.values, rawValues: page.rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
