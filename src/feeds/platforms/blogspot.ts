import { blogspot } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, post-comments, posts.
// Handler needed for: comments-summary, label, label-summary, posts-summary.

export type BlogspotPage =
  | { kind: 'label'; label: string }
  | { kind: 'post'; postId?: string }
  | { kind: 'blog' }

const feeds = withHintLabels(blogspot.feeds)

// Blogger loads its widget script from this path on blogspot.com and custom domains alike,
// whatever the theme. A tag, not the text: READMEs and archived copies quote the url too.
export const isBlogspotHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): boolean => {
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    const scriptUrl = repairAndResolveUrl(element.attribs.src ?? '', url, resolveUrlFn)

    return blogspot.pages.readUrl(scriptUrl ?? '')?.key === 'asset'
  })

  return script !== undefined
}

const readPostId = (
  href: string | undefined,
  url: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  const feedUrl = href && repairAndResolveUrl(href, url, resolveUrlFn)
  const feed = feedUrl ? blogspot.feeds.readUrl(feedUrl, { isAnyHost: true }) : undefined

  if (feed?.key !== 'post-comments') {
    return
  }

  return feed.values.postId
}

export const getBlogspotPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): BlogspotPage | undefined => {
  const page = blogspot.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  if (page.key === 'label') {
    return { kind: 'label', label: page.values.label }
  }

  if (page.key !== 'post') {
    return { kind: 'blog' }
  }

  // The post id is not in the URL, so it is read from the comments feed link in the page.
  const commentsFeedLink = findElement(content, (element) => {
    return readPostId(element.attribs.href, url, resolveUrlFn) !== undefined
  })

  return { kind: 'post', postId: readPostId(commentsFeedLink?.attribs.href, url, resolveUrlFn) }
}

export const blogspotHandler: PlatformHandler = {
  match: (url, content, headers, resolveUrlFn) => {
    const page = blogspot.pages.readUrl(url)

    if (page && page.key !== 'asset') {
      return true
    }

    return hasMarker(content, headers, { html: isBlogspotHtml }, url, resolveUrlFn)
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getBlogspotPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A blog's name builds its feeds on blogspot.com. Without one, as on a blog's own domain,
    // they are built on the page's host.
    const ownPage = blogspot.pages.readUrl(url)
    const blog = ownPage && ownPage.key !== 'asset' ? ownPage.values.blog : undefined
    const params = { blog }

    if (page.kind === 'label') {
      const rawLabel = blogspot.pages.readUrl(url, { isAnyHost: true })?.rawValues?.label
      const values = { blog, labels: page.label }
      const rawValues = { labels: rawLabel }

      return [
        pageFeeds.getFeedEntry('label', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('label', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('label-summary', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('label-summary', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('comments', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'rss' }),
      ]
    }

    if (page.kind === 'post' && page.postId) {
      return [
        pageFeeds.getFeedEntry('post-comments', {
          values: { blog, postId: page.postId },
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('post-comments', {
          values: { blog, postId: page.postId },
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('comments', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('comments', { values: params, format: 'rss' }),
        pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'atom' }),
        pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'rss' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
      pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('posts-summary', { values: params, format: 'rss' }),
      pageFeeds.getFeedEntry('comments', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('comments', { values: params, format: 'rss' }),
      pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('comments-summary', { values: params, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
