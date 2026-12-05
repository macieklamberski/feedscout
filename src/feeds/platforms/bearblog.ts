import { bearblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: discover.

const feeds = withHintLabels(bearblog.feeds)

export const bearblogHandler: PlatformHandler = {
  match: (url) => {
    return bearblog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bearblog.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'discover') {
      return [
        pageFeeds.getFeedEntry('discover', { format: 'atom' }),
        pageFeeds.getFeedEntry('discover', { format: 'rss' }),
      ]
    }

    if (page.values.tag) {
      const params = { values: page.values, rawValues: page.rawValues }

      return [
        pageFeeds.getFeedEntry('tag', { ...params, format: 'atom' }),
        pageFeeds.getFeedEntry('tag', { ...params, format: 'rss' }),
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
