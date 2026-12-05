import { decodePercent, getAnyOf, getOrigin, getQueryParam, parseUrl } from 'trousse'
import { discourse } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  decodeSegments,
  digitsRegex,
  findElement,
  formatSuffixRegex,
  hasElementWithId,
  hasMarker,
  hasMetaContent,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, top, topic.
// Handler needed for: activity, latest, posts.

export type DiscourseUrl =
  | { kind: 'topic'; slug: string; topicId: string }
  | { kind: 'user'; username: string }
  | { kind: 'category'; category: Array<string> }
  | { kind: 'tag'; tag: Array<string> }
  | { kind: 'top'; period?: string }
  | { kind: 'latest' }
export type DiscoursePage = DiscourseUrl & { siteUrl: string }

const userRegex = /^\/u\/([^/]+)/i
// A category page takes a `/none` or `/all` subcategory tail and an `/l/{filter}` list tail, and
// the category feed answers only without them.
const categoryRegex = /^\/c\/(.+?)(?:\/(?:none|all))?(?:\/l\/.+)?\/?$/i
// A tag page is `/tag/{slug}` or `/tag/{slug}/{id}`, with an optional `/l/{filter}` list tail.
const tagRegex = /^\/tag\/([^/]+(?:\/[^/]+)?)(?:\/l\/.+)?\/?$/i
const topicRegex = /^\/t\/(?<slug>[^/]+)\/(?<topicId>[^/]+)/i
const topRegex = /^\/top(?:\/([^/]+))?\/?$/i

const validTopPeriods = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'all']

const feeds = withHintLabels(discourse.feeds)

const getTopPeriod = (
  pathPeriod: string | undefined,
  searchParams: URLSearchParams,
): string | undefined => {
  const period = getAnyOf(pathPeriod, validTopPeriods) ?? getQueryParam(searchParams, 'period')

  return getAnyOf(period, validTopPeriods)
}

// A path the parser does not name falls back to the latest topics, on the root and elsewhere.
export const parseDiscourseUrl = (url: string): DiscourseUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { pathname, searchParams } = parsedUrl
  const topicMatch = pathname.match(topicRegex)?.groups
  // A topic also answers with a format extension, as `.json` and `.rss`.
  const topicId = topicMatch?.topicId?.replace(formatSuffixRegex, '')

  if (topicMatch?.slug && topicId && digitsRegex.test(topicId)) {
    return { kind: 'topic', slug: decodePercent(topicMatch.slug), topicId }
  }

  const username = pathname.match(userRegex)?.[1]

  if (username) {
    return { kind: 'user', username: decodePercent(username) }
  }

  const category = pathname.match(categoryRegex)?.[1]

  if (category) {
    return { kind: 'category', category: decodeSegments(category) }
  }

  // A tag also answers with a format extension, as `.rss`.
  const tag = pathname.match(tagRegex)?.[1]?.replace(formatSuffixRegex, '')

  if (tag) {
    return { kind: 'tag', tag: decodeSegments(tag) }
  }

  // Top topics: /top or /top/{period}
  const topMatch = pathname.match(topRegex)

  if (topMatch) {
    return { kind: 'top', period: getTopPeriod(topMatch[1], searchParams) }
  }

  return { kind: 'latest' }
}

export const isDiscourseHtml = (content: string): boolean => {
  return (
    hasMetaContent(content, 'generator', 'Discourse') ||
    hasElementWithId(content, 'data-discourse-setup')
  )
}

export const isDiscourseHeaders = (headers: Headers): boolean => {
  return headers.has('x-discourse-route')
}

// An install under a sub-path such as `/forum` names it in the setup meta's `data-base-uri`.
const getBasePath = (content: string | undefined): string => {
  const setup = findElement(content, (element) => element.attribs.id === 'data-discourse-setup')

  return setup?.attribs['data-base-uri'] ?? ''
}

// The parser reads paths from the install's root, so the sub-path is cut from the front.
const stripBasePath = (url: string, basePath: string): string => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl?.pathname.startsWith(`${basePath}/`)) {
    return url
  }

  return `${parsedUrl.origin}${parsedUrl.pathname.slice(basePath.length)}${parsedUrl.search}`
}

export const getDiscoursePage = (
  url: string,
  content: string | undefined,
): DiscoursePage | undefined => {
  const basePath = getBasePath(content)
  const parsed = parseDiscourseUrl(stripBasePath(url, basePath))

  if (!parsed) {
    return
  }

  const origin = getOrigin(url)

  if (!origin) {
    return
  }

  return { ...parsed, siteUrl: `${origin}${basePath}` }
}

export const discourseHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isDiscourseHtml, headers: isDiscourseHeaders }, url)) {
      return false
    }

    return parseDiscourseUrl(url) !== undefined
  },

  resolve: (url, content) => {
    const page = getDiscoursePage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const root = page.siteUrl
    const pathUrl = stripBasePath(url, getBasePath(content))
    const rawValues = discourse.pages.readUrl(pathUrl, { isAnyHost: true })?.rawValues

    // The latest topics and posts need no value from the page, so every page builds them after its
    // own feeds.
    if (page.kind === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', {
          values: {
            root,
            slug: page.slug,
            topicId: page.topicId,
          },
          rawValues,
        }),
        pageFeeds.getFeedEntry('latest', { values: { root } }),
        pageFeeds.getFeedEntry('posts', { values: { root } }),
      ]
    }

    if (page.kind === 'user') {
      return [
        pageFeeds.getFeedEntry('activity', {
          values: { root, username: page.username },
          rawValues,
        }),
        pageFeeds.getFeedEntry('latest', { values: { root } }),
        pageFeeds.getFeedEntry('posts', { values: { root } }),
      ]
    }

    if (page.kind === 'category') {
      return [
        pageFeeds.getFeedEntry('category', {
          values: { root, category: page.category },
          rawValues,
        }),
        pageFeeds.getFeedEntry('latest', { values: { root } }),
        pageFeeds.getFeedEntry('posts', { values: { root } }),
      ]
    }

    if (page.kind === 'tag') {
      const [slug, id] = page.tag

      return [
        pageFeeds.getFeedEntry('tag', { values: { root, slug, id }, rawValues }),
        pageFeeds.getFeedEntry('latest', { values: { root } }),
        pageFeeds.getFeedEntry('posts', { values: { root } }),
      ]
    }

    if (page.kind === 'top') {
      return [
        pageFeeds.getFeedEntry('top', { values: { root, period: page.period } }),
        pageFeeds.getFeedEntry('latest', { values: { root } }),
        pageFeeds.getFeedEntry('posts', { values: { root } }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('latest', { values: { root } }),
      pageFeeds.getFeedEntry('posts', { values: { root } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
