import { sapoBlogs } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: comments, post-comments, tag.

export type SapoBlogsUrl =
  | { kind: 'blog'; blog: string }
  | { kind: 'post'; blog: string; postId: string }
  | { kind: 'tag'; blog: string; tag: string }
export type SapoBlogsPage = SapoBlogsUrl

const feeds = withHintLabels(sapoBlogs.feeds)

export const parseSapoBlogsUrl = (url: string): SapoBlogsUrl | undefined => {
  const page = sapoBlogs.pages.readUrl(url)

  if (!page) {
    return
  }

  const { blog } = page.values

  if (page.key === 'post') {
    return { kind: 'post', blog, postId: page.values.postId }
  }

  if (page.key === 'tag' && page.values.tag) {
    return { kind: 'tag', blog, tag: page.values.tag }
  }

  return { kind: 'blog', blog }
}

export const getSapoBlogsPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): SapoBlogsPage | undefined => {
  const parsed = parseSapoBlogsUrl(url)

  if (parsed?.kind !== 'post') {
    return parsed
  }

  // The endpoint answers an empty channel for a made-up post id, so only a linked post counts.
  const link = findElement(content, (element) => {
    const href = readLinkAttribute(element, 'href', readLink)
    const feed = sapoBlogs.feeds.readUrl(href ?? '')

    return feed?.key === 'post-comments' && feed.values.postId === parsed.postId
  })

  if (!link) {
    return { kind: 'blog', blog: parsed.blog }
  }

  return parsed
}

/** @deprecated SAPO Blogs closed and answers 410 on every page. */
export const sapoBlogsHandler: PlatformHandler = {
  match: (url) => {
    return parseSapoBlogsUrl(url) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getSapoBlogsPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { blog } = page
    const rawValues = sapoBlogs.pages.readUrl(url)?.rawValues

    if (page.kind === 'post') {
      return [
        pageFeeds.getFeedEntry('post-comments', {
          values: { blog, postId: page.postId },
          rawValues,
        }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { values: { blog } }),
      ]
    }

    if (page.kind === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values: { tag: page.tag }, rawValues }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { values: { blog } }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      pageFeeds.getFeedEntry('comments', { values: { blog } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
