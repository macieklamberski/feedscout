import { pika } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, tag.
// Handler adds formats for: posts (rss), tag (rss).

const feeds = withHintLabels(pika.feeds)

export const pikaHandler: PlatformHandler = {
  match: (url) => {
    return pika.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = pika.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'tag') {
      const { values, rawValues } = page

      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('tag', { values, rawValues, format: 'rss' }),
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
