import { hatenablog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(hatenablog.feeds)

export const hatenablogHandler: PlatformHandler = {
  match: (url) => {
    return hatenablog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = hatenablog.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('category', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    if (page.key === 'author') {
      return [
        pageFeeds.getFeedEntry('author', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('author', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
