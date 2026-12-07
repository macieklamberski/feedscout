import { fireside } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(fireside.feeds)

export const firesideHandler: PlatformHandler = {
  match: (url) => {
    return fireside.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = fireside.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // A tag page, /tags/{tag}, has a feed of the episodes with that tag.
    if (values.tag) {
      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues }),
        pageFeeds.getFeedEntry('podcast', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('podcast', { values, rawValues, format: 'json' }),
        pageFeeds.getFeedEntry('blog'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('podcast', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('podcast', { values, rawValues, format: 'json' }),
      pageFeeds.getFeedEntry('blog'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
