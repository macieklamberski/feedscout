import { isHostOf, parseUrl } from 'trousse'
import { cocolog } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type CocologPage = { blog: string }

const feeds = withHintLabels(cocolog.feeds)

const getCocologPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): CocologPage | undefined => {
  const parsedUrl = parseUrl(url)
  // A nested label such as app.f.cocolog-nifty.com is a service host, never a blog.
  const urlPage = cocolog.pages.readUrl(url)

  if (!parsedUrl || !urlPage) {
    return
  }

  if (urlPage.key === 'blog') {
    return { blog: urlPage.values.blog }
  }

  // One account hosts several blogs, each under its own path, and the home page names only one
  // of them, in its feed links.
  const readFeedBlog = (link: string | undefined): string | undefined => {
    const feedUrl = parseUrl(link)

    if (!feedUrl || !isHostOf(feedUrl, parsedUrl.hostname)) {
      return
    }

    const feed = cocolog.feeds.readUrl(feedUrl.href)

    if (feed?.key !== 'posts') {
      return
    }

    return feed.values.blog
  }

  const readLink = createReadLink(url, resolveUrlFn)
  const link = findElement(content, (element) => {
    if (element.name !== 'link' || element.attribs.rel !== 'alternate') {
      return false
    }

    return readFeedBlog(readLinkAttribute(element, 'href', readLink)) !== undefined
  })
  const linkedBlog = readFeedBlog(readLinkAttribute(link, 'href', readLink))

  if (!linkedBlog) {
    return
  }

  return { blog: linkedBlog }
}

export const cocologHandler: PlatformHandler = {
  match: (url, { content, resolveUrlFn } = {}) => {
    return getCocologPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getCocologPage(url, content, resolveUrlFn)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const values = { blog: page.blog }
    const rawValues = cocolog.pages.readUrl(url)?.rawValues

    return [
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rdf' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('comments', { values, rawValues, format: 'rdf' }),
      pageFeeds.getFeedEntry('comments', { values, rawValues, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
