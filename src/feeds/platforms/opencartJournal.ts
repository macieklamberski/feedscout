import { opencartJournal } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn, readBaseUrl } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: blog.

export type OpencartJournalPage = {
  kind: 'store'
  site: PlatformSite
  version: 'journal2' | 'journal3'
}

const feeds = withHintLabels(opencartJournal.feeds)

// The last path segment of a url, with its query and fragment.
const fileTailRegex = /(?<![^/?#])[^/?#]*(?:[?#][\s\S]*)?$/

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

// Journal 3 prints the OpenCart version beside its own, as `data-ov="3.0.3.2"`.
const getOpencartMajor = (content: string | undefined): number => {
  const html = findElement(content, (element) => element.name === 'html')

  return Number.parseInt(html?.attribs['data-ov'] ?? '', 10)
}

export const isOpencartJournalHtml = (content: string): boolean => {
  return getJournalVersion(content) !== undefined
}

// OpenCart prints the store root as `<base href>`, which holds a sub-path install's directory.
export const getOpencartJournalPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, { content }),
): OpencartJournalPage | undefined => {
  if (!content) {
    return
  }

  const version = getJournalVersion(content)

  if (!version) {
    return
  }

  // The store is the folder of the page's base, and the origin when the reader has no base.
  const baseUrl = readBaseUrl(readLink, content)
  const storeUrl = readLink(baseUrl ? baseUrl.replace(fileTailRegex, '') : '/')
  const site = readPlatformSite(opencartJournal.pages, storeUrl ?? '')

  if (!site) {
    return
  }

  return { kind: 'store', site, version }
}

export const opencartJournalHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isOpencartJournalHtml })
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getOpencartJournalPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const values = { ...page.site, version: page.version }
    const opencartMajor = getOpencartMajor(content)

    if (page.version === 'journal2' || opencartMajor < 4) {
      return [feeds.getFeedEntry('blog', { values, format: 'rss' })]
    }

    if (opencartMajor >= 4) {
      return [feeds.getFeedEntry('blog', { values, format: 'rss', variant: 'opencart4' })]
    }

    // A page with no readable OpenCart version gives NaN, so both routes are tried.
    const slashUrl = feeds.getFeedUrl('blog', { values, format: 'rss' }) ?? []
    const dotUrl = feeds.getFeedUrl('blog', { values, format: 'rss', variant: 'opencart4' }) ?? []

    return [
      { ...feeds.getFeedEntry('blog', { values, format: 'rss' }), uri: [slashUrl, dotUrl].flat() },
    ]
  },
}
