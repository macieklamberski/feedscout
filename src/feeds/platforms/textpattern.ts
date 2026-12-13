import { parseUrl } from 'trousse'
import { textpattern } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findElement,
  hasMarker,
  hasMetaContent,
  readLinkAttribute,
} from '../../common/utils.js'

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
  resolveUrlFn?: ResolveUrlFn,
): Array<string> | undefined => {
  const readLink = createReadLink(parsedUrl.href, resolveUrlFn)
  const feedLink = findElement(content, (element) => {
    if (element.name !== 'link' || element.attribs.rel !== 'alternate') {
      return false
    }

    const href = readLinkAttribute(element, 'href', readLink)

    return textpattern.feeds.readUrl(href ?? '', { isAnyHost: true }) !== undefined
  })

  if (!feedLink) {
    return
  }

  const feedUrl = parseUrl(readLinkAttribute(feedLink, 'href', readLink))

  if (!feedUrl || feedUrl.origin !== parsedUrl.origin) {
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
  resolveUrlFn?: ResolveUrlFn,
): TextpatternPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const base = getBase(parsedUrl, content, resolveUrlFn) ?? []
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
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isTextpatternHtml }, url)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getTextpatternPage(url, content, resolveUrlFn)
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
