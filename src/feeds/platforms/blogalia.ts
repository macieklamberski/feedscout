import { blogalia } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

export type BlogaliaUrl = { kind: 'blog' }

const feeds = withHintLabels(blogalia.feeds)

// `www.blogalia.com` is Blogalia's own news blog and serves `rdf.xml`, which its page never links.
export const parseBlogaliaUrl = (url: string): BlogaliaUrl | undefined => {
  if (blogalia.pages.readUrl(url)?.key !== 'blog') {
    return
  }

  return { kind: 'blog' }
}

export const blogaliaHandler: PlatformHandler = {
  match: (url) => {
    return parseBlogaliaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBlogaliaUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    return [
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('posts', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
