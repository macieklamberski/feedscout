import { blogalia } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

const feeds = withHintLabels(blogalia.feeds)

export const blogaliaHandler: PlatformHandler = {
  // `www.blogalia.com` is Blogalia's own news blog and serves `rdf.xml`, which its page never
  // links.
  match: (url) => {
    return blogalia.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!blogalia.pages.readUrl(url) || !page) {
      return []
    }

    return [
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('posts', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
