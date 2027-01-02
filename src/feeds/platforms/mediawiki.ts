import { anyWordMatchesAnyOf, execOn, isString, parseJson } from 'trousse'
import { mediawiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: recent-changes.
// Handler needed for: history.

export type MediawikiPage = { base?: Array<string>; pageName?: string }

const pageNameRegex = /"wgPageName":("(?:[^"\\]|\\.)*")/
const namespaceNumberRegex = /"wgNamespaceNumber":(-?\d+)/

const feeds = withHintLabels(mediawiki.feeds)

// Core prints the RSD link to `api.php` in every page head, whatever the skin.
const getRsdUrl = (content: string | undefined, readLink: ReadLinkFn): string | undefined => {
  const link = findElement(content, (element) => {
    if (element.name !== 'link' || !anyWordMatchesAnyOf(element.attribs.rel ?? '', ['EditURI'])) {
      return false
    }

    const rsdUrl = readLinkAttribute(element, 'href', readLink)

    return mediawiki.pages.readUrl(rsdUrl ?? '', { isAnyHost: true })?.key === 'rsd'
  })

  return readLinkAttribute(link, 'href', readLink)
}

export const isMediawikiHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  return getRsdUrl(content, readLink) !== undefined
}

// Core prints the page's config into `RLCONF` in every page head, whatever the URL rewriting.
// Special (-1) and Media (-2) are virtual namespaces with no revisions, so no history feed.
const getPageName = (content: string | undefined): string | undefined => {
  const namespaceNumber = execOn(namespaceNumberRegex, content)?.[1]

  if (namespaceNumber && Number(namespaceNumber) < 0) {
    return
  }

  const pageName = execOn(pageNameRegex, content)?.[1]

  if (!pageName) {
    return
  }

  // The regex also takes an escape JSON refuses, such as `\x`.
  const parsed = parseJson(pageName)

  if (isString(parsed)) {
    return parsed
  }
}

const getMediawikiPage = (
  content: string | undefined,
  readLink: ReadLinkFn,
): MediawikiPage | undefined => {
  // The RSD link is often protocol-relative and names the wiki's canonical server, so only its
  // path is kept.
  const rsd = mediawiki.pages.readUrl(getRsdUrl(content, readLink) ?? '', {
    isAnyHost: true,
  })

  if (!rsd) {
    return
  }

  return { base: rsd.values.base, pageName: getPageName(content) }
}

export const mediawikiHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    return hasMarker(content, headers, { html: isMediawikiHtml }, getReadLink(url, context))
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getMediawikiPage(content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const params = { base: page.base, title: page.pageName }

    if (!page.pageName) {
      return [pageFeeds.getFeedEntry('recent-changes', { values: params, format: 'atom' })]
    }

    return [
      pageFeeds.getFeedEntry('history', { values: params, format: 'atom' }),
      pageFeeds.getFeedEntry('recent-changes', { values: params, format: 'atom' }),
    ]
  },
}
