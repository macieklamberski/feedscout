import { observable } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: collection, notebooks, recent, trending.

export const hosts = observable.hosts.exact

const feeds = withHintLabels(observable.feeds)

export const observableHandler: PlatformHandler = {
  match: (url) => {
    return observable.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = observable.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The recent and trending feeds need no value from the page, so every page builds them after
    // its own feeds.
    if (page.key === 'recent') {
      return [feeds.getFeedEntry('recent'), feeds.getFeedEntry('trending')]
    }

    if (page.key === 'trending') {
      return [feeds.getFeedEntry('trending'), feeds.getFeedEntry('recent')]
    }

    const { rawValues } = page

    if (page.key === 'collection') {
      return [
        feeds.getFeedEntry('collection', { values: page.values, rawValues }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [
      feeds.getFeedEntry('notebooks', { values: page.values, rawValues }),
      feeds.getFeedEntry('recent'),
      feeds.getFeedEntry('trending'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
