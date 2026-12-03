import { blogHu } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, post-comments, posts.
// Handler needed for: tag, user.

export type BlogHuUrl =
  | { kind: 'blog'; blog: string; post?: BlogHuPost; tag?: string }
  | { kind: 'user'; userId: string }

export type BlogHuPost = { year: string; month: string; day: string; slug: string }

const feeds = withHintLabels(blogHu.feeds)

export const parseBlogHuUrl = (url: string): BlogHuUrl | undefined => {
  const page = blogHu.pages.readUrl(url)

  if (page?.key === 'user') {
    return { kind: 'user', userId: page.values.userId }
  }

  if (page?.key !== 'blog') {
    return
  }

  // A post page, /{year}/{month}/{day}/{slug}, links its comments feed. A tag page, /tags/{tag},
  // has a feed of the posts with that tag.
  const { blog, year, month, day, slug, tag } = page.values

  if (year && month && day && slug) {
    return { kind: 'blog', blog, post: { year, month, day, slug } }
  }

  if (tag) {
    return { kind: 'blog', blog, tag }
  }

  return { kind: 'blog', blog }
}

export const blogHuHandler: PlatformHandler = {
  match: (url) => {
    return parseBlogHuUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBlogHuUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'user') {
      return [feeds.getFeedEntry('user', { values: { userId: parsed.userId } })]
    }

    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    const rawValues = blogHu.pages.readUrl(url)?.rawValues

    if (parsed.post) {
      return [
        page.getFeedEntry('post-comments', { values: parsed.post, rawValues, format: 'rss' }),
        page.getFeedEntry('post-comments', { values: parsed.post, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('comments', { format: 'rss' }),
        page.getFeedEntry('comments', { format: 'atom' }),
      ]
    }

    if (parsed.tag) {
      return [
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues, format: 'rss' }),
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('comments', { format: 'rss' }),
        page.getFeedEntry('comments', { format: 'atom' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('comments', { format: 'rss' }),
      page.getFeedEntry('comments', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
