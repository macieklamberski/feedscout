import { parsiblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(parsiblog.feeds)

export const parsiblogHandler: PlatformHandler = {
  match: (url) => {
    return parsiblog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = parsiblog.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // Every page, on either domain, links its feeds on {blog}.ParsiBlog.com.
    const { values } = page

    return [
      pageFeeds.getFeedEntry('posts', { values, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
