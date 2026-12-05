import { getPathSegments, isAnyOf, parseUrl } from 'trousse'
import { textpattern } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type TextpatternPage =
  | { kind: 'site'; siteUrl: string }
  | { kind: 'section'; siteUrl: string; section: string }
  | { kind: 'category'; siteUrl: string; category: string }

// The routes Textpattern puts in front of a value in place of a section.
const reservedRoutes = ['author', 'category', 'file_download']

const feeds = withHintLabels(textpattern.feeds)

export const isTextpatternHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Textpattern')
}

// Textpattern serves its feeds at `{site}/rss` and `{site}/atom`, so the feed link a theme prints
// names the site root. It counts only on the page's own host, under a root that holds the page.
const getSiteUrl = (parsedUrl: URL, content: string | undefined): string | undefined => {
  const feedLink = findElement(content, (element) => {
    if (element.name !== 'link' || element.attribs.rel !== 'alternate') {
      return false
    }

    const href = parseUrl(element.attribs.href, parsedUrl)?.href ?? ''

    return textpattern.feeds.readUrl(href, { isAnyHost: true }) !== undefined
  })

  if (!feedLink) {
    return
  }

  const feedUrl = parseUrl(feedLink.attribs.href, parsedUrl)

  if (!feedUrl || feedUrl.origin !== parsedUrl.origin) {
    return
  }

  const base = textpattern.feeds.readUrl(feedUrl.href, { isAnyHost: true })?.rawValues?.base
  const sitePath = Array.isArray(base) ? `/${base.join('/')}` : ''

  if (!`${parsedUrl.pathname}/`.startsWith(`${sitePath}/`)) {
    return
  }

  return `${parsedUrl.origin}${sitePath}`
}

// A clean URL names the section first and a category under `/category/`, and a messy one names
// them in `?s=` and `?c=`.
export const getTextpatternPage = (
  url: string,
  content: string | undefined,
): TextpatternPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const siteUrl = getSiteUrl(parsedUrl, content) ?? parsedUrl.origin
  const base = getPathSegments(siteUrl)
  const page = textpattern.pages.readUrl(url, { isAnyHost: true, base })

  if (page?.key === 'category') {
    return { kind: 'category', siteUrl, category: page.values.category }
  }

  if (page?.key === 'section' && !isAnyOf(page.values.section, reservedRoutes)) {
    return { kind: 'section', siteUrl, section: page.values.section }
  }

  return { kind: 'site', siteUrl }
}

export const textpatternHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isTextpatternHtml }, url)
  },

  resolve: (url, content) => {
    const page = getTextpatternPage(url, content)

    if (!page) {
      return []
    }

    if (page.kind === 'section') {
      const params = { root: page.siteUrl, section: page.section }

      return [
        feeds.getFeedEntry('section', { values: params, format: 'rss' }),
        feeds.getFeedEntry('section', { values: params, format: 'atom' }),
        feeds.getFeedEntry('posts', { values: params, format: 'rss' }),
        feeds.getFeedEntry('posts', { values: params, format: 'atom' }),
      ]
    }

    if (page.kind === 'category') {
      const params = { root: page.siteUrl, category: page.category }

      return [
        feeds.getFeedEntry('category', { values: params, format: 'rss' }),
        feeds.getFeedEntry('category', { values: params, format: 'atom' }),
        feeds.getFeedEntry('posts', { values: params, format: 'rss' }),
        feeds.getFeedEntry('posts', { values: params, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values: { root: page.siteUrl }, format: 'rss' }),
      feeds.getFeedEntry('posts', { values: { root: page.siteUrl }, format: 'atom' }),
    ]
  },
}
