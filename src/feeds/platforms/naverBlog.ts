import { naverBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog.

export const hosts = naverBlog.hosts.exact

const feeds = withHintLabels(naverBlog.feeds)

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return naverBlog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = naverBlog.pages.readUrl(url)

    if (!page) {
      return []
    }

    const values = { blogId: page.values.blogId }
    const { rawValues } = page

    return [
      feeds.getFeedEntry('blog', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('blog', { values, rawValues, format: 'rdf' }),
      feeds.getFeedEntry('blog', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
