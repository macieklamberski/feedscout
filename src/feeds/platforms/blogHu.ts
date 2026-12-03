import { decodePercent, isHostOf, parseUrl } from 'trousse'
import { blogHu } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, post-comments, posts.
// Handler needed for: tag, user.

export type BlogHuUrl =
  | { kind: 'blog'; blog: string; post?: BlogHuPost; tag?: string }
  | { kind: 'user'; userId: string }

export type BlogHuPost = { year: string; month: string; day: string; slug: string }

const domains = blogHu.hosts.tenant
const hosts = blogHu.hosts.exact

const userRegex = /^\/user\/(\d+)(?:\/|$)/i
const postRegex = /^\/(?<year>\d{4})\/(?<month>\d{2})\/(?<day>\d{2})\/(?<slug>[^/]+)\/?$/
const tagRegex = /^\/tags\/([^/]+)\/?$/i

const feeds = withHintLabels(blogHu.feeds)

export const parseBlogHuUrl = (url: string): BlogHuUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (isHostOf(parsedUrl, hosts)) {
    const userId = parsedUrl.pathname.match(userRegex)?.[1]

    if (userId) {
      return { kind: 'user', userId }
    }

    return
  }

  const blog = getTenantSubdomain(parsedUrl, domains)

  if (!blog) {
    return
  }

  // A post page, /{year}/{month}/{day}/{slug}, links its comments feed. A tag page, /tags/{tag},
  // has a feed of the posts with that tag.
  const post = parsedUrl.pathname.match(postRegex)?.groups
  const tag = parsedUrl.pathname.match(tagRegex)?.[1]

  if (post?.year && post.month && post.day && post.slug) {
    return {
      kind: 'blog',
      blog,
      post: { year: post.year, month: post.month, day: post.day, slug: decodePercent(post.slug) },
    }
  }

  if (tag) {
    return { kind: 'blog', blog, tag: decodePercent(tag) }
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

    if (parsed.post) {
      return [
        page.getFeedEntry('post-comments', { values: parsed.post, format: 'rss' }),
        page.getFeedEntry('post-comments', { values: parsed.post, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('comments', { format: 'rss' }),
        page.getFeedEntry('comments', { format: 'atom' }),
      ]
    }

    if (parsed.tag) {
      return [
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, format: 'rss' }),
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, format: 'atom' }),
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
