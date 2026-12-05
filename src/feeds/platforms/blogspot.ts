import { parseUrl } from 'trousse'
import { blogger, blogspot } from 'urlatlas'
import type { DiscoverUriHint } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  findElement,
  getBrandDomainRegex,
  getTenantSubdomain,
  hasMarker,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: comments, post-comments, posts.
// Handler needed for: comments-summary, label, label-summary, posts-summary.

export type BlogspotUrl = { kind: 'label'; label: string } | { kind: 'post' } | { kind: 'blog' }
export type BlogspotPage =
  | { kind: 'label'; label: string }
  | { kind: 'post'; postId?: string }
  | { kind: 'blog' }

// blogspot.com and Blogger's country domains like .co.uk, .com.br and .de, which still serve
// feeds. getTenantSubdomain then refuses www and nested subdomains.
const domains = [getBrandDomainRegex('blogspot')]
// The domains the feeds table reads a blog's name on.
const namedDomains = blogspot.hosts.tenant

const postRegex = /^\/\d{4}\/\d{2}\/[^/]+\.html$/i
const postCommentsFeedRegex = /\/feeds\/(\d+)\/comments\/default/i
const widgetsScriptRegex = /^(?:https?:)?\/\/www\.blogger\.com\/static\/v1\/widgets\//i
const blogIdPathRegex = /^\/feeds\/[^/]+\//i

const feeds = withHintLabels(blogspot.feeds)

// Blogger serves a blog's feeds under its id on www.blogger.com too, where the path after the id
// names the feed as it does on the blog's own host.
const getBloggerFeedHint = (url: string): DiscoverUriHint | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !blogger.feeds.readUrl(url)) {
    return
  }

  const path = parsedUrl.pathname.replace(blogIdPathRegex, '/feeds/')

  return feeds.getFeedHint(`https://blog.blogspot.com${path}${parsedUrl.search}`)
}

// Blogger loads its widget script from this path on blogspot.com and custom domains alike,
// whatever the theme. A tag, not the text: READMEs and archived copies quote the url too.
export const isBlogspotHtml = (content: string): boolean => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && widgetsScriptRegex.test(element.attribs.src ?? '')
  })

  return script !== undefined
}

export const parseBlogspotUrl = (url: string): BlogspotUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const page = blogspot.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'label') {
    return { kind: 'label', label: page.values.label }
  }

  // Post page: /{year}/{month}/{slug}.html
  if (postRegex.test(parsedUrl.pathname)) {
    return { kind: 'post' }
  }

  return { kind: 'blog' }
}

export const getBlogspotPage = (
  url: string,
  content: string | undefined,
): BlogspotPage | undefined => {
  const parsed = parseBlogspotUrl(url)

  if (parsed?.kind !== 'post') {
    return parsed
  }

  // The post id is not in the URL, so it is read from the comments feed link in the page.
  const commentsFeedLink = findElement(content, (element) => {
    return postCommentsFeedRegex.test(element.attribs.href ?? '')
  })
  const postId = commentsFeedLink?.attribs.href?.match(postCommentsFeedRegex)?.[1]

  return { kind: 'post', postId }
}

export const blogspotHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (getTenantSubdomain(url, domains)) {
      return true
    }

    return hasMarker(content, headers, { html: isBlogspotHtml })
  },

  resolve: (url, content) => {
    const page = getBlogspotPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    // A blog's name builds its feeds on blogspot.com. Without one, as on a blog's own domain,
    // they are built on the page's host.
    const blog = getTenantSubdomain(url, namedDomains)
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

  getFeedHint: (url) => {
    return feeds.getFeedHint(url) ?? getBloggerFeedHint(url)
  },
}
