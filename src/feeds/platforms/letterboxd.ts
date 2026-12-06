import { letterboxd } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(letterboxd.feeds)

export const letterboxdHandler: PlatformHandler = {
  match: (url) => {
    return letterboxd.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = letterboxd.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The journal feed needs no value from the page, so every page builds it after its own feeds.
    if (page.key === 'journal') {
      return [feeds.getFeedEntry('journal')]
    }

    return [
      feeds.getFeedEntry('diary', { values: page.values, rawValues: page.rawValues }),
      feeds.getFeedEntry('journal'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
