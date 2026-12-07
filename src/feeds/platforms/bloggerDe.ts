import { bloggerDe } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: posts-comments, topic.

const feeds = withHintLabels(bloggerDe.feeds)

export const bloggerDeHandler: PlatformHandler = {
  match: (url) => {
    // A nested subdomain like a.b.blogger.de fails TLS, since the certificate covers one label.
    return bloggerDe.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bloggerDe.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page?.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('posts'),
        pageFeeds.getFeedEntry('posts-comments'),
      ]
    }

    return [pageFeeds.getFeedEntry('posts'), pageFeeds.getFeedEntry('posts-comments')]
  },

  getFeedHint: feeds.getFeedHint,
}
