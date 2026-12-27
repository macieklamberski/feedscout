import { bloggo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type BloggoPage = { kind: 'blog' } | { kind: 'post'; slug: string }

const postBodyRegex = /<body[^<>]*\bpost-id-\d+/

const feeds = withHintLabels(bloggo.feeds)

export const getBloggoPage = (url: string, content: string | undefined): BloggoPage | undefined => {
  const page = bloggo.pages.readUrl(url)

  if (!page) {
    return
  }

  // A made-up post answers its comments feed with a 200 placeholder channel, and only a real
  // post page carries a post-id body class.
  if (page.key !== 'post' || (content && !postBodyRegex.test(content))) {
    return { kind: 'blog' }
  }

  return { kind: 'post', slug: page.values.slug }
}

export const bloggoHandler: PlatformHandler = {
  match: (url) => {
    return bloggo.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getBloggoPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.kind === 'post') {
      const rawValues = bloggo.pages.readUrl(url)?.rawValues

      return [
        pageFeeds.getFeedEntry('post-comments', { values: { slug: page.slug }, rawValues }),
        pageFeeds.getFeedEntry('posts'),
      ]
    }

    return [pageFeeds.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
