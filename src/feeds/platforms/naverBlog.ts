import { naverBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog.

export type NaverBlogUrl = { kind: 'blog'; blogId: string } | { kind: 'post'; blogId: string }

export const hosts = naverBlog.hosts.exact

const feeds = withHintLabels(naverBlog.feeds)

export const parseNaverBlogUrl = (url: string): NaverBlogUrl | undefined => {
  const page = naverBlog.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: page.key, blogId: page.values.blogId }
}

export const naverBlogHandler: PlatformHandler = {
  match: (url) => {
    return parseNaverBlogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseNaverBlogUrl(url)

    if (!parsed) {
      return []
    }

    const values = { blogId: parsed.blogId }
    const rawValues = naverBlog.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('blog', { values, rawValues, format: 'rss' }),
      feeds.getFeedEntry('blog', { values, rawValues, format: 'rdf' }),
      feeds.getFeedEntry('blog', { values, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
