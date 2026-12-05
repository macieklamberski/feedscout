import { ghost } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(ghost.feeds)

export const ghostHandler: PlatformHandler = {
  match: (url) => {
    return ghost.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = ghost.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('blog'),
      ]
    }

    if (page.key === 'author') {
      return [
        pageFeeds.getFeedEntry('author', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('blog'),
      ]
    }

    return [pageFeeds.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
