import { parseUrl } from 'trousse'
import { opencartJournal } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, findElement, hasMarker, readLinkAttribute } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog.

export type OpencartJournalPage = {
  kind: 'store'
  site: PlatformSite
  version: 'journal2' | 'journal3'
}

const feeds = withHintLabels(opencartJournal.feeds)

// Journal prints its version on the `<html>` element of every page: `data-j2v` on Journal 2,
// `data-jv` on Journal 3. Other scripts put `data-jv` on form fields, never on `<html>`.
const getJournalVersion = (content: string): OpencartJournalPage['version'] | undefined => {
  const html = findElement(content, (element) => element.name === 'html')

  if (html?.attribs['data-j2v'] !== undefined) {
    return 'journal2'
  }

  if (html?.attribs['data-jv'] !== undefined) {
    return 'journal3'
  }
}

export const isOpencartJournalHtml = (content: string): boolean => {
  return getJournalVersion(content) !== undefined
}

// OpenCart prints the store root as `<base href>`, which holds a sub-path install's directory.
export const getOpencartJournalPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): OpencartJournalPage | undefined => {
  if (!content) {
    return
  }

  const version = getJournalVersion(content)

  if (!version) {
    return
  }

  const base = findElement(content, (element) => element.name === 'base')
  const readLink = createReadLink(url, resolveUrlFn)
  // The store is the base's directory: an empty base would otherwise keep the page's own query.
  let baseUrl = parseUrl(url)

  // The url hooks drop an empty base as no link, so it keeps the page url.
  if (base?.attribs.href !== '') {
    baseUrl = parseUrl(readLinkAttribute(base, 'href', readLink) ?? readLink('/'))
  }

  if (!baseUrl) {
    return
  }

  const site = readPlatformSite(opencartJournal.pages, parseUrl('.', baseUrl)?.href ?? '')

  if (!site) {
    return
  }

  return { kind: 'store', site, version }
}

export const opencartJournalHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isOpencartJournalHtml }, url)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getOpencartJournalPage(url, content, resolveUrlFn)

    if (!page) {
      return []
    }

    const values = { ...page.site, version: page.version }

    if (page.version === 'journal2') {
      return [feeds.getFeedEntry('blog', { values, format: 'rss' })]
    }

    return [feeds.getFeedSpellings('blog', { values, format: 'rss' })]
  },
}
