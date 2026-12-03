import { isHostOf, parseUrl } from 'trousse'
import { cocolog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type CocologPage = { blog: string }

const domains = cocolog.hosts.tenant

// A first segment with a dot is an uploaded file or the `.shared` assets, never a blog.
const blogRegex = /^\/([^/.]+)(?:\/|$)/
const feedPathRegex = /^\/([^/.]+)\/(?:atom\.xml|index\.rdf|rss\.xml)$/i

const feeds = withHintLabels(cocolog.feeds)

const getCocologPage = (url: string, content: string | undefined): CocologPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  // A nested label such as app.f.cocolog-nifty.com is a service host, never a blog.
  if (!getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  const { hostname, pathname } = parsedUrl
  const blog = pathname.match(blogRegex)?.[1]

  if (blog) {
    return { blog }
  }

  // One account hosts several blogs, each under its own path, and the home page names only one
  // of them, in its feed links.
  const link = findElement(content, (element) => {
    if (element.name !== 'link' || element.attribs.rel !== 'alternate') {
      return false
    }

    const feedUrl = parseUrl(element.attribs.href, url)

    if (!feedUrl) {
      return false
    }

    return isHostOf(feedUrl, hostname) && feedPathRegex.test(feedUrl.pathname)
  })
  const linkedBlog = parseUrl(link?.attribs.href, url)?.pathname.match(feedPathRegex)?.[1]

  if (!linkedBlog) {
    return
  }

  return { blog: linkedBlog }
}

export const cocologHandler: PlatformHandler = {
  match: (url, content) => {
    return getCocologPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getCocologPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = { blog: page.blog }

    return [
      pageFeeds.getFeedEntry('posts', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values: params, format: 'rdf' }),
      pageFeeds.getFeedEntry('posts', { values: params, format: 'rss' }),
      pageFeeds.getFeedEntry('comments', { values: params, format: 'rdf' }),
      pageFeeds.getFeedEntry('comments', { values: params, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
