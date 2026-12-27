import { livedoorBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(livedoorBlog.feeds)

export const livedoorBlogHandler: PlatformHandler = {
  // A nested subdomain answers with a self-signed certificate and is no blog.
  match: (url) => {
    return livedoorBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = livedoorBlog.pages.readUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', { values, rawValues, format: 'rdf' }),
        pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
        pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
