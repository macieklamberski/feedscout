import { blogHu } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, post-comments, posts.
// Handler needed for: tag, user.

const feeds = withHintLabels(blogHu.feeds)

export const blogHuHandler: PlatformHandler = {
  match: (url) => {
    return blogHu.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = blogHu.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'user') {
      return [feeds.getFeedEntry('user', { values: page.values })]
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    // A post page, /{year}/{month}/{day}/{slug}, links its comments feed. A tag page, /tags/{tag},
    // has a feed of the posts with that tag.
    if (page.values.slug) {
      return [
        pageFeeds.getFeedEntry('post-comments', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('post-comments', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { format: 'rss' }),
        pageFeeds.getFeedEntry('comments', { format: 'atom' }),
      ]
    }

    if (page.values.tag) {
      return [
        pageFeeds.getFeedEntry('tag', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('tag', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { format: 'rss' }),
        pageFeeds.getFeedEntry('comments', { format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      pageFeeds.getFeedEntry('comments', { format: 'rss' }),
      pageFeeds.getFeedEntry('comments', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
