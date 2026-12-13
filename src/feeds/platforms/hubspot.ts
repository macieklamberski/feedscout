import { isString, parseJson, parseUrl, stripWww } from 'trousse'
import { hubspot } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: blog.
// Handler needed for: author, tag.

export type HubspotUrl =
  | { kind: 'author'; base: Array<string>; name: string }
  | { kind: 'tag'; base: Array<string>; name: string }
  | { kind: 'topic'; base: Array<string>; topic: string }
  | { kind: 'blog'; base: Array<string> }

type HubspotMeta = { contentType?: unknown }

const blogContentTypes = ['BLOG', 'BLOG_LISTING_PAGE', 'BLOG_POST', 'BLOG_AUTHOR', 'TAG']

const feeds = withHintLabels(hubspot.feeds)

const readFeedLink = (
  url: string,
  href: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
) => {
  return hubspot.feeds.readUrl(repairAndResolveUrl(href ?? '', url, resolveUrlFn) ?? '', {
    isAnyHost: true,
  })
}

// Every blog page links its blog's feed, `{blog}/rss.xml`, which names the blog's root. A blog can
// sit at the host root or several segments deep.
const getBlogBase = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): Array<string> | undefined => {
  const link = findElement(content, (element) => {
    return (
      element.name === 'link' &&
      element.attribs.rel === 'alternate' &&
      readFeedLink(url, element.attribs.href, resolveUrlFn)?.key === 'blog'
    )
  })
  const feed = readFeedLink(url, link?.attribs.href, resolveUrlFn)
  const feedUrl = parseUrl(repairAndResolveUrl(link?.attribs.href ?? '', url, resolveUrlFn))
  const pageUrl = parseUrl(url)

  if (!feed || !feedUrl || !pageUrl || stripWww(feedUrl.hostname) !== stripWww(pageUrl.hostname)) {
    return
  }

  return feed.values.base ?? []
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
  resolveUrlFn?: DiscoverResolveUrlFn,
): HubspotUrl | undefined => {
  const blogBase = getBlogBase(url, content, resolveUrlFn)
  const isBlogPage = blogContentTypes.includes(getContentType(headers) ?? '')

  // A page with no feed link is a site page, unless its page type names a blog.
  if (!blogBase && content && !isBlogPage) {
    return
  }

  const page = hubspot.pages.readUrl(url, { isAnyHost: true, base: blogBase })

  if (page?.key === 'author') {
    return { kind: 'author', base: page.values.base ?? [], name: page.values.name }
  }

  if (page?.key === 'tag' && page.values.topic) {
    return { kind: 'topic', base: page.values.base ?? [], topic: page.values.topic }
  }

  if (page?.key === 'tag' && page.values.name) {
    return { kind: 'tag', base: page.values.base ?? [], name: page.values.name }
  }

  if (blogBase) {
    return { kind: 'blog', base: blogBase }
  }

  // Without a feed link, the first path segment is the best reading of the blog's root.
  if (page?.key !== 'blog' || !page.values.blog) {
    return
  }

  return { kind: 'blog', base: [page.values.blog] }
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
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (!hasMarker(content, headers, { html: isHubspotHtml, headers: isHubspotHeaders }, url)) {
      return false
    }

    if (headers && isNonBlogPage(headers)) {
      return false
    }

    return getHubspotPage(url, content, headers, resolveUrlFn) !== undefined
  },

  resolve: (url, { content, headers, resolveUrlFn } = {}) => {
    const parsed = getHubspotPage(url, content, headers, resolveUrlFn)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const { base } = parsed
    const pageRawValues = hubspot.pages.readUrl(url, { isAnyHost: true, base })?.rawValues
    const rawValues = { name: pageRawValues?.name, topic: pageRawValues?.topic }

    if (parsed.kind === 'author') {
      return [
        page.getFeedEntry('author', { values: { base, name: parsed.name }, rawValues }),
        page.getFeedEntry('blog', { values: { base } }),
      ]
    }

    if (parsed.kind === 'topic') {
      return [
        page.getFeedEntry('tag', { values: { base, topic: parsed.topic }, rawValues }),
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
