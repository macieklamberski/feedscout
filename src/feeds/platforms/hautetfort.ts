import { hautetfort } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(hautetfort.feeds)

export const hautetfortHandler: PlatformHandler = {
  match: (url) => {
    return hautetfort.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = hautetfort.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', {
          values: page.values,
          rawValues: page.rawValues,
        }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
