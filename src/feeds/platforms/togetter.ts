import { togetter } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: curator, hot, news, recent.

export const hosts = togetter.hosts.exact

const feeds = withHintLabels(togetter.feeds)

export const togetterHandler: PlatformHandler = {
  match: (url) => {
    return togetter.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = togetter.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The news, recent and popular feeds need no value from the page, so every page builds them
    // after its own feeds.
    if (page.key === 'user') {
      return [
        feeds.getFeedEntry('curator', {
          values: { username: page.values.username },
          rawValues: page.rawValues,
        }),
        feeds.getFeedEntry('news'),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('hot'),
      ]
    }

    if (page.key === 'recent') {
      return [feeds.getFeedEntry('recent'), feeds.getFeedEntry('news'), feeds.getFeedEntry('hot')]
    }

    return [feeds.getFeedEntry('news'), feeds.getFeedEntry('recent'), feeds.getFeedEntry('hot')]
  },

  getFeedHint: feeds.getFeedHint,
}
