import {
  getAnyOf,
  getPathSegments,
  isString,
  parseJson,
  parseUrl,
  resolveUrl,
  stripWww,
} from 'trousse'
import { hubspot } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog.
// Handler needed for: author, tag.

export type HubspotUrl =
  | { kind: 'author'; blog: string; name: string }
  | { kind: 'tag'; blog: string; route: string; name: string }
  | { kind: 'blog'; blog: string }

type HubspotMeta = { contentType?: unknown }

const listingPathRegex = /^\/(?<route>[^/]+)\/(?<name>[^/]+)/

const listingRoutes = ['author', 'tag', 'topic']

const blogContentTypes = ['BLOG', 'BLOG_LISTING_PAGE', 'BLOG_POST', 'BLOG_AUTHOR', 'TAG']

const feeds = withHintLabels(hubspot.feeds)

const readFeedLink = (url: string, href: string | undefined) => {
  return hubspot.feeds.readUrl(resolveUrl(href ?? '', url) ?? '', { isAnyHost: true })
}

// Every blog page links its blog's feed, `{blog}/rss.xml`, which names the blog's root. A blog can
// sit at the host root or several segments deep.
const getBlogPath = (url: string, content: string | undefined): string | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
      readFeedLink(url, element.attribs.href)?.key === 'blog'
    )
  })
  const feed = readFeedLink(url, link?.attribs.href)
  const feedUrl = parseUrl(resolveUrl(link?.attribs.href ?? '', url))
  const pageUrl = parseUrl(url)

  if (!feed || !feedUrl || !pageUrl || stripWww(feedUrl.hostname) !== stripWww(pageUrl.hostname)) {
    return
  }

  const base = feed.rawValues?.base

  return Array.isArray(base) ? `/${base.join('/')}` : ''
}

// HubSpot names the page type in `x-hs-cfworker-meta`, and only blog pages have a feed.
const getContentType = (headers: Headers | undefined): string | undefined => {
  const contentType = parseJson<HubspotMeta>(headers?.get('x-hs-cfworker-meta'))?.contentType

  if (!isString(contentType)) {
    return
  }

  return contentType
}

export const getHubspotPage = (
  url: string,
  content: string | undefined,
  headers?: Headers,
): HubspotUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const [firstSegment] = getPathSegments(url)
  let blogPath = getBlogPath(url, content)
  const isBlogPage = blogContentTypes.includes(getContentType(headers) ?? '')

  // Without the page, the first path segment is the best reading of the blog's root. A page with
  // no feed link is a site page, unless its page type names a blog.
  if (blogPath === undefined && firstSegment && (!content || isBlogPage)) {
    blogPath = `/${firstSegment}`
  }

  if (blogPath === undefined) {
    return
  }

  const { pathname } = parsedUrl
  const blog = blogPath.slice(1)
  const listingPath = pathname.startsWith(`${blogPath}/`) ? pathname.slice(blogPath.length) : ''
  const listingMatch = listingPath.match(listingPathRegex)
  const route = getAnyOf(listingMatch?.groups?.route, listingRoutes)
  const name = listingMatch?.groups?.name

  if (route === 'author' && name) {
    return { kind: 'author', blog, name }
  }

  if (route && name) {
    return { kind: 'tag', blog, route, name }
  }

  return { kind: 'blog', blog }
}

export const parseHubspotUrl = (url: string): HubspotUrl | undefined => {
  return getHubspotPage(url, undefined)
}

export const isHubspotHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'HubSpot')
}

export const isHubspotHeaders = (headers: Headers): boolean => {
  return headers.has('x-hs-hub-id')
}

const isNonBlogPage = (headers: Headers): boolean => {
  const contentType = getContentType(headers)

  if (!contentType) {
    return false
  }

  return !blogContentTypes.includes(contentType)
}

export const hubspotHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isHubspotHtml, headers: isHubspotHeaders }, url)) {
      return false
    }

    if (headers && isNonBlogPage(headers)) {
      return false
    }

    return getHubspotPage(url, content, headers) !== undefined
  },

  resolve: (url, content, headers) => {
    const parsed = getHubspotPage(url, content, headers)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const base = parsed.blog.split('/')
    const pageRawValues = hubspot.pages.readUrl(url, { isAnyHost: true })?.rawValues
    const rawValues = { name: pageRawValues?.name, topic: pageRawValues?.topic }

    if (parsed.kind === 'author') {
      return [
        page.getFeedEntry('author', { values: { base, name: parsed.name }, rawValues }),
        page.getFeedEntry('blog', { values: { base } }),
      ]
    }

    // A topic listing takes its own row, so the name goes under the topic placeholder.
    if (parsed.kind === 'tag' && parsed.route === 'topic') {
      return [
        page.getFeedEntry('tag', { values: { base, topic: parsed.name }, rawValues }),
        page.getFeedEntry('blog', { values: { base } }),
      ]
    }

    if (parsed.kind === 'tag') {
      return [
        page.getFeedEntry('tag', { values: { base, name: parsed.name }, rawValues }),
        page.getFeedEntry('blog', { values: { base } }),
      ]
    }

    return [page.getFeedEntry('blog', { values: { base } })]
  },

  getFeedHint: feeds.getFeedHint,
}
