import { deviantart } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: deviations, favorites, gallery.

const feeds = withHintLabels(deviantart.feeds)

export const deviantartHandler: PlatformHandler = {
  match: (url) => {
    return deviantart.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = deviantart.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'favourites') {
      return [feeds.getFeedEntry('favorites', { values, rawValues })]
    }

    if (page.key === 'folder') {
      return [feeds.getFeedEntry('gallery', { values, rawValues })]
    }

    if (page.key === 'journal') {
      return [feeds.getFeedEntry('journal', { values, rawValues })]
    }

    if (page.key === 'profile') {
      return [feeds.getFeedEntry('deviations', { values, rawValues })]
    }

    return []
  },

  getFeedHint: feeds.getFeedHint,
}
