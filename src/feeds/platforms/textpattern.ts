import { anyWordMatchesAnyOf, getOrigin, parseResolvedUrl, parseUrl } from 'trousse'
import { textpattern } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, hasMetaContent, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type TextpatternPage =
  | { kind: 'site'; base: Array<string> }
  | { kind: 'section'; base: Array<string>; section: string }
  | { kind: 'category'; base: Array<string>; category: string }

const feeds = withHintLabels(textpattern.feeds)

export const isTextpatternHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Textpattern')
}

// Textpattern serves its feeds at `{site}/rss` and `{site}/atom`, so the feed link a theme prints
// names the site root. It counts only on the page's own host, under a root that holds the page.
const getBase = (
  parsedUrl: URL,
  content: string | undefined,
  readLink: ReadLinkFn,
): Array<string> | undefined => {
  const feedLink = findElement(content, (element) => {
    if (element.name !== 'link' || !anyWordMatchesAnyOf(element.attribs.rel ?? '', ['alternate'])) {
      return false
    }

    const href = readLinkAttribute(element, 'href', readLink)

    return textpattern.feeds.readUrl(href ?? '', { isAnyHost: true }) !== undefined
  })

  if (!feedLink) {
    return
  }

  const feedUrl = parseResolvedUrl(readLinkAttribute(feedLink, 'href', readLink))

  if (!feedUrl || feedUrl.origin !== getOrigin(readLink('/'))) {
    return
  }

  const feedBase = textpattern.feeds.readUrl(feedUrl.href, { isAnyHost: true })?.values.base
  const base = Array.isArray(feedBase) ? feedBase : []

  if (!textpattern.pages.readUrl(parsedUrl.href, { isAnyHost: true, base })) {
    return
  }

  return base
}

// A clean URL names the section first and a category under `/category/`, and a messy one names
// them in `?s=` and `?c=`.
export const getTextpatternPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): TextpatternPage | undefined => {
  // biome-ignore lint/plugin/noUrlHookBypass: The page url came through the url hooks in the Platform method.
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const base = getBase(parsedUrl, content, readLink) ?? []
  const page = textpattern.pages.readUrl(url, { isAnyHost: true, base })

  if (page?.key === 'category') {
    return { kind: 'category', base, category: page.values.category }
  }

  if (page?.key === 'section') {
    return { kind: 'section', base, section: page.values.section }
  }

  return { kind: 'site', base }
}

export const textpatternHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isTextpatternHtml })
  },

  resolve: (url, context = {}) => {
    const page = getTextpatternPage(url, context.content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base } = page

    if (page.kind === 'section') {
      const values = { base, section: page.section }

      return [
        pageFeeds.getFeedEntry('section', { values, format: 'rss' }),
        pageFeeds.getFeedEntry('section', { values, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values, format: 'atom' }),
      ]
    }

    if (page.kind === 'category') {
      const values = { base, category: page.category }

      return [
        pageFeeds.getFeedEntry('category', { values, format: 'rss' }),
        pageFeeds.getFeedEntry('category', { values, format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { values, format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { values, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: { base }, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values: { base }, format: 'atom' }),
    ]
  },
}
